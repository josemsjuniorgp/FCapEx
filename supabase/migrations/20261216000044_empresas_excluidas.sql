-- Empresas excluídas: excluir uma empresa com plano contratado NÃO apaga nada, só a move para a seção "Excluídas" do painel de quem opera
-- a plataforma, de onde ela pode ser restaurada. Só empresas do plano Grátis podem ser apagadas de vez.
-- Depende das migrações 42 e 43.
--
--   * empresas.excluida_em: preenchida = empresa excluída. A equipe da empresa PERDE O ACESSO (as funções de acesso deixam de reconhecê-la
--     como membro), mas nada é apagado: projetos, Mapas, revisões, arquivos e a lista de pessoas ficam como estavam. Quem opera a
--     plataforma continua enxergando e pode restaurar. A coluna não é editável pelo navegador (a permissão de UPDATE é só de nome e padrão).
--   * excluir_empresa(emp, definitivo): sem "definitivo", move para Excluídas (qualquer plano). Com "definitivo", apaga de verdade, e só
--     aceita o plano Grátis. A função antiga excluir_empresa_inteira, que apagava qualquer empresa, deixa de existir.
--   * restaurar_empresa(emp): tira da seção Excluídas; a equipe volta a ter o acesso de antes.
--   * painel_empresas passa a ter o filtro "situacao" (ativas ou excluidas) e a contar as excluídas.
--   * Empresa excluída não recebe e-mails de aviso (fim do plano e inatividade) e fica fora da exclusão automática por vencimento.

alter table public.empresas add column excluida_em timestamptz;
create index empresas_excluida_em_idx on public.empresas (excluida_em) where excluida_em is not null;

-- ---------------------------------------------------------------
-- Funções de acesso: a equipe de uma empresa excluída não é mais membro (quem opera a plataforma continua)
-- ---------------------------------------------------------------
create or replace function public.eh_membro(emp uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros m join public.empresas e on e.id = m.empresa_id
                  where m.empresa_id = emp and m.usuario_id = auth.uid() and e.excluida_em is null)
      or public.eh_operador();
$$;

create or replace function public.tem_papel(emp uuid, papeis public.papel[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros m join public.empresas e on e.id = m.empresa_id
                  where m.empresa_id = emp and m.usuario_id = auth.uid() and m.papel = any(papeis) and e.excluida_em is null)
      or public.eh_operador();
$$;

create or replace function public.eh_membro_total(emp uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros m join public.empresas e on e.id = m.empresa_id
                  where m.empresa_id = emp and m.usuario_id = auth.uid() and (m.papel = 'admin' or m.acesso_total) and e.excluida_em is null)
      or public.eh_operador();
$$;

create or replace function public.papel_no_projeto(proj uuid)
returns public.papel language sql stable security definer set search_path = public as $$
  select coalesce(
    (select case when m.papel = 'admin' then 'admin'::public.papel
                 when m.acesso_total then m.papel
                 else mp.papel end
       from public.projetos p
       join public.empresas e on e.id = p.empresa_id and e.excluida_em is null
       join public.membros m on m.empresa_id = p.empresa_id and m.usuario_id = auth.uid()
       left join public.membros_projetos mp on mp.projeto_id = p.id and mp.usuario_id = m.usuario_id
      where p.id = proj),
    (select 'admin'::public.papel from public.projetos p where p.id = proj and public.eh_operador()));
$$;

create or replace function public.pode_ver_projeto_da_empresa(proj uuid, emp uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros m
                   join public.empresas e on e.id = m.empresa_id and e.excluida_em is null
                   left join public.membros_projetos mp on mp.projeto_id = proj and mp.usuario_id = m.usuario_id
                  where m.empresa_id = emp and m.usuario_id = auth.uid()
                    and (m.papel = 'admin' or m.acesso_total or mp.usuario_id is not null))
      or public.eh_operador();
$$;

create or replace function public.pode_editar_algum_projeto(emp uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros m
                   join public.empresas e on e.id = m.empresa_id and e.excluida_em is null
                  where m.empresa_id = emp and m.usuario_id = auth.uid()
                    and (m.papel in ('admin', 'orcamentista')
                         or exists (select 1 from public.membros_projetos mp
                                     where mp.usuario_id = m.usuario_id and mp.empresa_id = emp and mp.papel = 'orcamentista')))
      or public.eh_operador();
$$;

-- ---------------------------------------------------------------
-- Painel: filtro Ativas/Excluídas
-- ---------------------------------------------------------------
drop function public.painel_empresas(text, text, integer, integer);
create function public.painel_empresas(busca text default '', filtro_plano text default '', situacao text default 'ativas', limite integer default 60, deslocamento integer default 0)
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
           (select count(*) from public.projetos p where p.empresa_id = e.id) as projetos,
           (select count(*) from public.clientes c where c.empresa_id = e.id) as clientes,
           (select count(*) from public.membros m where m.empresa_id = e.id) as membros,
           (select u.email::text from auth.users u
             where u.id = coalesce(e.criada_por, (select m.usuario_id from public.membros m where m.empresa_id = e.id and m.papel = 'admin' order by m.criado_em limit 1))) as responsavel,
           (select max(u.last_sign_in_at) from public.membros m join auth.users u on u.id = m.usuario_id where m.empresa_id = e.id) as ultimo_acesso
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
    'contas', (select count(*) from auth.users),
    'por_plano', coalesce((select jsonb_object_agg(plano, c) from (select plano, count(*) as c from public.empresas where (excluida_em is not null) = excl group by plano) q), '{}'::jsonb),
    'total', qtd,
    'itens', achou);
end $$;

-- ---------------------------------------------------------------
-- Excluir (para a seção Excluídas, ou de vez no plano Grátis) e restaurar
-- ---------------------------------------------------------------
drop function public.excluir_empresa_inteira(uuid);

create function public.excluir_empresa(emp uuid, definitivo boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare pl text;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  select plano into pl from public.empresas where id = emp;
  if not found then raise exception 'Empresa não encontrada'; end if;
  if definitivo then
    if pl <> 'gratis' then
      raise exception 'Empresa com plano contratado não é apagada de vez: ela vai para Excluídas e pode ser restaurada.';
    end if;
    delete from public.empresas where id = emp;
    return 'apagada';
  end if;
  update public.empresas set excluida_em = coalesce(excluida_em, now()) where id = emp;
  return 'excluida';
end $$;

create function public.restaurar_empresa(emp uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  if not exists (select 1 from public.empresas where id = emp) then raise exception 'Empresa não encontrada'; end if;
  update public.empresas set excluida_em = null where id = emp;
end $$;

revoke execute on function public.painel_empresas(text, text, text, integer, integer) from public, anon;
revoke execute on function public.excluir_empresa(uuid, boolean) from public, anon;
revoke execute on function public.restaurar_empresa(uuid) from public, anon;
grant execute on function public.painel_empresas(text, text, text, integer, integer) to authenticated;
grant execute on function public.excluir_empresa(uuid, boolean) to authenticated;
grant execute on function public.restaurar_empresa(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Rotinas automáticas: empresa excluída não recebe aviso e não entra na exclusão automática por vencimento
-- (iguais às versões anteriores; só ganham "e.excluida_em is null")
-- ---------------------------------------------------------------
create or replace function public.avisos_plano_pendentes()
returns table (empresa_id uuid, empresa_nome text, plano text, tipo text, dias integer, dias_restantes integer, data_evento date, emails text[])
language sql stable security definer set search_path = public as $$
  with hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
  eventos as (
    select e.id, e.nome, e.plano, 'leitura'::text as tipo, (e.plano_fim at time zone 'America/Sao_Paulo')::date as data_evento
      from public.empresas e where e.plano_fim is not null and e.plano in ('individual', 'empresa') and e.excluida_em is null
    union all
    select e.id, e.nome, e.plano, 'exclusao', ((e.plano_fim + interval '3 months') at time zone 'America/Sao_Paulo')::date
      from public.empresas e where e.plano_fim is not null and e.plano = 'individual' and e.excluida_em is null
  ),
  candidatos as (
    select ev.*, ev.data_evento - h.d as restam,
           (select min(m) from unnest(array[30, 7, 1]) m where m >= ev.data_evento - h.d) as marco
      from eventos ev, hoje h where ev.data_evento > h.d
  )
  select c.id, c.nome, c.plano, c.tipo, c.marco, c.restam, c.data_evento,
         coalesce((select array_agg(distinct u.email::text) from public.membros m join auth.users u on u.id = m.usuario_id
                    where m.empresa_id = c.id and m.papel = 'admin' and u.email is not null), '{}')
    from candidatos c
   where c.marco is not null
     and not exists (select 1 from public.avisos_plano a
                      where a.empresa_id = c.id and a.tipo = c.tipo and a.dias = c.marco and a.referencia = c.data_evento);
$$;

create or replace function public.avisos_inatividade_pendentes()
returns table (empresa_id uuid, empresa_nome text, plano text, tipo text, dias integer, dias_restantes integer, data_evento date, emails text[], referencia date, dias_sem_acesso integer)
language sql stable security definer set search_path = public as $$
  with hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
  cand as (
    select e.id, e.nome, e.plano, (public.ultimo_acesso_empresa(e.id) at time zone 'America/Sao_Paulo')::date as ult
      from public.empresas e where e.plano = 'gratis' and e.excluida_em is null
  )
  select c.id, c.nome, c.plano, 'inatividade'::text, 7, greatest(c.ult + 30, h.d + 7) - h.d, greatest(c.ult + 30, h.d + 7),
         coalesce((select array_agg(distinct u.email::text) from public.membros m join auth.users u on u.id = m.usuario_id
                    where m.empresa_id = c.id and m.papel = 'admin' and u.email is not null), '{}'),
         c.ult, h.d - c.ult
    from cand c, hoje h
   where h.d - c.ult >= 23
     and not exists (select 1 from public.avisos_plano a where a.empresa_id = c.id and a.tipo = 'inatividade' and a.referencia = c.ult);
$$;

create or replace function public.empresas_vencidas_para_exclusao()
returns table (empresa_id uuid, empresa_nome text, plano text, plano_fim timestamptz, data_exclusao date, avisos_enviados integer, motivo text)
language sql stable security definer set search_path = public as $$
  with hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
  cand as (
    select e.id, e.nome, e.plano_fim, ((e.plano_fim + interval '3 months') at time zone 'America/Sao_Paulo')::date as data_exclusao
      from public.empresas e
     where e.plano = 'individual' and e.plano_fim is not null and e.excluida_em is null
  ),
  individual as (
    select c.id as empresa_id, c.nome as empresa_nome, 'individual'::text as plano, c.plano_fim, c.data_exclusao,
           (select count(*)::integer from public.avisos_plano a where a.empresa_id = c.id and a.tipo = 'exclusao' and a.referencia = c.data_exclusao) as avisos_enviados,
           'plano_vencido'::text as motivo
      from cand c, hoje h
     where c.data_exclusao < h.d
       and exists (select 1 from public.avisos_plano a
                    where a.empresa_id = c.id and a.tipo = 'exclusao' and a.referencia = c.data_exclusao
                      and a.enviado_em < (c.data_exclusao::timestamp at time zone 'America/Sao_Paulo'))
  ),
  gratis as (
    select g.id as empresa_id, g.nome as empresa_nome, 'gratis'::text as plano, null::timestamptz as plano_fim,
           greatest(g.ult + 30, (a.enviado_em at time zone 'America/Sao_Paulo')::date + 7) as data_exclusao,
           1 as avisos_enviados, 'inatividade'::text as motivo
      from (select e.id, e.nome, (public.ultimo_acesso_empresa(e.id) at time zone 'America/Sao_Paulo')::date as ult
              from public.empresas e where e.plano = 'gratis' and e.excluida_em is null) g
      join public.avisos_plano a on a.empresa_id = g.id and a.tipo = 'inatividade' and a.referencia = g.ult
  )
  select u.* from (select * from individual union all select * from gratis) u, hoje h
   where u.data_exclusao < h.d
   order by u.data_exclusao, u.empresa_nome;
$$;
