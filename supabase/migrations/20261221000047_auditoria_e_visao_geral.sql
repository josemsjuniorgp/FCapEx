-- Fase C: registro de auditoria de quem opera a plataforma e visão geral (indicadores) do painel.
-- Depende das migrações 42 (eh_operador), 43/44/45/46 (painel, excluídas, contrato, congelar, chamados).
--
--   * auditoria_operador: cada ação de quem opera a plataforma sobre as empresas dos clientes (criar empresa, mudar contrato,
--     congelar, descongelar, pessoa física, excluir, restaurar, apagar, resolver chamado) e cada abertura de uma empresa de cliente.
--     Quem registra são gatilhos: não dá para esquecer de registrar nem para uma função nova escapar. Só vale quando quem agiu é o operador
--     (rotinas do servidor e clientes não entram aqui). Sem chave estrangeira: o registro sobrevive à exclusão da empresa e da conta.
--     Fechada a clientes: nenhum privilégio para usuários logados; só o operador lê, pela função listar_auditoria. Ninguém altera nem apaga.
--   * painel_visao_geral(): indicadores da plataforma (só o operador).

create table public.auditoria_operador (
  id            bigint generated always as identity primary key,
  criado_em     timestamptz not null default now(),
  operador_id   uuid,
  operador_email text,
  acao          text not null check (acao in ('criar_empresa', 'contrato', 'pessoa_fisica', 'congelar', 'descongelar', 'excluir_empresa',
                                              'restaurar_empresa', 'apagar_empresa', 'resolver_chamado', 'reabrir_chamado', 'abrir_empresa')),
  empresa_id    uuid,
  empresa_nome  text,
  detalhes      jsonb not null default '{}'::jsonb
);
create index auditoria_operador_criado_em on public.auditoria_operador (criado_em desc);
create index auditoria_operador_empresa on public.auditoria_operador (empresa_id, criado_em desc);
alter table public.auditoria_operador enable row level security;
revoke all on public.auditoria_operador from anon, authenticated;
grant select, insert on public.auditoria_operador to service_role;

-- Uso interno dos gatilhos: grava uma linha em nome de quem está logado. Ninguém a chama de fora.
create or replace function public.registrar_auditoria(p_acao text, p_emp uuid, p_nome text, p_detalhes jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.auditoria_operador (operador_id, operador_email, acao, empresa_id, empresa_nome, detalhes)
  values (auth.uid(), (select email::text from auth.users where id = auth.uid()), p_acao, p_emp, p_nome, coalesce(p_detalhes, '{}'::jsonb));
end $$;
revoke execute on function public.registrar_auditoria(text, uuid, text, jsonb) from public, anon, authenticated;

-- Empresa: criação, contrato, pessoa física, descongelar, excluir/restaurar e apagar de vez
create or replace function public.auditoria_empresas()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  velho jsonb; novo jsonb; k text; mudou jsonb := '{}'::jsonb;
  colunas_contrato constant text[] := array['plano', 'ciclo', 'plano_inicio', 'plano_fim', 'usuarios_admin', 'usuarios_padrao', 'usuarios_premium'];
begin
  if not public.eh_operador() then return coalesce(new, old); end if;
  if tg_op = 'INSERT' then
    perform public.registrar_auditoria('criar_empresa', new.id, new.nome, jsonb_build_object('plano', new.plano));
    return new;
  elsif tg_op = 'DELETE' then
    perform public.registrar_auditoria('apagar_empresa', old.id, old.nome, jsonb_build_object('plano', old.plano));
    return old;
  end if;
  velho := to_jsonb(old); novo := to_jsonb(new);
  -- contrato: só as colunas que mudaram, com o valor de antes e o de depois. Na criação da empresa contratada o contrato nasce junto: não repete.
  foreach k in array colunas_contrato loop
    if velho -> k is distinct from novo -> k then mudou := mudou || jsonb_build_object(k, jsonb_build_object('de', velho -> k, 'para', novo -> k)); end if;
  end loop;
  if mudou <> '{}'::jsonb and not exists (select 1 from public.auditoria_operador where empresa_id = new.id and acao = 'criar_empresa' and criado_em = now()) then
    perform public.registrar_auditoria('contrato', new.id, new.nome, mudou);
  end if;
  if velho -> 'pessoa_fisica' is distinct from novo -> 'pessoa_fisica' then
    perform public.registrar_auditoria('pessoa_fisica', new.id, new.nome, jsonb_build_object('pessoa_fisica', new.pessoa_fisica));
  end if;
  if old.congelada_em is not null and new.congelada_em is null then
    perform public.registrar_auditoria('descongelar', new.id, new.nome);
  end if;
  if old.excluida_em is null and new.excluida_em is not null then
    perform public.registrar_auditoria('excluir_empresa', new.id, new.nome, jsonb_build_object('plano', new.plano));
  elsif old.excluida_em is not null and new.excluida_em is null then
    perform public.registrar_auditoria('restaurar_empresa', new.id, new.nome);
  end if;
  return new;
end $$;
revoke execute on function public.auditoria_empresas() from public, anon, authenticated;
create trigger auditoria_empresas after insert or delete or update on public.empresas
  for each row execute function public.auditoria_empresas();

-- Congelar guarda o motivo numa tabela à parte: é ela que dispara o registro (com o motivo)
create or replace function public.auditoria_congelamento()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.eh_operador() then
    perform public.registrar_auditoria('congelar', new.empresa_id, (select nome from public.empresas where id = new.empresa_id), jsonb_build_object('motivo', new.motivo));
  end if;
  return new;
end $$;
revoke execute on function public.auditoria_congelamento() from public, anon, authenticated;
create trigger auditoria_congelamento after insert or update on public.empresas_congelamento
  for each row execute function public.auditoria_congelamento();

-- Chamado resolvido ou reaberto por quem opera
create or replace function public.auditoria_chamados()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status is distinct from new.status and public.eh_operador() then
    perform public.registrar_auditoria(case when new.status = 'resolvido' then 'resolver_chamado' else 'reabrir_chamado' end,
      new.empresa_id, (select nome from public.empresas where id = new.empresa_id), jsonb_build_object('numero', new.numero, 'assunto', new.assunto));
  end if;
  return new;
end $$;
revoke execute on function public.auditoria_chamados() from public, anon, authenticated;
create trigger auditoria_chamados after update on public.chamados
  for each row execute function public.auditoria_chamados();

-- Abrir uma empresa de cliente (acesso aos dados do cliente): o painel chama esta função ao abrir. Repetições em 10 minutos contam uma vez.
create or replace function public.registrar_acesso_operador(emp uuid)
returns void language plpgsql security definer set search_path = public as $$
declare nome_emp text;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  select nome into nome_emp from public.empresas where id = emp;
  if not found then raise exception 'Empresa não encontrada'; end if;
  if exists (select 1 from public.auditoria_operador where operador_id = auth.uid() and empresa_id = emp and acao = 'abrir_empresa'
                and criado_em > now() - interval '10 minutes') then return; end if;
  perform public.registrar_auditoria('abrir_empresa', emp, nome_emp);
end $$;
revoke execute on function public.registrar_acesso_operador(uuid) from public, anon;
grant execute on function public.registrar_acesso_operador(uuid) to authenticated;

-- Lista o registro (só o operador). Filtros: empresa e tipo de ação. Mais recente primeiro.
create or replace function public.listar_auditoria(p_empresa uuid default null, p_acao text default '', limite integer default 50, deslocamento integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  ac text := coalesce(trim(p_acao), '');
  lim integer := least(greatest(coalesce(limite, 50), 1), 200);
  des integer := greatest(coalesce(deslocamento, 0), 0);
  qtd integer; achou jsonb;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  select count(*) into qtd from public.auditoria_operador a where (p_empresa is null or a.empresa_id = p_empresa) and (ac = '' or a.acao = ac);
  select coalesce(jsonb_agg(to_jsonb(x) order by x.criado_em desc, x.id desc), '[]'::jsonb) into achou from (
    select a.id, a.criado_em, a.operador_email, a.acao, a.empresa_id, a.empresa_nome, a.detalhes,
           exists (select 1 from public.empresas e where e.id = a.empresa_id) as empresa_existe
      from public.auditoria_operador a
     where (p_empresa is null or a.empresa_id = p_empresa) and (ac = '' or a.acao = ac)
     order by a.criado_em desc, a.id desc limit lim offset des) x;
  return jsonb_build_object('total', qtd, 'itens', achou);
end $$;
revoke execute on function public.listar_auditoria(uuid, text, integer, integer) from public, anon;
grant execute on function public.listar_auditoria(uuid, text, integer, integer) to authenticated;

-- Visão geral da plataforma (só o operador)
create or replace function public.painel_visao_geral()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  select jsonb_build_object(
    'contas', jsonb_build_object(
      'total', (select count(*) from auth.users),
      'novas_30d', (select count(*) from auth.users where created_at > now() - interval '30 days')),
    'empresas', jsonb_build_object(
      'ativas', (select count(*) from public.empresas where excluida_em is null),
      'excluidas', (select count(*) from public.empresas where excluida_em is not null),
      'congeladas', (select count(*) from public.empresas where excluida_em is null and congelada_em is not null),
      'pessoa_fisica', (select count(*) from public.empresas where excluida_em is null and pessoa_fisica),
      'novas_30d', (select count(*) from public.empresas where criado_em > now() - interval '30 days'),
      'por_plano', coalesce((select jsonb_object_agg(plano, c) from (select plano, count(*) as c from public.empresas where excluida_em is null group by plano) q), '{}'::jsonb)),
    'vagas', (select jsonb_build_object(
        'empresas', count(*),
        'contratadas', coalesce(sum(coalesce(e.usuarios_admin, 0) + coalesce(e.usuarios_padrao, 0) + coalesce(e.usuarios_premium, 0)), 0),
        'em_uso', coalesce(sum((select count(*) from public.membros m where m.empresa_id = e.id)), 0))
       from public.empresas e where e.excluida_em is null and e.plano = 'empresa' and e.usuarios_padrao is not null),
    'chamados_abertos', (select count(*) from public.chamados where status = 'aberto'),
    'a_vencer', jsonb_build_object(
      'total', (select count(*) from public.empresas where excluida_em is null and plano_fim > now() and plano_fim <= now() + interval '30 days'),
      'itens', coalesce((select jsonb_agg(to_jsonb(x) order by x.plano_fim) from (
        select id, nome, plano, ciclo, plano_fim from public.empresas
         where excluida_em is null and plano_fim > now() and plano_fim <= now() + interval '30 days' order by plano_fim limit 10) x), '[]'::jsonb)),
    'encerradas', jsonb_build_object(
      'total', (select count(*) from public.empresas where excluida_em is null and plano_fim <= now()),
      'itens', coalesce((select jsonb_agg(to_jsonb(x) order by x.plano_fim desc) from (
        select id, nome, plano, plano_fim,
               case when plano = 'individual' then plano_fim + interval '3 months' end as exclusao_prevista
          from public.empresas where excluida_em is null and plano_fim <= now() order by plano_fim desc limit 10) x), '[]'::jsonb)),
    'por_mes', (select coalesce(jsonb_agg(jsonb_build_object('mes', to_char(m.mes, 'YYYY-MM'),
        'empresas', (select count(*) from public.empresas e where date_trunc('month', e.criado_em) = m.mes),
        'contas', (select count(*) from auth.users u where date_trunc('month', u.created_at) = m.mes)) order by m.mes), '[]'::jsonb)
       from (select generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') as mes) m)
  ) into r;
  return r;
end $$;
revoke execute on function public.painel_visao_geral() from public, anon;
grant execute on function public.painel_visao_geral() to authenticated;
