-- Empresas vencidas: a empresa cujo plano terminou (plano_fim passou) vai para a aba "Vencidas" do painel de quem opera a plataforma, e
-- NADA é apagado sozinho. Quem decide é o operador, empresa por empresa: renovar o contrato (a empresa volta para Ativas), mover para
-- Excluídas (reversível, migração 44) ou apagar de vez (só com o nome digitado; não tem volta).
-- Depende das migrações 35, 38, 44 e 47.
--
--   * situacao_empresa(e): 'excluidas', 'vencidas' ou 'ativas'. É calculada (nada novo é gravado): renovar o contrato tira a empresa
--     de Vencidas na hora, sem passo extra.
--   * empresas_vencidas_aguardando(): a lista de vencidas (só o servidor), usada pelo resumo diário por e-mail e pelo painel.
--   * painel_empresas ganha a aba "vencidas" (e "ativas" deixa de mostrar as vencidas); painel_visao_geral acompanha.
--   * apagar_empresa_vencida(emp, confirmacao): apaga de vez UMA empresa vencida, só para o operador e só com o nome exato digitado.
--     Fica registrada em exclusoes_plano (sem dados pessoais) e, pelo gatilho da auditoria, no registro de auditoria.
--   * A EXCLUSÃO AUTOMÁTICA DEIXA DE EXISTIR: empresas_vencidas_para_exclusao() e excluir_empresa_vencida() são apagadas. A rotina
--     diária (função de servidor excluir-vencidos) só avisa o responsável de que há empresas aguardando decisão.
--   * Arquivos da biblioteca: o operador passa a poder apagá-los mesmo com o plano encerrado (a trava do fim do plano impedia, e sem isto
--     "Apagar de vez" deixaria arquivos órfãos no armazenamento).

-- ---------------------------------------------------------------
-- Situação da empresa (calculada)
-- ---------------------------------------------------------------
create function public.situacao_empresa(e public.empresas)
returns text language sql stable set search_path = public as $$
  select case when e.excluida_em is not null then 'excluidas'
              when e.plano_fim is not null and e.plano_fim <= now() then 'vencidas'
              else 'ativas' end;
$$;
revoke execute on function public.situacao_empresa(public.empresas) from public, anon, authenticated;
grant execute on function public.situacao_empresa(public.empresas) to service_role;

-- Empresas vencidas aguardando a decisão do operador: plano com data de fim já passada e que não foi movida para Excluídas.
-- Plano Individual: traz também a data em que o prazo de 3 meses em somente leitura (Termos, seção 5) termina.
create function public.empresas_vencidas_aguardando()
returns table (empresa_id uuid, empresa_nome text, plano text, plano_fim timestamptz, vencida_desde date, dias_vencida integer,
               exclusao_prevista date, avisos_enviados integer)
language sql stable security definer set search_path = public as $$
  select e.id, e.nome, e.plano, e.plano_fim,
         (e.plano_fim at time zone 'America/Sao_Paulo')::date,
         greatest(0, (now() at time zone 'America/Sao_Paulo')::date - (e.plano_fim at time zone 'America/Sao_Paulo')::date),
         case when e.plano = 'individual' then ((e.plano_fim + interval '3 months') at time zone 'America/Sao_Paulo')::date end,
         (select count(*)::integer from public.avisos_plano a where a.empresa_id = e.id)
    from public.empresas e
   where public.situacao_empresa(e) = 'vencidas'
   order by e.plano_fim, e.nome;
$$;
revoke execute on function public.empresas_vencidas_aguardando() from public, anon, authenticated;
grant execute on function public.empresas_vencidas_aguardando() to service_role;

-- ---------------------------------------------------------------
-- Painel: abas Ativas / Vencidas / Excluídas (parte da versão da migração 46, com as colunas de contrato, congelamento, pessoa física e chamados)
-- ---------------------------------------------------------------
create or replace function public.painel_empresas(busca text default '', filtro_plano text default '', situacao text default 'ativas', limite integer default 60, deslocamento integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  b    text := lower(trim(coalesce(busca, '')));
  fp   text := trim(coalesce(filtro_plano, ''));
  alvo text := case coalesce(situacao, 'ativas') when 'excluidas' then 'excluidas' when 'vencidas' then 'vencidas' else 'ativas' end;
  lim  integer := least(greatest(coalesce(limite, 60), 1), 200);
  des  integer := greatest(coalesce(deslocamento, 0), 0);
  achou jsonb; qtd integer;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;

  select count(*) into qtd from public.empresas e
   where public.situacao_empresa(e) = alvo
     and (fp = '' or e.plano = fp)
     and (b = '' or position(b in lower(e.nome)) > 0
          or exists (select 1 from public.membros m join auth.users u on u.id = m.usuario_id
                      where m.empresa_id = e.id and position(b in lower(u.email::text)) > 0));

  -- Vencidas: a que venceu há mais tempo primeiro (é a que mais espera uma decisão). Ativas e Excluídas: a mais recente primeiro.
  select coalesce(jsonb_agg(to_jsonb(x) order by x.ordem desc, x.id), '[]'::jsonb) into achou from (
    select e.id, e.nome, e.plano, l.nome as plano_nome, e.plano_fim, e.criado_em, e.excluida_em,
           case when alvo = 'vencidas' then -extract(epoch from e.plano_fim)
                else extract(epoch from coalesce(e.excluida_em, e.criado_em)) end as ordem,
           v.vencida_desde, v.dias_vencida, v.exclusao_prevista, v.avisos_enviados,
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
      left join public.empresas_vencidas_aguardando() v on v.empresa_id = e.id
     where public.situacao_empresa(e) = alvo
       and (fp = '' or e.plano = fp)
       and (b = '' or position(b in lower(e.nome)) > 0
            or exists (select 1 from public.membros m join auth.users u on u.id = m.usuario_id
                        where m.empresa_id = e.id and position(b in lower(u.email::text)) > 0))
     order by ordem desc, e.id
     limit lim offset des) x;

  return jsonb_build_object(
    'total_empresas', (select count(*) from public.empresas e where public.situacao_empresa(e) = 'ativas'),
    'total_vencidas', (select count(*) from public.empresas e where public.situacao_empresa(e) = 'vencidas'),
    'total_excluidas', (select count(*) from public.empresas e where public.situacao_empresa(e) = 'excluidas'),
    'chamados_abertos', (select count(*) from public.chamados where status = 'aberto'),
    'contas', (select count(*) from auth.users),
    'por_plano', coalesce((select jsonb_object_agg(plano, c) from (select e.plano, count(*) as c from public.empresas e where public.situacao_empresa(e) = alvo group by e.plano) q), '{}'::jsonb),
    'total', qtd,
    'itens', achou);
end $$;
revoke execute on function public.painel_empresas(text, text, text, integer, integer) from public, anon;
grant execute on function public.painel_empresas(text, text, text, integer, integer) to authenticated;

-- ---------------------------------------------------------------
-- Visão geral: "ativas" não conta as vencidas, que ganham a própria contagem
-- ---------------------------------------------------------------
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
      'ativas', (select count(*) from public.empresas e where public.situacao_empresa(e) = 'ativas'),
      'vencidas', (select count(*) from public.empresas e where public.situacao_empresa(e) = 'vencidas'),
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

-- ---------------------------------------------------------------
-- Apagar de vez uma empresa vencida (decisão manual do operador; não tem volta)
-- ---------------------------------------------------------------
-- Só vale para empresa com plano já terminado e só com o nome exato digitado (a confirmação é refeita aqui, no servidor). Apaga em cascata
-- (projetos, Mapas, revisões emitidas, itens, avisos, lista de pessoas) e registra em exclusoes_plano. Os arquivos da biblioteca NÃO se
-- apagam por SQL: o navegador do operador os apaga logo depois (a função devolve quantos ainda restam no armazenamento). As contas de acesso
-- das pessoas NÃO são apagadas (como já é no plano Grátis); a função informa quantas ficaram sem nenhuma empresa.
create function public.apagar_empresa_vencida(emp uuid, confirmacao text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v record; membros_ids uuid[]; orfaos uuid[]; n_arq integer;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  select e.id, e.nome, e.plano, e.plano_fim into v from public.empresas e where e.id = emp;
  if not found then raise exception 'Empresa não encontrada'; end if;
  if v.plano_fim is null or v.plano_fim > now() then
    raise exception 'APAGAR_NEGADO: só se apaga de vez uma empresa cujo plano já terminou. Esta está com o plano em dia.';
  end if;
  if trim(coalesce(confirmacao, '')) <> trim(v.nome) then
    raise exception 'APAGAR_NEGADO: digite o nome exato da empresa para confirmar.';
  end if;
  select coalesce(array_agg(usuario_id), '{}') into membros_ids from public.membros where empresa_id = emp;
  select count(*)::integer into n_arq from storage.objects where bucket_id = 'biblioteca' and name like emp::text || '/%';
  insert into public.exclusoes_plano (empresa_id, empresa_nome, plano, plano_fim, exclusao_prevista, avisos_enviados, projetos, mapas, usuarios, arquivos)
    values (emp, v.nome, v.plano, v.plano_fim, (now() at time zone 'America/Sao_Paulo')::date,
            (select count(*) from public.avisos_plano a where a.empresa_id = emp),
            (select count(*) from public.projetos where empresa_id = emp),
            (select count(*) from public.pxs where empresa_id = emp),
            coalesce(array_length(membros_ids, 1), 0), n_arq);
  delete from public.empresas where id = emp;
  select coalesce(array_agg(u), '{}') into orfaos from unnest(membros_ids) u
   where not exists (select 1 from public.membros m where m.usuario_id = u);
  return jsonb_build_object('empresa_nome', v.nome, 'contas_sem_empresa', coalesce(array_length(orfaos, 1), 0), 'arquivos_restantes', n_arq);
end $$;
revoke execute on function public.apagar_empresa_vencida(uuid, text) from public, anon;
grant execute on function public.apagar_empresa_vencida(uuid, text) to authenticated;

-- ---------------------------------------------------------------
-- A exclusão automática deixa de existir
-- ---------------------------------------------------------------
drop function public.excluir_empresa_vencida(uuid, integer);
drop function public.empresas_vencidas_para_exclusao();

-- ---------------------------------------------------------------
-- Arquivos da biblioteca: o operador apaga mesmo com o plano encerrado (a equipe da empresa continua barrada)
-- ---------------------------------------------------------------
drop policy if exists biblioteca_excluir on storage.objects;
create policy biblioteca_excluir on storage.objects for delete to authenticated
  using (bucket_id = 'biblioteca'
         and (public.eh_operador()
              or (public.pode_editar(((storage.foldername(name))[1])::uuid)
                  and not public.empresa_somente_leitura(((storage.foldername(name))[1])::uuid))));
