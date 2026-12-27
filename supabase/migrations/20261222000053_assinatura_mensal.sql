-- Fase D3 (cobrança): assinatura mensal no cartão pelas "Assinaturas" do Mercado Pago (plano Empresa, ciclo mensal).
-- Depende das migrações 42 (eh_operador), 45 (contrato), 49 (pedidos e pagamentos), 51 (devolução) e 52 (nota fiscal).
--
--   * assinaturas: uma assinatura por empresa (a que está em andamento), com o valor combinado, as vagas, o e-mail da conta do Mercado Pago do cliente
--     (o Mercado Pago recusa o pagamento se o e-mail não for o da conta de quem paga) e os dados do comprador para a nota fiscal.
--     Sem chave estrangeira: o registro financeiro sobrevive à empresa. Fechada a clientes; só o operador lê, por listar_assinaturas().
--   * Cada mensalidade APROVADA vira um pedido normal (pedidos.assinatura_id): o plano renova um mês, a nota fiscal sai sozinha e a devolução
--     funciona como em qualquer pagamento. Mensalidade recusada não cria pedido: o plano simplesmente não é estendido e a empresa segue o
--     fluxo normal de fim de plano (nenhum estado novo).
--   * Funções internas (só a função de servidor, com a chave de serviço): registrar_assinatura_mp (situação da assinatura),
--     registrar_cobranca_assinatura (cada cobrança mensal), preparar_assinatura_link, registrar_assinatura_link e preparar_cancelamento_assinatura.
--     Aceitam avisos repetidos e fora de ordem; assinatura cancelada nunca volta.
--   * O valor combinado é decidido AQUI no banco (preço padrão ou ajuste do operador); o que o Mercado Pago cobra diferente vira pendência, nunca contrato.

-- ---------------------------------------------------------------
-- Auditoria: duas ações novas do operador
-- ---------------------------------------------------------------
alter table public.auditoria_operador drop constraint auditoria_operador_acao_check;
alter table public.auditoria_operador add constraint auditoria_operador_acao_check
  check (acao in ('criar_empresa', 'contrato', 'pessoa_fisica', 'congelar', 'descongelar', 'excluir_empresa',
                  'restaurar_empresa', 'apagar_empresa', 'resolver_chamado', 'reabrir_chamado', 'abrir_empresa',
                  'gerar_cobranca', 'cancelar_cobranca', 'devolver_cobranca',
                  'dados_nota', 'emitir_nota', 'cancelar_nota',
                  'gerar_assinatura', 'cancelar_assinatura'));

-- ---------------------------------------------------------------
-- Dados do comprador (a mesma regra de definir_comprador_pedido, em uma função interna reaproveitável)
-- ---------------------------------------------------------------
create or replace function public.normalizar_comprador(p_comprador jsonb)
returns jsonb language plpgsql stable set search_path = public as $$
declare c jsonb := coalesce(p_comprador, '{}'::jsonb); e jsonb := coalesce(p_comprador -> 'endereco', '{}'::jsonb);
        nome text; doc text; email text; cep text; logradouro text; numero text; compl text; bairro text; cidade text; uf text;
begin
  nome := btrim(coalesce(c ->> 'nome', ''));
  doc := public.documento_normalizado(c ->> 'documento');
  email := lower(btrim(coalesce(c ->> 'email', '')));
  cep := regexp_replace(coalesce(e ->> 'cep', ''), '\D', '', 'g');
  logradouro := btrim(coalesce(e ->> 'logradouro', ''));
  numero := btrim(coalesce(e ->> 'numero', ''));
  compl := btrim(coalesce(e ->> 'complemento', ''));
  bairro := btrim(coalesce(e ->> 'bairro', ''));
  cidade := btrim(coalesce(e ->> 'cidade', ''));
  uf := upper(btrim(coalesce(e ->> 'uf', '')));
  if length(nome) < 3 or length(nome) > 150 then raise exception 'Informe o nome ou a razão social do comprador (3 a 150 letras)'; end if;
  if not public.documento_valido(doc) then raise exception 'CPF ou CNPJ inválido'; end if;
  if email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or length(email) > 200 then raise exception 'E-mail do comprador inválido'; end if;
  if cep !~ '^[0-9]{8}$' then raise exception 'CEP inválido (8 números)'; end if;
  if length(logradouro) < 2 or length(logradouro) > 150 then raise exception 'Informe a rua do comprador'; end if;
  if length(numero) < 1 or length(numero) > 20 then raise exception 'Informe o número do endereço (ou S/N)'; end if;
  if length(compl) > 100 then raise exception 'Complemento muito longo (até 100 letras)'; end if;
  if length(bairro) < 2 or length(bairro) > 100 then raise exception 'Informe o bairro do comprador'; end if;
  if length(cidade) < 2 or length(cidade) > 100 then raise exception 'Informe a cidade do comprador'; end if;
  if uf not in ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO') then
    raise exception 'Estado (UF) inválido';
  end if;
  return jsonb_build_object('nome', nome, 'documento', doc, 'email', email,
           'endereco', jsonb_build_object('cep', cep, 'logradouro', logradouro, 'numero', numero, 'complemento', nullif(compl, ''),
                                          'bairro', bairro, 'cidade', cidade, 'uf', uf));
end $$;
revoke execute on function public.normalizar_comprador(jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Tabela
-- ---------------------------------------------------------------
create table public.assinaturas (
  id               uuid primary key default gen_random_uuid(),   -- vai ao Mercado Pago como external_reference (sem dado pessoal)
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now(),
  empresa_id       uuid not null,                                -- sem chave estrangeira: o registro financeiro sobrevive à empresa
  empresa_nome     text not null,
  criado_por       uuid,
  usuarios_admin   integer not null check (usuarios_admin >= 1),
  usuarios_padrao  integer not null check (usuarios_padrao >= 0),
  usuarios_premium integer not null check (usuarios_premium >= 0),
  valor_centavos   bigint not null check (valor_centavos > 0 and valor_centavos <= 100000000),
  descricao        text not null check (length(descricao) between 3 and 200),
  pagador_email    text not null check (length(pagador_email) <= 200),   -- e-mail da conta do Mercado Pago de quem paga
  comprador        jsonb,                                         -- dados para a nota fiscal, copiados para cada mensalidade
  status           text not null default 'aguardando' check (status in ('aguardando', 'ativa', 'pausada', 'cancelada')),
  mp_assinatura_id text unique,
  link_assinatura  text,
  inicio_em        timestamptz,                                   -- quando o Mercado Pago deve fazer a primeira cobrança (nulo = ao contratar)
  ativada_em       timestamptz,
  cancelada_em     timestamptz,
  proxima_cobranca timestamptz,
  ultima_cobranca_em timestamptz,
  ultima_falha     text,                                          -- última tentativa de cobrança que não foi aprovada
  pendencia        text,                                          -- o que o operador precisa conferir
  constraint assinaturas_contrato_ok check (usuarios_padrao + usuarios_premium >= 10)
);
create index assinaturas_empresa on public.assinaturas (empresa_id, criado_em desc);
-- só uma assinatura em andamento por empresa
create unique index assinaturas_uma_em_andamento on public.assinaturas (empresa_id) where status in ('aguardando', 'ativa', 'pausada');
alter table public.assinaturas enable row level security;
revoke all on public.assinaturas from anon, authenticated;
grant select, update on public.assinaturas to service_role;

alter table public.pedidos add column if not exists assinatura_id uuid;
create index if not exists pedidos_assinatura on public.pedidos (assinatura_id) where assinatura_id is not null;

-- ---------------------------------------------------------------
-- Operador: criar, listar e cuidar das assinaturas
-- ---------------------------------------------------------------
create or replace function public.criar_assinatura(emp uuid, p_padrao integer, p_premium integer, p_valor_centavos bigint, p_pagador_email text, p_comprador jsonb default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare e record; novo uuid; admin_q integer; valor bigint; email text; comp jsonb;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  select id, nome, plano, plano_fim, excluida_em, usuarios_admin into e from public.empresas where id = emp;
  if not found then raise exception 'Empresa não encontrada'; end if;
  if e.excluida_em is not null then raise exception 'A empresa está excluída: restaure-a antes de criar uma assinatura'; end if;
  if e.plano = 'ilimitado' then raise exception 'Empresa sem limites não tem cobrança'; end if;
  if e.plano = 'individual' and e.plano_fim is not null and e.plano_fim > now() then
    raise exception 'A empresa tem o plano Individual em vigor. Para assinar o Empresa, troque o contrato antes.';
  end if;
  if coalesce(p_padrao, -1) < 0 or coalesce(p_premium, -1) < 0 or p_padrao > 5000 or p_premium > 5000 then raise exception 'Informe as vagas de usuário padrão e premium'; end if;
  if p_padrao + p_premium < 10 then
    raise exception 'O plano Empresa precisa de no mínimo 10 usuários (padrão + premium). Informado: %', p_padrao + p_premium;
  end if;
  admin_q := case when e.plano = 'empresa' then coalesce(e.usuarios_admin, 1) else 1 end;
  if (select count(*) from public.membros where empresa_id = emp and papel = 'admin') > admin_q
     or (select count(*) from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'padrao') > p_padrao
     or (select count(*) from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'premium') > p_premium then
    raise exception 'As vagas escolhidas ficam abaixo do que a empresa já usa';
  end if;
  if exists (select 1 from public.assinaturas where empresa_id = emp and status in ('aguardando', 'ativa', 'pausada')) then
    raise exception 'Esta empresa já tem uma assinatura em andamento. Cancele-a antes de criar outra.';
  end if;
  valor := coalesce(p_valor_centavos, public.preco_cobranca('empresa', 'mensal', p_padrao, p_premium));
  if valor is null or valor <= 0 or valor > 100000000 then raise exception 'Valor inválido'; end if;
  email := lower(btrim(coalesce(p_pagador_email, '')));
  if email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or length(email) > 200 then
    raise exception 'Informe o e-mail da conta do Mercado Pago de quem vai pagar';
  end if;
  comp := case when p_comprador is null or p_comprador = '{}'::jsonb or p_comprador = 'null'::jsonb then null else public.normalizar_comprador(p_comprador) end;

  insert into public.assinaturas (empresa_id, empresa_nome, criado_por, usuarios_admin, usuarios_padrao, usuarios_premium, valor_centavos, descricao, pagador_email, comprador)
  values (emp, e.nome, auth.uid(), admin_q, p_padrao, p_premium, valor,
          format('FCapEx Empresa · mensal · %s padrão + %s premium', p_padrao, p_premium), email, comp)
  returning id into novo;
  -- a auditoria guarda o essencial, sem o e-mail nem os dados do comprador
  perform public.registrar_auditoria('gerar_assinatura', emp, e.nome,
    jsonb_build_object('assinatura', novo, 'valor_centavos', valor, 'usuarios_padrao', p_padrao, 'usuarios_premium', p_premium));
  return novo;
end $$;
revoke execute on function public.criar_assinatura(uuid, integer, integer, bigint, text, jsonb) from public, anon;
grant execute on function public.criar_assinatura(uuid, integer, integer, bigint, text, jsonb) to authenticated;

-- Dados do comprador das próximas mensalidades (as já emitidas não mudam)
create or replace function public.definir_comprador_assinatura(p_assinatura uuid, p_comprador jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare a record;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  select * into a from public.assinaturas where id = p_assinatura for update;
  if not found then raise exception 'Assinatura não encontrada'; end if;
  if a.status = 'cancelada' then raise exception 'A assinatura está cancelada'; end if;
  update public.assinaturas set comprador = public.normalizar_comprador(p_comprador), atualizado_em = now() where id = a.id;
  perform public.registrar_auditoria('dados_nota', a.empresa_id, a.empresa_nome, jsonb_build_object('assinatura', a.id));
end $$;
revoke execute on function public.definir_comprador_assinatura(uuid, jsonb) from public, anon;
grant execute on function public.definir_comprador_assinatura(uuid, jsonb) to authenticated;

create or replace function public.resolver_pendencia_assinatura(p_assinatura uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  update public.assinaturas set pendencia = null, atualizado_em = now() where id = p_assinatura;
  if not found then raise exception 'Assinatura não encontrada'; end if;
end $$;
revoke execute on function public.resolver_pendencia_assinatura(uuid) from public, anon;
grant execute on function public.resolver_pendencia_assinatura(uuid) to authenticated;

-- Assinaturas de uma empresa (só o operador), da mais nova para a mais antiga
create or replace function public.listar_assinaturas(p_empresa uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.criado_em desc) from (
      select a.id, a.criado_em, a.descricao, a.valor_centavos, a.usuarios_admin, a.usuarios_padrao, a.usuarios_premium, a.pagador_email,
             a.comprador, a.status, a.link_assinatura, a.inicio_em, a.ativada_em, a.cancelada_em, a.proxima_cobranca, a.ultima_cobranca_em,
             a.ultima_falha, a.pendencia,
             (select count(*) from public.pedidos p where p.assinatura_id = a.id and p.status = 'pago') as mensalidades_pagas
        from public.assinaturas a where a.empresa_id = p_empresa order by a.criado_em desc limit 20) x), '[]'::jsonb);
end $$;
revoke execute on function public.listar_assinaturas(uuid) from public, anon;
grant execute on function public.listar_assinaturas(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Funções internas (só a função de servidor, com a chave de serviço)
-- ---------------------------------------------------------------
-- Antes de criar a assinatura no Mercado Pago: confere que ainda está aguardando e diz quando começar a cobrar.
-- Com um plano Empresa em vigor, a primeira cobrança é no fim dele (para o cliente não pagar duas vezes); senão, ao contratar.
create or replace function public.preparar_assinatura_link(p_assinatura uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a record; fim timestamptz; inicio timestamptz;
begin
  select * into a from public.assinaturas where id = p_assinatura for update;
  if not found then return jsonb_build_object('resultado', 'assinatura_desconhecida'); end if;
  if a.status <> 'aguardando' then return jsonb_build_object('resultado', 'nao_aguardando', 'status', a.status); end if;
  if a.link_assinatura is not null then return jsonb_build_object('resultado', 'ja_tem_link', 'link', a.link_assinatura); end if;
  select plano_fim into fim from public.empresas where id = a.empresa_id and plano = 'empresa' and excluida_em is null;
  if fim is not null and fim > now() + interval '1 day' and fim < now() + interval '700 days' then inicio := fim; end if;
  return jsonb_build_object('resultado', 'pronto', 'valor_centavos', a.valor_centavos, 'pagador_email', a.pagador_email, 'inicio', inicio);
end $$;
revoke execute on function public.preparar_assinatura_link(uuid) from public, anon, authenticated;
grant execute on function public.preparar_assinatura_link(uuid) to service_role;

create or replace function public.registrar_assinatura_link(p_assinatura uuid, p_mp_id text, p_link text, p_inicio timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.assinaturas set mp_assinatura_id = coalesce(mp_assinatura_id, p_mp_id), link_assinatura = p_link, inicio_em = p_inicio, atualizado_em = now()
   where id = p_assinatura and status = 'aguardando' and link_assinatura is null;
end $$;
revoke execute on function public.registrar_assinatura_link(uuid, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.registrar_assinatura_link(uuid, text, text, timestamptz) to service_role;

-- Situação da assinatura segundo o Mercado Pago (pending, authorized, paused, cancelled). Repetida ou fora de ordem: sem estrago.
-- Com p_operador (cancelamento pedido pelo painel) a auditoria registra quem cancelou.
create or replace function public.registrar_assinatura_mp(p_assinatura uuid, p_mp_id text, p_status text, p_valor_centavos bigint default null,
                                                         p_proxima timestamptz default null, p_operador uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a record; novo text;
begin
  select * into a from public.assinaturas where id = p_assinatura for update;
  if not found then return jsonb_build_object('resultado', 'assinatura_desconhecida'); end if;
  if a.mp_assinatura_id is not null and p_mp_id is not null and a.mp_assinatura_id <> p_mp_id then
    return jsonb_build_object('resultado', 'assinatura_de_outra');
  end if;
  novo := case p_status when 'pending' then 'aguardando' when 'authorized' then 'ativa' when 'paused' then 'pausada' when 'cancelled' then 'cancelada' end;
  if novo is null then return jsonb_build_object('resultado', 'situacao_sem_tratamento'); end if;
  if a.status = 'cancelada' then return jsonb_build_object('resultado', 'ja_cancelada'); end if;
  if novo = 'aguardando' and a.status <> 'aguardando' then return jsonb_build_object('resultado', 'fora_de_ordem'); end if;

  update public.assinaturas set
         status = novo,
         mp_assinatura_id = coalesce(mp_assinatura_id, p_mp_id),
         ativada_em = case when novo = 'ativa' and ativada_em is null then now() else ativada_em end,
         cancelada_em = case when novo = 'cancelada' then now() else cancelada_em end,
         proxima_cobranca = case when novo = 'cancelada' then null else coalesce(p_proxima, proxima_cobranca) end,
         pendencia = case when novo <> 'cancelada' and p_valor_centavos is not null and p_valor_centavos <> valor_centavos
                          then format('O valor da assinatura no Mercado Pago (%s centavos) é diferente do combinado (%s centavos). Confira lá.', p_valor_centavos, valor_centavos)
                          else pendencia end,
         atualizado_em = now()
   where id = a.id;
  if novo = 'cancelada' and p_operador is not null then
    insert into public.auditoria_operador (operador_id, operador_email, acao, empresa_id, empresa_nome, detalhes)
    values (p_operador, (select email::text from auth.users where id = p_operador), 'cancelar_assinatura', a.empresa_id, a.empresa_nome,
            jsonb_build_object('assinatura', a.id, 'valor_centavos', a.valor_centavos));
  end if;
  return jsonb_build_object('resultado', 'atualizada', 'status', novo);
end $$;
revoke execute on function public.registrar_assinatura_mp(uuid, text, text, bigint, timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.registrar_assinatura_mp(uuid, text, text, bigint, timestamptz, uuid) to service_role;

-- Cada cobrança mensal (pagamento do Mercado Pago). Aprovada e ainda desconhecida: cria o pedido do mês e entrega a registrar_pagamento_mp,
-- que confere o valor, não duplica e aplica o contrato (soma um mês). Já conhecida (devolução, contestação): atualiza o pedido que já existe.
-- Recusada ou pendente: só anota na assinatura, sem criar pedido.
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
    values (a.empresa_id, a.empresa_nome, a.criado_por, 'empresa', 'mensal', 1, a.usuarios_admin, a.usuarios_padrao, a.usuarios_premium,
            a.valor_centavos, 1, left(a.descricao || ' · mensalidade', 200), true, a.comprador, a.id)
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

-- Antes de cancelar no Mercado Pago: devolve o identificador de lá (nulo se o link nunca foi gerado: nesse caso só se cancela aqui)
create or replace function public.preparar_cancelamento_assinatura(p_assinatura uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a record;
begin
  select * into a from public.assinaturas where id = p_assinatura;
  if not found then return jsonb_build_object('resultado', 'assinatura_desconhecida'); end if;
  if a.status = 'cancelada' then return jsonb_build_object('resultado', 'ja_cancelada'); end if;
  return jsonb_build_object('resultado', 'pronto', 'mp_assinatura_id', a.mp_assinatura_id);
end $$;
revoke execute on function public.preparar_cancelamento_assinatura(uuid) from public, anon, authenticated;
grant execute on function public.preparar_cancelamento_assinatura(uuid) to service_role;

-- Procura a assinatura pelo identificador do Mercado Pago (o aviso de cobrança traz o dele; o nosso vem como external_reference)
create or replace function public.assinatura_do_mp(p_mp_id text)
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.assinaturas where mp_assinatura_id = p_mp_id;
$$;
revoke execute on function public.assinatura_do_mp(text) from public, anon, authenticated;
grant execute on function public.assinatura_do_mp(text) to service_role;
