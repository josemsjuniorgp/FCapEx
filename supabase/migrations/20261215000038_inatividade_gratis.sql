-- Plano Grátis inativo: conta sem nenhum acesso por 30 dias é excluída, com aviso por e-mail 7 dias antes (a data avisada é o último dia para entrar).
-- "Acesso" = o último entre: criação da empresa, último login, registro de acesso (registros_acesso) e última renovação de sessão de qualquer membro.
-- Entrar de novo antes da data cancela tudo: o aviso vale para UM último acesso; com outro acesso, os prazos recomeçam.
-- Reaproveita a trilha do fim do plano: avisos_plano (tipo 'inatividade', dias = 7), a lista de exclusão automática e a exclusão em cascata.
-- A exclusão é IRREVERSÍVEL; quem executa continua sendo a função de servidor "excluir-vencidos" (modo simulação até EXCLUSAO_AUTOMATICA = ligada).

-- 1) novo tipo de aviso
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.avisos_plano'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%leitura%' loop
    execute format('alter table public.avisos_plano drop constraint %I', c);
  end loop;
end $$;
alter table public.avisos_plano add constraint avisos_plano_tipo_check check (tipo in ('leitura', 'exclusao', 'inatividade'));

-- 2) último acesso de uma empresa (o maior entre os sinais acima, de qualquer membro)
create or replace function public.ultimo_acesso_empresa(emp uuid)
returns timestamptz language sql stable security definer set search_path = public as $$
  select greatest(
    (select e.criado_em from public.empresas e where e.id = emp),
    (select max(u.last_sign_in_at) from public.membros m join auth.users u on u.id = m.usuario_id where m.empresa_id = emp),
    (select max(r.criado_em) from public.registros_acesso r where r.usuario_id in (select usuario_id from public.membros where empresa_id = emp)),
    (select max(coalesce(s.refreshed_at at time zone 'UTC', s.created_at)) from auth.sessions s where s.user_id in (select usuario_id from public.membros where empresa_id = emp))
  );
$$;
revoke execute on function public.ultimo_acesso_empresa(uuid) from public, anon, authenticated;
grant execute on function public.ultimo_acesso_empresa(uuid) to service_role;

-- 3) avisos de inatividade que faltam enviar hoje: plano Grátis, 23 dias ou mais sem acesso, ainda sem aviso para ESTE último acesso.
-- data_evento = último dia para entrar = o maior entre (último acesso + 30 dias) e (hoje + 7 dias): o aviso sempre dá 7 dias de folga.
create or replace function public.avisos_inatividade_pendentes()
returns table (empresa_id uuid, empresa_nome text, plano text, tipo text, dias integer, dias_restantes integer, data_evento date, emails text[], referencia date, dias_sem_acesso integer)
language sql stable security definer set search_path = public as $$
  with hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
  cand as (
    select e.id, e.nome, e.plano, (public.ultimo_acesso_empresa(e.id) at time zone 'America/Sao_Paulo')::date as ult
      from public.empresas e where e.plano = 'gratis'
  )
  select c.id, c.nome, c.plano, 'inatividade'::text, 7, greatest(c.ult + 30, h.d + 7) - h.d, greatest(c.ult + 30, h.d + 7),
         coalesce((select array_agg(distinct u.email::text) from public.membros m join auth.users u on u.id = m.usuario_id
                    where m.empresa_id = c.id and m.papel = 'admin' and u.email is not null), '{}'),
         c.ult, h.d - c.ult
    from cand c, hoje h
   where h.d - c.ult >= 23
     and not exists (select 1 from public.avisos_plano a where a.empresa_id = c.id and a.tipo = 'inatividade' and a.referencia = c.ult);
$$;
revoke execute on function public.avisos_inatividade_pendentes() from public, anon, authenticated;
grant execute on function public.avisos_inatividade_pendentes() to service_role;

-- 4) lista da exclusão automática: Individual vencido (como antes) + Grátis inativo já avisado.
-- Grátis: o aviso é do último acesso atual (se houve acesso depois, não vale mais); a exclusão só vem depois da data avisada
-- (último acesso + 30 dias e, no mínimo, 7 dias depois do aviso), apagando-se no dia seguinte a ela.
drop function public.empresas_vencidas_para_exclusao();
create function public.empresas_vencidas_para_exclusao()
returns table (empresa_id uuid, empresa_nome text, plano text, plano_fim timestamptz, data_exclusao date, avisos_enviados integer, motivo text)
language sql stable security definer set search_path = public as $$
  with hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
  cand as (
    select e.id, e.nome, e.plano_fim, ((e.plano_fim + interval '3 months') at time zone 'America/Sao_Paulo')::date as data_exclusao
      from public.empresas e
     where e.plano = 'individual' and e.plano_fim is not null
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
              from public.empresas e where e.plano = 'gratis') g
      join public.avisos_plano a on a.empresa_id = g.id and a.tipo = 'inatividade' and a.referencia = g.ult
  )
  select u.* from (select * from individual union all select * from gratis) u, hoje h
   where u.data_exclusao < h.d
   order by u.data_exclusao, u.empresa_nome;
$$;
revoke execute on function public.empresas_vencidas_para_exclusao() from public, anon, authenticated;
grant execute on function public.empresas_vencidas_para_exclusao() to service_role;

-- 5) a exclusão em si passa a registrar o plano real (individual ou gratis); o resto é igual
create or replace function public.excluir_empresa_vencida(emp uuid, arquivos_apagados integer default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v record; membros_ids uuid[]; orfaos uuid[]; n_arq integer;
begin
  select * into v from public.empresas_vencidas_para_exclusao() where empresa_id = emp;
  if not found then raise exception 'EXCLUSAO_NEGADA: a empresa não está vencida, não foi avisada ou já foi excluída'; end if;
  select coalesce(array_agg(usuario_id), '{}') into membros_ids from public.membros where empresa_id = emp;
  select count(*)::integer into n_arq from storage.objects where bucket_id = 'biblioteca' and name like emp::text || '/%';
  insert into public.exclusoes_plano (empresa_id, empresa_nome, plano, plano_fim, exclusao_prevista, avisos_enviados, projetos, mapas, usuarios, arquivos)
    select emp, v.empresa_nome, v.plano, v.plano_fim, v.data_exclusao, v.avisos_enviados,
           (select count(*) from public.projetos where empresa_id = emp),
           (select count(*) from public.pxs where empresa_id = emp),
           coalesce(array_length(membros_ids, 1), 0), greatest(coalesce(arquivos_apagados, 0), 0) + n_arq;
  delete from public.empresas where id = emp;
  select coalesce(array_agg(u), '{}') into orfaos from unnest(membros_ids) u
   where not exists (select 1 from public.membros m where m.usuario_id = u);
  return jsonb_build_object('empresa_nome', v.empresa_nome, 'usuarios_orfaos', to_jsonb(orfaos), 'arquivos_restantes', n_arq);
end $$;
revoke execute on function public.excluir_empresa_vencida(uuid, integer) from public, anon, authenticated;
grant execute on function public.excluir_empresa_vencida(uuid, integer) to service_role;
