-- Fase D5 (cobrança): nota fiscal de serviço (NFS-e) emitida pelo eNotas depois de cada pagamento aprovado.
-- Depende das migrações 47 (auditoria do operador) e 49 (pedidos e pagamentos).
--
--   * pedidos.comprador: os dados de quem recebe a nota (nome ou razão social, CPF/CNPJ, e-mail e endereço), digitados pelo operador ao
--     gerar a cobrança (ou depois, pelo botão "Dados para a nota"). Só o operador lê e grava; a cada gravação a auditoria registra
--     a ação "dados_nota" SEM os dados (só o pedido).
--   * notas_fiscais: uma nota por pedido (sem chave estrangeira, como pedidos: o registro fiscal sobrevive à empresa). Fechada a todos os
--     perfis do app: só as funções abaixo mexem nela.
--   * preparar_nota / registrar_nota / preparar_cancelamento_nota: chamadas só pelas funções de servidor (chave de serviço), antes e depois
--     de falar com o eNotas. Não emitem duas vezes (idExterno único, nota autorizada nunca volta atrás) e aceitam avisos fora de ordem.
--   * listar_pedidos passa a trazer o comprador e a nota de cada cobrança.

-- ---------------------------------------------------------------
-- Auditoria: três ações novas do operador
-- ---------------------------------------------------------------
alter table public.auditoria_operador drop constraint auditoria_operador_acao_check;
alter table public.auditoria_operador add constraint auditoria_operador_acao_check
  check (acao in ('criar_empresa', 'contrato', 'pessoa_fisica', 'congelar', 'descongelar', 'excluir_empresa',
                  'restaurar_empresa', 'apagar_empresa', 'resolver_chamado', 'reabrir_chamado', 'abrir_empresa',
                  'gerar_cobranca', 'cancelar_cobranca', 'devolver_cobranca',
                  'dados_nota', 'emitir_nota', 'cancelar_nota'));

-- ---------------------------------------------------------------
-- CPF / CNPJ (inclui o CNPJ alfanumérico, em vigor desde julho de 2026)
-- ---------------------------------------------------------------
-- Devolve o documento só com letras maiúsculas e números ('' se não for nada).
create or replace function public.documento_normalizado(p text)
returns text language sql immutable set search_path = public as $$
  select upper(regexp_replace(coalesce(p, ''), '[^0-9A-Za-z]', '', 'g'));
$$;

create or replace function public.documento_valido(p text)
returns boolean language plpgsql immutable set search_path = public as $$
declare d text := public.documento_normalizado(p); soma integer; i integer; r integer; dv1 integer; dv2 integer;
        pesos12 integer[] := array[5,4,3,2,9,8,7,6,5,4,3,2];
        pesos13 integer[] := array[6,5,4,3,2,9,8,7,6,5,4,3,2];
begin
  if length(d) = 11 then
    if d !~ '^[0-9]{11}$' or d ~ '^(.)\1{10}$' then return false; end if;
    soma := 0; for i in 1..9 loop soma := soma + substr(d, i, 1)::integer * (11 - i); end loop;
    dv1 := (soma * 10) % 11; if dv1 = 10 then dv1 := 0; end if;
    soma := 0; for i in 1..10 loop soma := soma + substr(d, i, 1)::integer * (12 - i); end loop;
    dv2 := (soma * 10) % 11; if dv2 = 10 then dv2 := 0; end if;
    return dv1 = substr(d, 10, 1)::integer and dv2 = substr(d, 11, 1)::integer;
  elsif length(d) = 14 then
    -- 12 primeiras posições: letras ou números; 2 últimas: dígitos verificadores. Cada caractere vale (código ASCII - 48).
    if d !~ '^[0-9A-Z]{12}[0-9]{2}$' or d ~ '^(.)\1{13}$' then return false; end if;
    soma := 0; for i in 1..12 loop soma := soma + (ascii(substr(d, i, 1)) - 48) * pesos12[i]; end loop;
    r := soma % 11; dv1 := case when r < 2 then 0 else 11 - r end;
    soma := 0; for i in 1..12 loop soma := soma + (ascii(substr(d, i, 1)) - 48) * pesos13[i]; end loop;
    soma := soma + dv1 * pesos13[13];
    r := soma % 11; dv2 := case when r < 2 then 0 else 11 - r end;
    return dv1 = substr(d, 13, 1)::integer and dv2 = substr(d, 14, 1)::integer;
  end if;
  return false;
end $$;

-- ---------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------
alter table public.pedidos add column if not exists comprador jsonb;

create table if not exists public.notas_fiscais (
  pedido_id          uuid primary key,                       -- sem chave estrangeira: o registro fiscal sobrevive à empresa
  empresa_id         uuid not null,
  criado_em          timestamptz not null default now(),
  atualizado_em      timestamptz not null default now(),
  status             text not null check (status in ('pendente', 'emitindo', 'autorizada', 'negada', 'erro', 'cancelando', 'cancelada', 'cancelamento_negado')),
  ambiente           text not null check (ambiente in ('homologacao', 'producao')),
  id_externo         text not null unique,                   -- identificador nosso no eNotas (impede nota duplicada)
  nfe_id             text,
  numero             text,
  codigo_verificacao text,
  link_pdf           text,
  link_xml           text,
  motivo             text,                                   -- por que foi negada ou deu erro
  tentativas         integer not null default 0
);
alter table public.notas_fiscais enable row level security;
revoke all on public.notas_fiscais from anon, authenticated;

-- ---------------------------------------------------------------
-- Dados de quem recebe a nota (só o operador)
-- ---------------------------------------------------------------
create or replace function public.definir_comprador_pedido(p_pedido uuid, p_comprador jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare p record; n record; c jsonb := coalesce(p_comprador, '{}'::jsonb); e jsonb := coalesce(p_comprador -> 'endereco', '{}'::jsonb);
        nome text; doc text; email text; cep text; logradouro text; numero text; compl text; bairro text; cidade text; uf text; novo jsonb;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  select * into p from public.pedidos where id = p_pedido for update;
  if not found then raise exception 'Cobrança não encontrada'; end if;
  if p.status = 'cancelado' then raise exception 'A cobrança está cancelada'; end if;
  select * into n from public.notas_fiscais where pedido_id = p.id;
  if found and n.status in ('emitindo', 'autorizada', 'cancelando', 'cancelamento_negado', 'cancelada') and n.ambiente = 'producao' then
    raise exception 'A nota fiscal já foi emitida: não dá para mudar os dados do comprador';
  end if;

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

  novo := jsonb_build_object('nome', nome, 'documento', doc, 'email', email,
            'endereco', jsonb_build_object('cep', cep, 'logradouro', logradouro, 'numero', numero, 'complemento', nullif(compl, ''),
                                           'bairro', bairro, 'cidade', cidade, 'uf', uf));
  update public.pedidos set comprador = novo, atualizado_em = now() where id = p.id;
  -- a auditoria guarda só que os dados foram informados, nunca o conteúdo
  perform public.registrar_auditoria('dados_nota', p.empresa_id, p.empresa_nome, jsonb_build_object('pedido', p.id));
end $$;
revoke execute on function public.definir_comprador_pedido(uuid, jsonb) from public, anon;
grant execute on function public.definir_comprador_pedido(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------
-- Emissão: chamadas só pelas funções de servidor (chave de serviço)
-- ---------------------------------------------------------------
-- Antes de falar com o eNotas: confere se o pedido pode ter nota, reserva a nota (status "pendente") e devolve o que é preciso para emitir.
create or replace function public.preparar_nota(p_pedido uuid, p_ambiente text, p_operador uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p record; n record; achou boolean; idext text; tent integer;
begin
  if p_ambiente not in ('homologacao', 'producao') then raise exception 'Ambiente inválido'; end if;
  select * into p from public.pedidos where id = p_pedido for update;
  if not found then return jsonb_build_object('resultado', 'pedido_desconhecido'); end if;
  if p.status <> 'pago' then return jsonb_build_object('resultado', 'pedido_nao_pago'); end if;
  if p.comprador is null then return jsonb_build_object('resultado', 'sem_comprador'); end if;

  select * into n from public.notas_fiscais where pedido_id = p.id for update;
  achou := found;
  -- nota viva em produção nunca é refeita; uma de teste (homologação) pode ser substituída pela de produção
  if achou and n.status in ('emitindo', 'autorizada', 'cancelando', 'cancelamento_negado', 'cancelada')
     and (n.ambiente = p_ambiente or n.ambiente = 'producao') then
    return jsonb_build_object('resultado', 'ja_emitida', 'status', n.status);
  end if;

  idext := 'fcapex-' || case when p_ambiente = 'homologacao' then 'hml-' else '' end || p.id::text;
  tent := case when achou and n.ambiente = p_ambiente then n.tentativas + 1 else 1 end;
  if achou then
    update public.notas_fiscais set status = 'pendente', ambiente = p_ambiente, id_externo = idext, nfe_id = null, numero = null,
           codigo_verificacao = null, link_pdf = null, link_xml = null, motivo = null, tentativas = tent, atualizado_em = now()
     where pedido_id = p.id;
  else
    insert into public.notas_fiscais (pedido_id, empresa_id, status, ambiente, id_externo, tentativas) values (p.id, p.empresa_id, 'pendente', p_ambiente, idext, 1);
  end if;

  if p_operador is not null then
    insert into public.auditoria_operador (operador_id, operador_email, acao, empresa_id, empresa_nome, detalhes)
    values (p_operador, (select email::text from auth.users where id = p_operador), 'emitir_nota', p.empresa_id, p.empresa_nome,
            jsonb_build_object('pedido', p.id, 'valor_centavos', p.valor_centavos, 'ambiente', p_ambiente));
  end if;
  return jsonb_build_object('resultado', 'pronto', 'id_externo', idext, 'descricao', p.descricao, 'valor_centavos', p.valor_centavos,
                            'comprador', p.comprador, 'empresa_nome', p.empresa_nome);
end $$;
revoke execute on function public.preparar_nota(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.preparar_nota(uuid, text, uuid) to service_role;

-- Anota o que o eNotas respondeu (na hora da emissão, ou depois pelo webhook). Aceita avisos repetidos e fora de ordem:
-- só se muda de situação por um caminho que faz sentido (uma nota autorizada nunca volta a "emitindo", uma cancelada nunca muda).
create or replace function public.registrar_nota(p_pedido uuid, p_status text, p_nfe_id text default null, p_numero text default null,
                                                 p_codigo text default null, p_pdf text default null, p_xml text default null, p_motivo text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n record; origens text[];
begin
  if p_status not in ('pendente', 'emitindo', 'autorizada', 'negada', 'erro', 'cancelando', 'cancelada', 'cancelamento_negado') then raise exception 'Situação inválida'; end if;
  select * into n from public.notas_fiscais where pedido_id = p_pedido for update;
  if not found then return jsonb_build_object('resultado', 'nota_desconhecida'); end if;
  origens := case p_status
    when 'emitindo'            then array['pendente', 'erro', 'emitindo']
    when 'erro'                then array['pendente', 'erro']
    when 'negada'              then array['pendente', 'emitindo', 'erro', 'negada']
    when 'autorizada'          then array['pendente', 'emitindo', 'erro', 'negada', 'autorizada', 'cancelando', 'cancelamento_negado']
    when 'cancelando'          then array['autorizada', 'cancelamento_negado', 'cancelando']
    when 'cancelada'           then array['autorizada', 'cancelando', 'cancelamento_negado', 'cancelada']
    when 'cancelamento_negado' then array['autorizada', 'cancelando', 'cancelamento_negado']
    else array[]::text[] end;
  if not (n.status = any (origens)) then return jsonb_build_object('resultado', 'ignorado', 'status', n.status); end if;
  update public.notas_fiscais set status = p_status,
         nfe_id = coalesce(nullif(p_nfe_id, ''), nfe_id), numero = coalesce(nullif(p_numero, ''), numero),
         codigo_verificacao = coalesce(nullif(p_codigo, ''), codigo_verificacao),
         link_pdf = coalesce(nullif(p_pdf, ''), link_pdf), link_xml = coalesce(nullif(p_xml, ''), link_xml),
         motivo = left(nullif(p_motivo, ''), 500), atualizado_em = now()
   where pedido_id = p_pedido;
  return jsonb_build_object('resultado', 'registrada', 'status', p_status);
end $$;
revoke execute on function public.registrar_nota(uuid, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.registrar_nota(uuid, text, text, text, text, text, text, text) to service_role;

-- Antes de pedir o cancelamento ao eNotas: só se cancela nota autorizada.
create or replace function public.preparar_cancelamento_nota(p_pedido uuid, p_operador uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n record; p record;
begin
  select * into n from public.notas_fiscais where pedido_id = p_pedido for update;
  if not found then return jsonb_build_object('resultado', 'sem_nota'); end if;
  if n.status = 'cancelada' then return jsonb_build_object('resultado', 'ja_cancelada'); end if;
  if n.status = 'cancelando' then return jsonb_build_object('resultado', 'ja_cancelando'); end if;
  if n.status not in ('autorizada', 'cancelamento_negado') then return jsonb_build_object('resultado', 'nao_cancelavel', 'status', n.status); end if;
  select empresa_nome, valor_centavos into p from public.pedidos where id = p_pedido;
  update public.notas_fiscais set status = 'cancelando', motivo = null, atualizado_em = now() where pedido_id = p_pedido;
  insert into public.auditoria_operador (operador_id, operador_email, acao, empresa_id, empresa_nome, detalhes)
  values (p_operador, (select email::text from auth.users where id = p_operador), 'cancelar_nota', n.empresa_id, coalesce(p.empresa_nome, ''),
          jsonb_build_object('pedido', p_pedido, 'valor_centavos', p.valor_centavos, 'numero', n.numero));
  return jsonb_build_object('resultado', 'pronto', 'id_externo', n.id_externo, 'ambiente', n.ambiente);
end $$;
revoke execute on function public.preparar_cancelamento_nota(uuid, uuid) from public, anon, authenticated;
grant execute on function public.preparar_cancelamento_nota(uuid, uuid) to service_role;

-- ---------------------------------------------------------------
-- Lista de cobranças do operador: agora com o comprador e a nota de cada uma
-- ---------------------------------------------------------------
create or replace function public.listar_pedidos(p_empresa uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.criado_em desc) from (
      select p.id, p.criado_em, p.expira_em, p.plano, p.ciclo, p.meses, p.usuarios_admin, p.usuarios_padrao, p.usuarios_premium,
             p.valor_centavos, p.parcelas_max, p.renovacao, p.descricao, p.status, p.link_pagamento, p.pago_em, p.aplicado_em, p.pendencia,
             (p.status = 'aberto' and p.expira_em < now()) as expirado,
             p.comprador,
             (select jsonb_build_object('status', f.status, 'ambiente', f.ambiente, 'numero', f.numero, 'link_pdf', f.link_pdf, 'link_xml', f.link_xml,
                                        'motivo', f.motivo, 'tentativas', f.tentativas, 'atualizado_em', f.atualizado_em)
                from public.notas_fiscais f where f.pedido_id = p.id) as nota,
             coalesce((select jsonb_agg(jsonb_build_object('mp_pagamento_id', g.mp_pagamento_id, 'status', g.status, 'valor_centavos', g.valor_centavos,
                                                            'metodo', g.metodo, 'parcelas', g.parcelas, 'atualizado_em', g.atualizado_em) order by g.criado_em)
                         from public.pagamentos g where g.pedido_id = p.id), '[]'::jsonb) as pagamentos
        from public.pedidos p where p.empresa_id = p_empresa order by p.criado_em desc limit 100) x), '[]'::jsonb);
end $$;
revoke execute on function public.listar_pedidos(uuid) from public, anon;
grant execute on function public.listar_pedidos(uuid) to authenticated;
