-- Exclusão automática dos dados de empresas do plano Individual cujo prazo de exclusão já passou.
-- Quem chama é a função de servidor "excluir-vencidos" (uma vez por dia, só com a chave de serviço). Este arquivo só traz as regras do banco:
-- quem está vencido (e foi avisado), a exclusão em si (que confere tudo de novo) e a trilha de auditoria.
-- A exclusão é IRREVERSÍVEL; por isso as regras são estritas e a função de servidor nasce em modo simulação.

-- Registro de cada exclusão feita. Sem FK (a empresa deixa de existir) e sem dados pessoais: só o nome da empresa, datas e quantidades.
create table public.exclusoes_plano (
  id               uuid primary key default gen_random_uuid(),
  empresa_id       uuid not null,
  empresa_nome     text not null,
  plano            text not null,
  plano_fim        timestamptz,
  exclusao_prevista date not null,      -- a data avisada por e-mail
  avisos_enviados  integer not null,    -- avisos de exclusão enviados para essa data
  projetos         integer not null,
  mapas            integer not null,
  usuarios         integer not null,
  arquivos         integer not null,    -- arquivos da biblioteca (apagados pela função de servidor, antes, e informados aqui)
  excluida_em      timestamptz not null default now()
);
alter table public.exclusoes_plano enable row level security;
revoke all on public.exclusoes_plano from anon, authenticated;
grant select, insert on public.exclusoes_plano to service_role;

-- Empresas que podem ser excluídas AGORA: plano Individual com prazo, data de exclusão (plano_fim + 3 meses, no horário de Brasília) já passada
-- (apaga-se no dia seguinte ao avisado) e pelo menos um aviso de exclusão enviado para ESSA data, antes dela. Quem nunca foi avisado
-- (sem administrador com e-mail, falha do envio) NÃO entra: fica para a exclusão manual. Renovar o prazo tira a empresa da lista.
create or replace function public.empresas_vencidas_para_exclusao()
returns table (empresa_id uuid, empresa_nome text, plano_fim timestamptz, data_exclusao date, avisos_enviados integer)
language sql stable security definer set search_path = public as $$
  with hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
  cand as (
    select e.id, e.nome, e.plano_fim, ((e.plano_fim + interval '3 months') at time zone 'America/Sao_Paulo')::date as data_exclusao
      from public.empresas e
     where e.plano = 'individual' and e.plano_fim is not null
  )
  select c.id, c.nome, c.plano_fim, c.data_exclusao,
         (select count(*)::integer from public.avisos_plano a where a.empresa_id = c.id and a.tipo = 'exclusao' and a.referencia = c.data_exclusao)
    from cand c, hoje h
   where c.data_exclusao < h.d
     and exists (select 1 from public.avisos_plano a
                  where a.empresa_id = c.id and a.tipo = 'exclusao' and a.referencia = c.data_exclusao
                    and a.enviado_em < (c.data_exclusao::timestamp at time zone 'America/Sao_Paulo'))
   order by c.data_exclusao, c.nome;
$$;
revoke execute on function public.empresas_vencidas_para_exclusao() from public, anon, authenticated;
grant execute on function public.empresas_vencidas_para_exclusao() to service_role;

-- Exclui UMA empresa vencida (apaga em cascata) e registra em exclusoes_plano. Confere as regras de novo na hora: se a empresa não está na
-- lista acima (renovou, mudou o prazo, plano diferente), recusa. Devolve o nome e as pessoas que ficaram sem nenhuma empresa (a função de
-- servidor apaga essas contas). Os arquivos da biblioteca NÃO se apagam por aqui (o Storage não apaga por SQL): a função de servidor os apaga antes e
-- informa quantos em `arquivos_apagados`; o que ainda restar no Storage também é contado (e devolvido, para a função de servidor poder avisar).
create or replace function public.excluir_empresa_vencida(emp uuid, arquivos_apagados integer default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v record; membros_ids uuid[]; orfaos uuid[]; n_arq integer;
begin
  select * into v from public.empresas_vencidas_para_exclusao() where empresa_id = emp;
  if not found then raise exception 'EXCLUSAO_NEGADA: a empresa não está vencida, não foi avisada ou já foi excluída'; end if;
  select coalesce(array_agg(usuario_id), '{}') into membros_ids from public.membros where empresa_id = emp;
  select count(*)::integer into n_arq from storage.objects where bucket_id = 'biblioteca' and name like emp::text || '/%';
  insert into public.exclusoes_plano (empresa_id, empresa_nome, plano, plano_fim, exclusao_prevista, avisos_enviados, projetos, mapas, usuarios, arquivos)
    select emp, v.empresa_nome, 'individual', v.plano_fim, v.data_exclusao, v.avisos_enviados,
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
