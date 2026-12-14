-- Fim do plano (Fase 3 do plano comercial): somente leitura no servidor e avisos de 30, 7 e 1 dia.
--
-- empresas.plano_fim = quando o acesso passa a SOMENTE LEITURA (nulo = sem prazo). Quem preenche é o servidor ou o painel
-- (hoje, à mão; depois, a cobrança). O navegador não altera: a lista de colunas liberadas em empresas continua só nome e padrao_codigo.
--   Individual: ao fim dos 12 meses, 3 meses em somente leitura e depois exclusão (exclusao_prevista = plano_fim + 3 meses).
--   Empresa:    assinatura cancelada ou vencida: somente leitura a partir de plano_fim. Nada é apagado sem aviso.
-- Os dados NÃO são apagados por aqui: a exclusão é um passo manual, depois dos avisos.

alter table public.empresas add column plano_fim timestamptz;

-- A empresa está em somente leitura?
create or replace function public.empresa_somente_leitura(emp uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select plano_fim is not null and plano_fim <= now() from public.empresas where id = emp), false);
$$;
revoke execute on function public.empresa_somente_leitura(uuid) from public, anon;
grant execute on function public.empresa_somente_leitura(uuid) to authenticated;

-- Armazenamento da biblioteca: enviar e excluir arquivos também param. (Não se mexe em pode_editar: ela roda na LEITURA de várias
-- tabelas, e uma consulta a mais por linha lida deixaria o sistema mais lento. As tabelas são protegidas pelo gatilho abaixo.)
drop policy if exists biblioteca_enviar on storage.objects;
create policy biblioteca_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'biblioteca' and public.pode_editar(((storage.foldername(name))[1])::uuid)
              and not public.empresa_somente_leitura(((storage.foldername(name))[1])::uuid));
drop policy if exists biblioteca_excluir on storage.objects;
create policy biblioteca_excluir on storage.objects for delete to authenticated
  using (bucket_id = 'biblioteca' and public.pode_editar(((storage.foldername(name))[1])::uuid)
         and not public.empresa_somente_leitura(((storage.foldername(name))[1])::uuid));

-- Trava única: nenhuma gravação nos dados da empresa depois do fim do plano, qualquer que seja o caminho (tabela ou função).
-- Fica de fora a equipe (membros e acessos): o administrador segue organizando quem consulta. Pedidos vindos do painel ou do
-- servidor (sem usuário logado) passam: é assim que a empresa é reativada ou os dados são exportados/excluídos.
create or replace function public.bloqueia_plano_encerrado()
returns trigger language plpgsql security definer set search_path = public as $$
declare j jsonb; emp uuid;
begin
  if auth.uid() is not null then
    if tg_op = 'DELETE' then j := to_jsonb(old); else j := to_jsonb(new); end if;
    if tg_table_name = 'cpu_insumos' then
      select c.empresa_id into emp from public.cpus c where c.id = (j->>'cpu_id')::uuid;
    else
      emp := (j->>'empresa_id')::uuid;
    end if;
    if emp is not null and public.empresa_somente_leitura(emp) then
      raise exception 'PLANO_ENCERRADO: O plano desta empresa terminou e o acesso está somente leitura. Você pode consultar e baixar tudo em Excel. Para voltar a editar, renove o plano.';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
revoke execute on function public.bloqueia_plano_encerrado() from public, anon, authenticated;

do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
      join information_schema.tables x on x.table_schema = c.table_schema and x.table_name = c.table_name and x.table_type = 'BASE TABLE'
     where c.table_schema = 'public' and c.column_name = 'empresa_id'
       and c.table_name not in ('membros', 'membros_projetos', 'avisos_plano')
    union select 'cpu_insumos'
  loop
    execute format('drop trigger if exists plano_encerrado on public.%I', t);
    execute format('create trigger plano_encerrado before insert or update or delete on public.%I for each row execute function public.bloqueia_plano_encerrado()', t);
  end loop;
end $$;

-- Situação do plano, agora com o prazo: plano_fim, somente_leitura e (só no Individual) exclusao_prevista.
create or replace function public.situacao_plano(emp uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare l record; fim timestamptz;
begin
  if not public.eh_membro(emp) then raise exception 'Sem permissão'; end if;
  select * into l from public.limites_da_empresa(emp);
  select plano_fim into fim from public.empresas where id = emp;
  return jsonb_build_object(
    'plano', l.plano, 'nome', l.nome,
    'max_projetos', l.max_projetos, 'max_linhas_mapa', l.max_linhas_mapa,
    'max_usuarios', l.max_usuarios, 'um_por_papel', l.um_por_papel,
    'projetos', (select count(*) from public.projetos where empresa_id = emp),
    'usuarios', (select count(*) from public.membros where empresa_id = emp),
    'maior_mapa', coalesce((select max(c) from (
        select count(*) as c from public.itens i join public.revisoes r on r.id = i.revisao_id
         where i.empresa_id = emp and r.emitida_em is null group by i.revisao_id) q), 0),
    'plano_fim', fim,
    'somente_leitura', fim is not null and fim <= now(),
    'exclusao_prevista', case when l.plano = 'individual' and fim is not null then fim + interval '3 months' end);
end $$;
revoke execute on function public.situacao_plano(uuid) from public, anon;
grant execute on function public.situacao_plano(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Avisos por e-mail: 30, 7 e 1 dia antes do início do somente leitura e (Individual) antes da exclusão.
-- A função de servidor "avisos-plano" (uma vez por dia) pergunta quem precisa de aviso, envia e registra aqui.
-- ---------------------------------------------------------------
create table public.avisos_plano (
  empresa_id  uuid not null references public.empresas(id) on delete cascade,
  tipo        text not null check (tipo in ('leitura', 'exclusao')),
  dias        integer not null check (dias in (30, 7, 1)),
  referencia  date not null,                       -- a data do evento avisado: se o prazo mudar, os avisos recomeçam
  enviado_em  timestamptz not null default now(),
  primary key (empresa_id, tipo, dias, referencia)
);
alter table public.avisos_plano enable row level security;
revoke all on public.avisos_plano from anon, authenticated;
grant select, insert on public.avisos_plano to service_role;

-- Avisos que faltam enviar hoje. Para cada evento (começo do somente leitura; exclusão no Individual) vale o MENOR marco
-- (30, 7 ou 1) que ainda cobre os dias que faltam: se o prazo for definido com 5 dias de folga, sai só o aviso de 7 dias.
-- Só o servidor chama (service_role). Devolve os administradores da empresa como destinatários.
create or replace function public.avisos_plano_pendentes()
returns table (empresa_id uuid, empresa_nome text, plano text, tipo text, dias integer, dias_restantes integer, data_evento date, emails text[])
language sql stable security definer set search_path = public as $$
  with hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
  eventos as (
    select e.id, e.nome, e.plano, 'leitura'::text as tipo, (e.plano_fim at time zone 'America/Sao_Paulo')::date as data_evento
      from public.empresas e where e.plano_fim is not null and e.plano in ('individual', 'empresa')
    union all
    select e.id, e.nome, e.plano, 'exclusao', ((e.plano_fim + interval '3 months') at time zone 'America/Sao_Paulo')::date
      from public.empresas e where e.plano_fim is not null and e.plano = 'individual'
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
revoke execute on function public.avisos_plano_pendentes() from public, anon, authenticated;
grant execute on function public.avisos_plano_pendentes() to service_role;

-- Empresas que passaram do prazo de exclusão (Individual: plano_fim + 3 meses). Lista para a exclusão MANUAL, depois dos avisos.
create or replace function public.empresas_para_exclusao()
returns table (empresa_id uuid, empresa_nome text, plano_fim timestamptz, exclusao_prevista timestamptz, avisos_enviados integer)
language sql stable security definer set search_path = public as $$
  select e.id, e.nome, e.plano_fim, e.plano_fim + interval '3 months',
         (select count(*)::integer from public.avisos_plano a where a.empresa_id = e.id and a.tipo = 'exclusao')
    from public.empresas e
   where e.plano = 'individual' and e.plano_fim is not null and e.plano_fim + interval '3 months' <= now()
   order by 4;
$$;
revoke execute on function public.empresas_para_exclusao() from public, anon, authenticated;
grant execute on function public.empresas_para_exclusao() to service_role;
