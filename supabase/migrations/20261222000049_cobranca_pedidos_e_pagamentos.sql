-- Fase D1 (cobrança): pedidos de contratação/renovação, pagamentos do Mercado Pago e a liberação do plano quando o pagamento é aprovado.
-- Depende das migrações 42 (eh_operador), 45 (contrato por tipo de usuário) e 47 (auditoria do operador).
--
--   * pedidos: cada cobrança que o operador gera para uma empresa (plano, ciclo, vagas, valor, parcelas e o link de pagamento).
--     Sem chave estrangeira: o registro financeiro sobrevive à empresa. Fechada a clientes; só o operador lê, por listar_pedidos().
--   * pagamentos: cada pagamento informado pelo Mercado Pago. O identificador do Mercado Pago é único: o mesmo aviso repetido nunca conta duas vezes.
--   * registrar_pagamento_mp(): chamada só pela função de servidor (chave de serviço), depois de validar a assinatura e consultar o
--     pagamento na API do Mercado Pago. Aprovado e com o valor certo: marca o pedido como pago e estende/aplica o contrato.
--     Nunca perde um pagamento: se o contrato não puder ser aplicado, o pedido fica "pago" com uma pendência escrita para o operador.
--   * aplicar_contrato(): o corpo de definir_contrato_empresa sem a checagem de operador (uso interno). definir_contrato_empresa passa a chamá-la.

-- ---------------------------------------------------------------
-- Contrato: parte interna reaproveitada pelo pagamento
-- ---------------------------------------------------------------
create or replace function public.aplicar_contrato(emp uuid, p_plano text, p_ciclo text, p_inicio timestamptz, p_fim timestamptz,
                                                   p_admin integer, p_padrao integer, p_premium integer)
returns void language plpgsql security definer set search_path = public as $$
declare m record; np integer; nm integer;
begin
  if not exists (select 1 from public.empresas where id = emp) then raise exception 'Empresa não encontrada'; end if;
  if p_plano not in ('gratis', 'individual', 'empresa', 'ilimitado') then raise exception 'Plano inválido'; end if;
  if p_ciclo is not null and p_ciclo not in ('mensal', 'anual') then raise exception 'Ciclo inválido'; end if;
  if p_inicio is not null and p_fim is not null and p_fim <= p_inicio then raise exception 'O fim do plano deve ser depois do início'; end if;
  if p_plano = 'empresa' then
    if p_ciclo is null then raise exception 'Informe se o plano é mensal ou anual'; end if;
    if coalesce(p_admin, 0) < 1 then raise exception 'O contrato precisa de ao menos 1 administrador'; end if;
    if coalesce(p_padrao, -1) < 0 or coalesce(p_premium, -1) < 0 then raise exception 'Informe as vagas de usuário padrão e premium'; end if;
    if p_padrao + p_premium < 10 then
      raise exception 'O plano Empresa precisa de no mínimo 10 usuários (padrão + premium). Informado: %', p_padrao + p_premium;
    end if;
    -- o contrato não pode ficar abaixo do que já está em uso
    if (select count(*) from public.membros where empresa_id = emp and papel = 'admin') > p_admin then
      raise exception 'Há mais administradores em uso do que o contrato informado';
    end if;
    if (select count(*) from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'padrao') > p_padrao then
      raise exception 'Há mais usuários padrão em uso do que o contrato informado';
    end if;
    if (select count(*) from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'premium') > p_premium then
      raise exception 'Há mais usuários premium em uso do que o contrato informado';
    end if;
  end if;

  update public.empresas set plano = p_plano, ciclo = p_ciclo, plano_inicio = p_inicio, plano_fim = p_fim,
         usuarios_admin   = case when p_plano = 'empresa' then p_admin end,
         usuarios_padrao  = case when p_plano = 'empresa' then p_padrao end,
         usuarios_premium = case when p_plano = 'empresa' then p_premium end,
         usuarios_contratados = case when p_plano = 'empresa' then p_admin + p_padrao + p_premium end
   where id = emp;

  if p_plano = 'empresa' then
    select count(*) into np from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'padrao';
    select count(*) into nm from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'premium';
    for m in select usuario_id, acesso_total from public.membros where empresa_id = emp and papel <> 'admin' and licenca is null order by criado_em loop
      if m.acesso_total and nm >= p_premium then raise exception 'Faltam vagas de usuário premium para quem já vê todos os projetos'; end if;
      if m.acesso_total or nm < p_premium then
        update public.membros set licenca = 'premium' where empresa_id = emp and usuario_id = m.usuario_id; nm := nm + 1;
      elsif np < p_padrao then
        update public.membros set licenca = 'padrao' where empresa_id = emp and usuario_id = m.usuario_id; np := np + 1;
      else
        raise exception 'Faltam vagas no contrato para a equipe atual';
      end if;
    end loop;
  end if;
end $$;
revoke execute on function public.aplicar_contrato(uuid, text, text, timestamptz, timestamptz, integer, integer, integer) from public, anon, authenticated;

-- O operador continua chamando a mesma função de antes: só a checagem de permissão fica aqui, o resto é aplicar_contrato
create or replace function public.definir_contrato_empresa(emp uuid, p_plano text, p_ciclo text, p_inicio timestamptz, p_fim timestamptz,
                                                           p_admin integer, p_padrao integer, p_premium integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  perform public.aplicar_contrato(emp, p_plano, p_ciclo, p_inicio, p_fim, p_admin, p_padrao, p_premium);
end $$;

-- ---------------------------------------------------------------
-- Auditoria: duas ações novas do operador
-- ---------------------------------------------------------------
alter table public.auditoria_operador drop constraint auditoria_operador_acao_check;
alter table public.auditoria_operador add constraint auditoria_operador_acao_check
  check (acao in ('criar_empresa', 'contrato', 'pessoa_fisica', 'congelar', 'descongelar', 'excluir_empresa',
                  'restaurar_empresa', 'apagar_empresa', 'resolver_chamado', 'reabrir_chamado', 'abrir_empresa',
                  'gerar_cobranca', 'cancelar_cobranca'));

-- ---------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------
create table public.pedidos (
  id             uuid primary key default gen_random_uuid(),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  expira_em      timestamptz not null default now() + interval '30 days',
  empresa_id     uuid not null,                       -- sem chave estrangeira: o registro financeiro sobrevive à empresa
  empresa_nome   text not null,
  criado_por     uuid,
  plano          text not null check (plano in ('individual', 'empresa')),
  ciclo          text check (ciclo in ('mensal', 'anual')),
  meses          integer not null check (meses in (1, 12)),
  usuarios_admin integer, usuarios_padrao integer, usuarios_premium integer,
  valor_centavos bigint not null check (valor_centavos > 0 and valor_centavos <= 100000000),
  parcelas_max   integer not null default 1 check (parcelas_max between 1 and 12),
  renovacao      boolean not null default true,        -- true: soma ao fim do plano vigente (mesmo plano); false: o plano conta a partir do pagamento
  descricao      text not null check (length(descricao) between 3 and 200),
  status         text not null default 'aberto' check (status in ('aberto', 'pago', 'cancelado', 'estornado')),
  link_pagamento text,
  mp_preferencia_id text,
  pago_em        timestamptz,
  aplicado_em    timestamptz,
  pendencia      text,                                 -- o que o operador precisa resolver (ex.: pago, mas o contrato não coube)
  constraint pedidos_contrato_ok check (
    (plano = 'individual' and ciclo is null and meses = 12 and usuarios_admin is null and usuarios_padrao is null and usuarios_premium is null)
    or (plano = 'empresa' and ciclo is not null and meses = case ciclo when 'mensal' then 1 else 12 end
        and coalesce(usuarios_admin, 0) >= 1 and coalesce(usuarios_padrao, -1) >= 0 and coalesce(usuarios_premium, -1) >= 0
        and usuarios_padrao + usuarios_premium >= 10))
);
create index pedidos_empresa on public.pedidos (empresa_id, criado_em desc);
alter table public.pedidos enable row level security;
revoke all on public.pedidos from anon, authenticated;
grant select, update on public.pedidos to service_role;

create table public.pagamentos (
  id                bigint generated always as identity primary key,
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now(),
  pedido_id         uuid not null references public.pedidos (id),
  mp_pagamento_id   text not null unique,              -- identificador do pagamento no Mercado Pago: o mesmo aviso repetido não duplica
  status            text not null check (length(status) between 1 and 40),
  valor_centavos    bigint not null check (valor_centavos >= 0),
  metodo            text,
  parcelas          integer
);
create index pagamentos_pedido on public.pagamentos (pedido_id);
alter table public.pagamentos enable row level security;
revoke all on public.pagamentos from anon, authenticated;
grant select on public.pagamentos to service_role;

-- ---------------------------------------------------------------
-- Operador: gerar, cancelar e listar cobranças
-- ---------------------------------------------------------------
create or replace function public.criar_pedido(emp uuid, p_plano text, p_ciclo text, p_admin integer, p_padrao integer, p_premium integer,
                                               p_valor_centavos bigint, p_parcelas integer, p_descricao text, p_renovacao boolean default true)
returns uuid language plpgsql security definer set search_path = public as $$
declare e record; novo uuid; meses integer; parcelas integer;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  select id, nome, plano, excluida_em into e from public.empresas where id = emp;
  if not found then raise exception 'Empresa não encontrada'; end if;
  if e.excluida_em is not null then raise exception 'A empresa está excluída: restaure-a antes de gerar uma cobrança'; end if;
  if e.plano = 'ilimitado' then raise exception 'Empresa sem limites não tem cobrança'; end if;
  if p_plano not in ('individual', 'empresa') then raise exception 'Plano inválido para cobrança'; end if;
  if p_valor_centavos is null or p_valor_centavos <= 0 or p_valor_centavos > 100000000 then raise exception 'Valor inválido'; end if;
  if length(trim(coalesce(p_descricao, ''))) < 3 then raise exception 'Informe a descrição da cobrança'; end if;
  if p_plano = 'individual' then
    meses := 12; p_ciclo := null; p_admin := null; p_padrao := null; p_premium := null;
  else
    if p_ciclo not in ('mensal', 'anual') then raise exception 'Informe se o plano é mensal ou anual'; end if;
    meses := case p_ciclo when 'mensal' then 1 else 12 end;
    if coalesce(p_admin, 0) < 1 then raise exception 'O contrato precisa de ao menos 1 administrador'; end if;
    if coalesce(p_padrao, -1) < 0 or coalesce(p_premium, -1) < 0 then raise exception 'Informe as vagas de usuário padrão e premium'; end if;
    if p_padrao + p_premium < 10 then
      raise exception 'O plano Empresa precisa de no mínimo 10 usuários (padrão + premium). Informado: %', p_padrao + p_premium;
    end if;
    if (select count(*) from public.membros where empresa_id = emp and papel = 'admin') > p_admin
       or (select count(*) from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'padrao') > p_padrao
       or (select count(*) from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'premium') > p_premium then
      raise exception 'O contrato do pedido fica abaixo do que a empresa já usa';
    end if;
  end if;
  -- parcelamento só no pagamento de 12 meses
  parcelas := case when meses = 12 then least(greatest(coalesce(p_parcelas, 1), 1), 12) else 1 end;
  insert into public.pedidos (empresa_id, empresa_nome, criado_por, plano, ciclo, meses, usuarios_admin, usuarios_padrao, usuarios_premium,
                              valor_centavos, parcelas_max, descricao, renovacao)
  values (emp, e.nome, auth.uid(), p_plano, p_ciclo, meses, p_admin, p_padrao, p_premium, p_valor_centavos, parcelas, trim(p_descricao), coalesce(p_renovacao, true))
  returning id into novo;
  perform public.registrar_auditoria('gerar_cobranca', emp, e.nome,
    jsonb_build_object('pedido', novo, 'plano', p_plano, 'ciclo', p_ciclo, 'valor_centavos', p_valor_centavos, 'parcelas', parcelas, 'renovacao', coalesce(p_renovacao, true)));
  return novo;
end $$;
revoke execute on function public.criar_pedido(uuid, text, text, integer, integer, integer, bigint, integer, text, boolean) from public, anon;
grant execute on function public.criar_pedido(uuid, text, text, integer, integer, integer, bigint, integer, text, boolean) to authenticated;

-- Cancela uma cobrança em aberto (o link deixa de valer para o sistema: pagamento feito depois fica como pendência do operador)
create or replace function public.cancelar_pedido(p_pedido uuid)
returns void language plpgsql security definer set search_path = public as $$
declare p record;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  select * into p from public.pedidos where id = p_pedido for update;
  if not found then raise exception 'Cobrança não encontrada'; end if;
  if p.status <> 'aberto' then raise exception 'Só dá para cancelar uma cobrança em aberto'; end if;
  update public.pedidos set status = 'cancelado', atualizado_em = now() where id = p_pedido;
  perform public.registrar_auditoria('cancelar_cobranca', p.empresa_id, p.empresa_nome, jsonb_build_object('pedido', p.id, 'valor_centavos', p.valor_centavos));
end $$;
revoke execute on function public.cancelar_pedido(uuid) from public, anon;
grant execute on function public.cancelar_pedido(uuid) to authenticated;

-- Cobranças de uma empresa (só o operador), da mais nova para a mais antiga, com os pagamentos de cada uma
create or replace function public.listar_pedidos(p_empresa uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.criado_em desc) from (
      select p.id, p.criado_em, p.expira_em, p.plano, p.ciclo, p.meses, p.usuarios_admin, p.usuarios_padrao, p.usuarios_premium,
             p.valor_centavos, p.parcelas_max, p.renovacao, p.descricao, p.status, p.link_pagamento, p.pago_em, p.aplicado_em, p.pendencia,
             (p.status = 'aberto' and p.expira_em < now()) as expirado,
             coalesce((select jsonb_agg(jsonb_build_object('mp_pagamento_id', g.mp_pagamento_id, 'status', g.status, 'valor_centavos', g.valor_centavos,
                                                            'metodo', g.metodo, 'parcelas', g.parcelas, 'atualizado_em', g.atualizado_em) order by g.criado_em)
                         from public.pagamentos g where g.pedido_id = p.id), '[]'::jsonb) as pagamentos
        from public.pedidos p where p.empresa_id = p_empresa order by p.criado_em desc limit 100) x), '[]'::jsonb);
end $$;
revoke execute on function public.listar_pedidos(uuid) from public, anon;
grant execute on function public.listar_pedidos(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Pagamento: chamado só pela função de servidor (chave de serviço)
-- ---------------------------------------------------------------
-- Aplica um pedido pago ao contrato. Renovação (pedido marcado como renovação e mesmo plano ainda vigente) soma os meses ao fim atual; nos demais casos conta de agora.
create or replace function public.aplicar_pedido(p_pedido uuid)
returns void language plpgsql security definer set search_path = public as $$
declare p record; e record; inicio timestamptz; fim timestamptz; hoje_sp timestamp;
begin
  select * into p from public.pedidos where id = p_pedido;
  select plano, plano_inicio, plano_fim, excluida_em into e from public.empresas where id = p.empresa_id;
  if not found then raise exception 'A empresa não existe mais'; end if;
  if e.excluida_em is not null then raise exception 'A empresa está excluída'; end if;
  if p.renovacao and e.plano = p.plano and e.plano_fim is not null and e.plano_fim > now() then
    inicio := coalesce(e.plano_inicio, now());
    fim := ((e.plano_fim at time zone 'America/Sao_Paulo') + make_interval(months => p.meses)) at time zone 'America/Sao_Paulo';
  else
    inicio := now();
    hoje_sp := date_trunc('day', now() at time zone 'America/Sao_Paulo');
    fim := (hoje_sp + make_interval(months => p.meses) + interval '1 day' - interval '1 second') at time zone 'America/Sao_Paulo';
  end if;
  perform public.aplicar_contrato(p.empresa_id, p.plano, p.ciclo, inicio, fim, p.usuarios_admin, p.usuarios_padrao, p.usuarios_premium);
end $$;
revoke execute on function public.aplicar_pedido(uuid) from public, anon, authenticated;

create or replace function public.registrar_pagamento_mp(p_pedido uuid, p_mp_id text, p_status text, p_valor_centavos bigint, p_metodo text, p_parcelas integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p record; anterior text; de_outro uuid; resultado text := 'registrado';
begin
  select * into p from public.pedidos where id = p_pedido for update;
  if not found then return jsonb_build_object('resultado', 'pedido_desconhecido'); end if;
  select status, pedido_id into anterior, de_outro from public.pagamentos where mp_pagamento_id = p_mp_id;
  -- o identificador do Mercado Pago pertence a um único pedido: se já está ligado a outro, não mexemos em nada
  if de_outro is not null and de_outro <> p.id then return jsonb_build_object('resultado', 'pagamento_de_outro_pedido'); end if;
  insert into public.pagamentos (pedido_id, mp_pagamento_id, status, valor_centavos, metodo, parcelas)
  values (p.id, p_mp_id, left(p_status, 40), greatest(coalesce(p_valor_centavos, 0), 0), p_metodo, p_parcelas)
  on conflict (mp_pagamento_id) do update
     set status = excluded.status, valor_centavos = excluded.valor_centavos, metodo = excluded.metodo, parcelas = excluded.parcelas, atualizado_em = now();

  if p_status = 'approved' then
    if p_valor_centavos is distinct from p.valor_centavos then
      update public.pedidos set pendencia = format('Pagamento aprovado com valor diferente do pedido (pago %s, pedido %s). Confira no Mercado Pago.',
                                                    p_valor_centavos, p.valor_centavos), atualizado_em = now() where id = p.id;
      return jsonb_build_object('resultado', 'valor_divergente');
    end if;
    if p.status = 'aberto' then
      begin
        perform public.aplicar_pedido(p.id);
        update public.pedidos set status = 'pago', pago_em = now(), aplicado_em = now(), pendencia = null, atualizado_em = now() where id = p.id;
        resultado := 'aplicado';
      exception when others then
        -- o dinheiro entrou: o pedido fica pago e o operador vê o que impediu o contrato
        update public.pedidos set status = 'pago', pago_em = now(), pendencia = 'Pago, mas o contrato não foi aplicado: ' || sqlerrm, atualizado_em = now() where id = p.id;
        resultado := 'pago_sem_contrato';
      end;
    elsif p.status = 'cancelado' then
      update public.pedidos set status = 'pago', pago_em = now(),
             pendencia = 'Pago depois de a cobrança ser cancelada: aplique o contrato à mão ou estorne no Mercado Pago.', atualizado_em = now() where id = p.id;
      resultado := 'pago_apos_cancelar';
    elsif anterior is null then
      -- outro pagamento aprovado para um pedido que já estava pago
      update public.pedidos set pendencia = coalesce(pendencia || ' ', '') || 'Pagamento duplicado (' || p_mp_id || '): estorne o excedente no Mercado Pago.',
             atualizado_em = now() where id = p.id;
      resultado := 'duplicado';
    else
      resultado := 'ja_aplicado';
    end if;
  elsif p_status in ('refunded', 'charged_back') and p.status = 'pago' then
    update public.pedidos set status = 'estornado', pendencia = 'Pagamento devolvido (' || p_status || '): confira se o contrato da empresa deve voltar.',
           atualizado_em = now() where id = p.id;
    resultado := 'estornado';
  end if;
  return jsonb_build_object('resultado', resultado);
end $$;
revoke execute on function public.registrar_pagamento_mp(uuid, text, text, bigint, text, integer) from public, anon, authenticated;
grant execute on function public.registrar_pagamento_mp(uuid, text, text, bigint, text, integer) to service_role;

-- O operador dá a pendência de um pedido por resolvida (depois de conferir no Mercado Pago ou ajustar o contrato)
create or replace function public.resolver_pendencia_pedido(p_pedido uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  update public.pedidos set pendencia = null, atualizado_em = now() where id = p_pedido;
  if not found then raise exception 'Cobrança não encontrada'; end if;
end $$;
revoke execute on function public.resolver_pendencia_pedido(uuid) from public, anon;
grant execute on function public.resolver_pendencia_pedido(uuid) to authenticated;
