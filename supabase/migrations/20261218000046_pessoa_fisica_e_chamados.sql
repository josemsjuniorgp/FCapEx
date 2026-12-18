-- Fase B do plano comercial: (1) contratante pessoa física (Excel só depois dos 7 dias de garantia) e (2) chamados de suporte.
-- Depende da migração 45.
--
--   * empresas.pessoa_fisica: marcada só por quem opera a plataforma (definir_pessoa_fisica). Enquanto não passam 7 dias do início do plano
--     (ou da criação, se o início não foi informado), situacao_plano devolve excel_liberado_em no futuro e o app não deixa baixar em Excel.
--     O Excel é gerado no navegador, então o bloqueio é da interface (como no congelamento). Quem opera a plataforma nunca é barrado.
--   * chamados: o cliente abre um chamado dentro do sistema; a função de servidor "chamado" grava e avisa por e-mail. Quem opera lista,
--     lê e marca como resolvido pelo painel. Empresa congelada ou com plano encerrado também pode abrir chamado (por isso a tabela não
--     tem o gatilho de plano encerrado e só a chave de serviço grava).

-- ---------------------------------------------------------------
-- Pessoa física
-- ---------------------------------------------------------------
alter table public.empresas add column pessoa_fisica boolean not null default false;

create or replace function public.definir_pessoa_fisica(emp uuid, p_pf boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  update public.empresas set pessoa_fisica = coalesce(p_pf, false) where id = emp;
  if not found then raise exception 'Empresa não encontrada'; end if;
end $$;
revoke execute on function public.definir_pessoa_fisica(uuid, boolean) from public, anon;
grant execute on function public.definir_pessoa_fisica(uuid, boolean) to authenticated;

-- Situação do plano: agora diz se o contratante é pessoa física e quando o Excel é liberado (nulo = já liberado)
create or replace function public.situacao_plano(emp uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare l record; e record;
begin
  if not public.eh_membro(emp) then raise exception 'Sem permissão'; end if;
  select * into l from public.limites_da_empresa(emp);
  select plano_fim, ciclo, plano_inicio, criado_em, pessoa_fisica, usuarios_admin, usuarios_padrao, usuarios_premium into e from public.empresas where id = emp;
  return jsonb_build_object(
    'plano', l.plano, 'nome', l.nome,
    'max_projetos', l.max_projetos, 'max_linhas_mapa', l.max_linhas_mapa,
    'max_usuarios', l.max_usuarios, 'um_por_papel', l.um_por_papel,
    'projetos', (select count(*) from public.projetos where empresa_id = emp),
    'usuarios', (select count(*) from public.membros where empresa_id = emp),
    'maior_mapa', coalesce((select max(c) from (
        select count(*) as c from public.itens i join public.revisoes r on r.id = i.revisao_id
         where i.empresa_id = emp and r.emitida_em is null group by i.revisao_id) q), 0),
    'plano_fim', e.plano_fim,
    'somente_leitura', public.empresa_somente_leitura(emp),
    'exclusao_prevista', case when l.plano = 'individual' and e.plano_fim is not null then e.plano_fim + interval '3 months' end,
    'ciclo', e.ciclo,
    'plano_inicio', e.plano_inicio,
    'congelada', public.empresa_congelada(emp),
    'pessoa_fisica', e.pessoa_fisica,
    'excel_liberado_em', case when e.pessoa_fisica and not public.eh_operador() then coalesce(e.plano_inicio, e.criado_em) + interval '7 days' end,
    'vagas', case when l.plano = 'empresa' and e.usuarios_padrao is not null then jsonb_build_object(
        'admin',   jsonb_build_object('usado', (select count(*) from public.membros where empresa_id = emp and papel = 'admin'), 'total', e.usuarios_admin),
        'padrao',  jsonb_build_object('usado', (select count(*) from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'padrao'), 'total', e.usuarios_padrao),
        'premium', jsonb_build_object('usado', (select count(*) from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'premium'), 'total', e.usuarios_premium)) end);
end $$;
revoke execute on function public.situacao_plano(uuid) from public, anon;
grant execute on function public.situacao_plano(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Chamados
-- ---------------------------------------------------------------
create table public.chamados (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity,
  criado_em timestamptz not null default now(),
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  usuario_id uuid references auth.users (id) on delete set null,
  email text not null check (char_length(email) between 5 and 200),
  assunto text not null check (char_length(assunto) between 3 and 120),
  mensagem text not null check (char_length(mensagem) between 3 and 4000),
  status text not null default 'aberto' check (status in ('aberto', 'resolvido')),
  resolvido_em timestamptz,
  resolvido_por uuid references auth.users (id) on delete set null,
  email_enviado boolean not null default false,
  email_erro text
);
create unique index chamados_numero_idx on public.chamados (numero);
create index chamados_empresa_idx on public.chamados (empresa_id, criado_em desc);
create index chamados_usuario_idx on public.chamados (usuario_id);
create index chamados_resolvido_por_idx on public.chamados (resolvido_por);
create index chamados_status_idx on public.chamados (status, criado_em desc);

alter table public.chamados enable row level security;
-- cada pessoa lê os seus; o administrador da empresa lê os da empresa (quem opera a plataforma também, via tem_papel)
create policy chamados_ler on public.chamados for select to authenticated
  using (usuario_id = (select auth.uid()) or public.tem_papel(empresa_id, array['admin']::public.papel[]));
revoke all on public.chamados from anon, authenticated;
grant select on public.chamados to authenticated;
grant select, insert, update on public.chamados to service_role;

-- Painel (só quem opera): lista de chamados com a empresa de cada um
create or replace function public.listar_chamados(p_status text default 'aberto', limite integer default 50, deslocamento integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  st text := coalesce(nullif(trim(p_status), ''), 'aberto');
  lim integer := least(greatest(coalesce(limite, 50), 1), 200);
  des integer := greatest(coalesce(deslocamento, 0), 0);
  achou jsonb;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  if st not in ('aberto', 'resolvido', 'todos') then raise exception 'Situação inválida'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.criado_em desc), '[]'::jsonb) into achou from (
    select c.id, c.numero, c.criado_em, c.empresa_id, e.nome as empresa_nome, e.plano, c.email, c.assunto, c.mensagem,
           c.status, c.resolvido_em, c.email_enviado
      from public.chamados c join public.empresas e on e.id = c.empresa_id
     where st = 'todos' or c.status = st
     order by c.criado_em desc
     limit lim offset des) x;
  return jsonb_build_object(
    'abertos', (select count(*) from public.chamados where status = 'aberto'),
    'resolvidos', (select count(*) from public.chamados where status = 'resolvido'),
    'itens', achou);
end $$;
revoke execute on function public.listar_chamados(text, integer, integer) from public, anon;
grant execute on function public.listar_chamados(text, integer, integer) to authenticated;

create or replace function public.resolver_chamado(p_id uuid, p_resolvido boolean default true)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  update public.chamados
     set status = case when coalesce(p_resolvido, true) then 'resolvido' else 'aberto' end,
         resolvido_em = case when coalesce(p_resolvido, true) then now() end,
         resolvido_por = case when coalesce(p_resolvido, true) then auth.uid() end
   where id = p_id;
  if not found then raise exception 'Chamado não encontrado'; end if;
end $$;
revoke execute on function public.resolver_chamado(uuid, boolean) from public, anon;
grant execute on function public.resolver_chamado(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------
-- Painel de empresas: cada empresa mostra também se o contratante é pessoa física
-- ---------------------------------------------------------------
create or replace function public.painel_empresas(busca text default '', filtro_plano text default '', situacao text default 'ativas', limite integer default 60, deslocamento integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  b   text := lower(trim(coalesce(busca, '')));
  fp  text := trim(coalesce(filtro_plano, ''));
  excl boolean := coalesce(situacao, 'ativas') = 'excluidas';
  lim integer := least(greatest(coalesce(limite, 60), 1), 200);
  des integer := greatest(coalesce(deslocamento, 0), 0);
  achou jsonb; qtd integer;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;

  select count(*) into qtd from public.empresas e
   where (e.excluida_em is not null) = excl
     and (fp = '' or e.plano = fp)
     and (b = '' or position(b in lower(e.nome)) > 0
          or exists (select 1 from public.membros m join auth.users u on u.id = m.usuario_id
                      where m.empresa_id = e.id and position(b in lower(u.email::text)) > 0));

  select coalesce(jsonb_agg(to_jsonb(x) order by x.ordem desc, x.id), '[]'::jsonb) into achou from (
    select e.id, e.nome, e.plano, l.nome as plano_nome, e.plano_fim, e.criado_em, e.excluida_em,
           coalesce(e.excluida_em, e.criado_em) as ordem,
           e.ciclo, e.plano_inicio, e.congelada_em, e.pessoa_fisica,
           (select c.motivo from public.empresas_congelamento c where c.empresa_id = e.id) as congelada_motivo,
           e.usuarios_admin, e.usuarios_padrao, e.usuarios_premium,
           (select count(*) from public.membros m where m.empresa_id = e.id and m.papel = 'admin') as admin_usado,
           (select count(*) from public.membros m where m.empresa_id = e.id and m.papel <> 'admin' and m.licenca = 'padrao') as padrao_usado,
           (select count(*) from public.membros m where m.empresa_id = e.id and m.papel <> 'admin' and m.licenca = 'premium') as premium_usado,
           (select count(*) from public.projetos p where p.empresa_id = e.id) as projetos,
           (select count(*) from public.clientes c where c.empresa_id = e.id) as clientes,
           (select count(*) from public.membros m where m.empresa_id = e.id) as membros,
           (select u.email::text from auth.users u
             where u.id = coalesce(e.criada_por, (select m.usuario_id from public.membros m where m.empresa_id = e.id and m.papel = 'admin' order by m.criado_em limit 1))) as responsavel,
           (select max(u.last_sign_in_at) from public.membros m join auth.users u on u.id = m.usuario_id where m.empresa_id = e.id) as ultimo_acesso,
           (select count(*) from public.chamados c where c.empresa_id = e.id and c.status = 'aberto') as chamados_abertos
      from public.empresas e
      join public.limites_plano l on l.plano = e.plano
     where (e.excluida_em is not null) = excl
       and (fp = '' or e.plano = fp)
       and (b = '' or position(b in lower(e.nome)) > 0
            or exists (select 1 from public.membros m join auth.users u on u.id = m.usuario_id
                        where m.empresa_id = e.id and position(b in lower(u.email::text)) > 0))
     order by coalesce(e.excluida_em, e.criado_em) desc, e.id
     limit lim offset des) x;

  return jsonb_build_object(
    'total_empresas', (select count(*) from public.empresas where excluida_em is null),
    'total_excluidas', (select count(*) from public.empresas where excluida_em is not null),
    'chamados_abertos', (select count(*) from public.chamados where status = 'aberto'),
    'contas', (select count(*) from auth.users),
    'por_plano', coalesce((select jsonb_object_agg(plano, c) from (select plano, count(*) as c from public.empresas where (excluida_em is not null) = excl group by plano) q), '{}'::jsonb),
    'total', qtd,
    'itens', achou);
end $$;
