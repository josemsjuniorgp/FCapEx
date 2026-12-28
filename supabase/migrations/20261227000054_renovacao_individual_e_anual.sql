-- Fase D3b (cobrança): renovação no cartão para os planos Individual e Empresa, automática (a cada 12 meses) ou mensal.
-- Depende da migração 53 (assinaturas). É só ampliação: nada do que já existe muda de comportamento (a função criar_assinatura e a
-- listar_assinaturas da migração 53 continuam como estavam, para o painel antigo seguir funcionando até o novo entrar no ar).
--
--   * assinaturas ganha plano ('individual' ou 'empresa'), meses (1 = mensal, 12 = automática anual) e inicio_previsto (data da primeira cobrança
--     quando o primeiro ano é pago à parte, por link, e a renovação automática só começa no fim dele).
--   * pedidos aceita o Individual de 1 mês (a mensalidade do Individual); o Individual de 12 meses continua igual.
--   * preco_cobranca: Individual mensal = R$ 169,90 (o de 12 meses continua R$ 1.490,00).
--   * criar_renovacao e listar_renovacoes: as funções novas do operador (criam e listam a renovação com plano e período).
--   * preparar_assinatura_link devolve também plano e período; registrar_cobranca_assinatura gera o pedido de cada cobrança conforme o plano e o período.
--   * Só o plano do mesmo tipo em vigor pode ser renovado: com o outro plano em vigor, a criação é recusada (aplicar o pedido substituiria o contrato).

-- ---------------------------------------------------------------
-- Pedidos: Individual de 1 ou 12 meses
-- ---------------------------------------------------------------
alter table public.pedidos drop constraint pedidos_contrato_ok;
alter table public.pedidos add constraint pedidos_contrato_ok check (
  (plano = 'individual' and ciclo is null and meses in (1, 12) and usuarios_admin is null and usuarios_padrao is null and usuarios_premium is null)
  or (plano = 'empresa' and ciclo is not null and meses = case ciclo when 'mensal' then 1 else 12 end
      and coalesce(usuarios_admin, 0) >= 1 and coalesce(usuarios_padrao, -1) >= 0 and coalesce(usuarios_premium, -1) >= 0
      and usuarios_padrao + usuarios_premium >= 10));

-- ---------------------------------------------------------------
-- Preço (em centavos): Individual mensal R$ 169,90; de 12 meses R$ 1.490,00 (ciclo nulo ou anual)
-- ---------------------------------------------------------------
create or replace function public.preco_cobranca(p_plano text, p_ciclo text, p_padrao integer, p_premium integer)
returns bigint language sql immutable set search_path = public as $$
  select case p_plano
    when 'individual' then case p_ciclo when 'mensal' then 16990::bigint else 149000::bigint end
    when 'empresa' then (greatest(coalesce(p_padrao, 0), 0)::bigint * 35000 + greatest(coalesce(p_premium, 0), 0)::bigint * 65000)
                        * case p_ciclo when 'anual' then 10 else 1 end
  end;
$$;
revoke execute on function public.preco_cobranca(text, text, integer, integer) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Assinaturas: plano, período e data da primeira cobrança
-- ---------------------------------------------------------------
alter table public.assinaturas
  add column if not exists plano text not null default 'empresa' check (plano in ('individual', 'empresa')),
  add column if not exists meses integer not null default 1 check (meses in (1, 12)),
  add column if not exists inicio_previsto timestamptz;
alter table public.assinaturas drop constraint assinaturas_contrato_ok;
alter table public.assinaturas add constraint assinaturas_contrato_ok check (
  (plano = 'empresa' and usuarios_padrao + usuarios_premium >= 10)
  or (plano = 'individual' and usuarios_admin = 1 and usuarios_padrao = 0 and usuarios_premium = 0));

-- ---------------------------------------------------------------
-- Operador: criar e listar renovações
-- ---------------------------------------------------------------
-- p_meses: 12 = renovação automática anual; 1 = renovação mensal. p_admin (só no Empresa): administradores do contrato; sem ele, os que a empresa já tem. p_inicio (só no anual): data da primeira cobrança, quando o primeiro ano é pago
-- à parte; sem ela, vale a regra de sempre (plano do mesmo tipo em vigor: no fim dele; senão, ao contratar).
create or replace function public.criar_renovacao(emp uuid, p_plano text, p_meses integer, p_padrao integer, p_premium integer, p_valor_centavos bigint,
                                                  p_pagador_email text, p_comprador jsonb default null, p_inicio timestamptz default null, p_admin integer default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare e record; novo uuid; admin_q integer; padrao integer; premium integer; valor bigint; email text; comp jsonb; descr text; ciclo text; inicio timestamptz;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  select id, nome, plano, plano_fim, excluida_em, usuarios_admin into e from public.empresas where id = emp;
  if not found then raise exception 'Empresa não encontrada'; end if;
  if e.excluida_em is not null then raise exception 'A empresa está excluída: restaure-a antes de criar uma renovação'; end if;
  if e.plano = 'ilimitado' then raise exception 'Empresa sem limites não tem cobrança'; end if;
  if p_plano not in ('individual', 'empresa') then raise exception 'Plano inválido para a renovação'; end if;
  if p_meses not in (1, 12) then raise exception 'Informe se a renovação é mensal ou automática (a cada 12 meses)'; end if;
  if e.plano in ('individual', 'empresa') and e.plano <> p_plano and e.plano_fim is not null and e.plano_fim > now() then
    raise exception 'A empresa tem o plano % em vigor. Para trocar de plano, troque o contrato antes.', case e.plano when 'individual' then 'Individual' else 'Empresa' end;
  end if;
  ciclo := case p_meses when 1 then 'mensal' else 'anual' end;

  if p_plano = 'individual' then
    admin_q := 1; padrao := 0; premium := 0;
    descr := case p_meses when 1 then 'FCapEx Individual · renovação mensal' else 'FCapEx Individual · renovação anual' end;
  else
    padrao := p_padrao; premium := p_premium;
    if coalesce(padrao, -1) < 0 or coalesce(premium, -1) < 0 or padrao > 5000 or premium > 5000 then raise exception 'Informe as vagas de usuário padrão e premium'; end if;
    if padrao + premium < 10 then
      raise exception 'O plano Empresa precisa de no mínimo 10 usuários (padrão + premium). Informado: %', padrao + premium;
    end if;
    admin_q := case when e.plano = 'empresa' then coalesce(e.usuarios_admin, 1) else 1 end;
    if p_admin is not null then
      if p_admin < 1 or p_admin > 50 then raise exception 'Informe de 1 a 50 administradores'; end if;
      admin_q := p_admin;
    end if;
    if (select count(*) from public.membros where empresa_id = emp and papel = 'admin') > admin_q
       or (select count(*) from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'padrao') > padrao
       or (select count(*) from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'premium') > premium then
      raise exception 'As vagas escolhidas ficam abaixo do que a empresa já usa';
    end if;
    descr := format('FCapEx Empresa · %s · %s padrão + %s premium', case p_meses when 1 then 'mensal' else 'renovação anual' end, padrao, premium);
  end if;
  if exists (select 1 from public.assinaturas where empresa_id = emp and status in ('aguardando', 'ativa', 'pausada')) then
    raise exception 'Esta empresa já tem uma renovação em andamento. Cancele-a antes de criar outra.';
  end if;
  valor := coalesce(p_valor_centavos, public.preco_cobranca(p_plano, ciclo, padrao, premium));
  if valor is null or valor <= 0 or valor > 100000000 then raise exception 'Valor inválido'; end if;
  email := lower(btrim(coalesce(p_pagador_email, '')));
  if email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or length(email) > 200 then
    raise exception 'Informe o e-mail da conta do Mercado Pago de quem vai pagar';
  end if;
  inicio := case when p_meses = 12 then p_inicio end;
  if inicio is not null and (inicio < now() + interval '1 day' or inicio > now() + interval '800 days') then
    raise exception 'A data da primeira cobrança da renovação é inválida (precisa ficar entre amanhã e 800 dias).';
  end if;
  comp := case when p_comprador is null or p_comprador = '{}'::jsonb or p_comprador = 'null'::jsonb then null else public.normalizar_comprador(p_comprador) end;

  insert into public.assinaturas (empresa_id, empresa_nome, criado_por, plano, meses, usuarios_admin, usuarios_padrao, usuarios_premium, valor_centavos,
                                  descricao, pagador_email, comprador, inicio_previsto)
  values (emp, e.nome, auth.uid(), p_plano, p_meses, admin_q, padrao, premium, valor, descr, email, comp, inicio)
  returning id into novo;
  -- a auditoria guarda o essencial, sem o e-mail nem os dados do comprador
  perform public.registrar_auditoria('gerar_assinatura', emp, e.nome,
    jsonb_build_object('assinatura', novo, 'plano', p_plano, 'meses', p_meses, 'valor_centavos', valor, 'usuarios_padrao', padrao, 'usuarios_premium', premium));
  return novo;
end $$;
revoke execute on function public.criar_renovacao(uuid, text, integer, integer, integer, bigint, text, jsonb, timestamptz, integer) from public, anon;
grant execute on function public.criar_renovacao(uuid, text, integer, integer, integer, bigint, text, jsonb, timestamptz, integer) to authenticated;

create or replace function public.listar_renovacoes(p_empresa uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.criado_em desc) from (
      select a.id, a.criado_em, a.descricao, a.plano, a.meses, a.valor_centavos, a.usuarios_admin, a.usuarios_padrao, a.usuarios_premium, a.pagador_email,
             a.comprador, a.status, a.link_assinatura, a.inicio_em, a.inicio_previsto, a.ativada_em, a.cancelada_em, a.proxima_cobranca, a.ultima_cobranca_em,
             a.ultima_falha, a.pendencia,
             (select count(*) from public.pedidos p where p.assinatura_id = a.id and p.status = 'pago') as mensalidades_pagas
        from public.assinaturas a where a.empresa_id = p_empresa order by a.criado_em desc limit 20) x), '[]'::jsonb);
end $$;
revoke execute on function public.listar_renovacoes(uuid) from public, anon;
grant execute on function public.listar_renovacoes(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Funções internas (chave de serviço)
-- ---------------------------------------------------------------
-- Quando começar a cobrar: a data prevista (renovação anual cujo primeiro ano é pago à parte) se ainda for futura; senão, com o plano do mesmo tipo
-- em vigor, no fim dele (o cliente não paga duas vezes o mesmo período); senão, ao contratar.
create or replace function public.preparar_assinatura_link(p_assinatura uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a record; fim timestamptz; inicio timestamptz;
begin
  select * into a from public.assinaturas where id = p_assinatura for update;
  if not found then return jsonb_build_object('resultado', 'assinatura_desconhecida'); end if;
  if a.status <> 'aguardando' then return jsonb_build_object('resultado', 'nao_aguardando', 'status', a.status); end if;
  if a.link_assinatura is not null then return jsonb_build_object('resultado', 'ja_tem_link', 'link', a.link_assinatura); end if;
  if a.inicio_previsto is not null and a.inicio_previsto > now() + interval '1 day' then
    inicio := a.inicio_previsto;
  else
    select plano_fim into fim from public.empresas where id = a.empresa_id and plano = a.plano and excluida_em is null;
    if fim is not null and fim > now() + interval '1 day' and fim < now() + interval '700 days' then inicio := fim; end if;
  end if;
  return jsonb_build_object('resultado', 'pronto', 'valor_centavos', a.valor_centavos, 'pagador_email', a.pagador_email, 'inicio', inicio,
                            'plano', a.plano, 'meses', a.meses);
end $$;
revoke execute on function public.preparar_assinatura_link(uuid) from public, anon, authenticated;
grant execute on function public.preparar_assinatura_link(uuid) to service_role;

-- Cada cobrança aprovada vira um pedido normal do plano e do período da assinatura (mesma lógica da migração 53, agora por plano e período).
create or replace function public.registrar_cobranca_assinatura(p_assinatura uuid, p_mp_assinatura_id text, p_mp_pagamento_id text, p_status text,
                                                               p_valor_centavos bigint, p_metodo text, p_parcelas integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a record; ped uuid; res jsonb;
begin
  select * into a from public.assinaturas where id = p_assinatura for update;
  if not found then return jsonb_build_object('resultado', 'assinatura_desconhecida'); end if;
  if a.mp_assinatura_id is not null and p_mp_assinatura_id is not null and a.mp_assinatura_id <> p_mp_assinatura_id then
    return jsonb_build_object('resultado', 'assinatura_de_outra');
  end if;
  if a.mp_assinatura_id is null and p_mp_assinatura_id is not null then
    update public.assinaturas set mp_assinatura_id = p_mp_assinatura_id where id = a.id;
  end if;

  select pedido_id into ped from public.pagamentos where mp_pagamento_id = p_mp_pagamento_id;
  if ped is null then
    if p_status <> 'approved' then
      update public.assinaturas set atualizado_em = now(),
             ultima_falha = case when p_status in ('rejected', 'cancelled') then format('Cobrança %s em %s (pagamento %s).', p_status, to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY'), p_mp_pagamento_id) else ultima_falha end
       where id = a.id;
      return jsonb_build_object('resultado', 'tentativa_registrada');
    end if;
    insert into public.pedidos (empresa_id, empresa_nome, criado_por, plano, ciclo, meses, usuarios_admin, usuarios_padrao, usuarios_premium,
                                valor_centavos, parcelas_max, descricao, renovacao, comprador, assinatura_id)
    values (a.empresa_id, a.empresa_nome, a.criado_por, a.plano,
            case when a.plano = 'individual' then null when a.meses = 1 then 'mensal' else 'anual' end, a.meses,
            case when a.plano = 'empresa' then a.usuarios_admin end, case when a.plano = 'empresa' then a.usuarios_padrao end,
            case when a.plano = 'empresa' then a.usuarios_premium end,
            a.valor_centavos, 1, left(a.descricao || case when a.meses = 1 then ' · mensalidade' else ' · cobrança anual' end, 200), true, a.comprador, a.id)
    returning id into ped;
  end if;

  res := public.registrar_pagamento_mp(ped, p_mp_pagamento_id, p_status, p_valor_centavos, p_metodo, p_parcelas);
  if res ->> 'resultado' = 'aplicado' then
    update public.assinaturas set ultima_cobranca_em = now(), ultima_falha = null, atualizado_em = now() where id = a.id;
  end if;
  return res || jsonb_build_object('pedido', ped);
end $$;
revoke execute on function public.registrar_cobranca_assinatura(uuid, text, text, text, bigint, text, integer) from public, anon, authenticated;
grant execute on function public.registrar_cobranca_assinatura(uuid, text, text, text, bigint, text, integer) to service_role;
