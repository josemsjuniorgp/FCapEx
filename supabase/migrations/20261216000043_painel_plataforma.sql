-- Painel da plataforma (tela inicial de quem opera o sistema): lista as empresas contratantes em cards e exclui uma empresa inteira.
-- Depende da migração 42 (eh_operador). As duas funções só respondem a quem está em administradores_plataforma; para as demais pessoas
-- dão "Sem permissão". Nenhuma tabela nova: só leitura e uma exclusão.
--
--   * painel_empresas(busca, filtro_plano, limite, deslocamento): devolve {total_empresas, contas, por_plano, total, itens}.
--       "total" já considera a busca (nome da empresa ou e-mail do responsável) e o filtro de plano; "itens" é uma página (até 200)
--       com plano, fim do plano, quantidade de projetos, clientes e pessoas, e-mail do responsável e último acesso da equipe.
--   * excluir_empresa_inteira(emp): apaga a empresa e, em cascata, tudo o que é dela. Os ARQUIVOS da biblioteca (armazenamento) não
--       podem ser apagados por SQL: a tela apaga antes, pela API de armazenamento, e só então chama esta função.

create or replace function public.painel_empresas(busca text default '', filtro_plano text default '', limite integer default 60, deslocamento integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  b   text := lower(trim(coalesce(busca, '')));
  fp  text := trim(coalesce(filtro_plano, ''));
  lim integer := least(greatest(coalesce(limite, 60), 1), 200);
  des integer := greatest(coalesce(deslocamento, 0), 0);
  achou jsonb; qtd integer;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;

  select count(*) into qtd from public.empresas e
   where (fp = '' or e.plano = fp)
     and (b = '' or position(b in lower(e.nome)) > 0
          or exists (select 1 from public.membros m join auth.users u on u.id = m.usuario_id
                      where m.empresa_id = e.id and position(b in lower(u.email::text)) > 0));

  select coalesce(jsonb_agg(to_jsonb(x) order by x.criado_em desc, x.id), '[]'::jsonb) into achou from (
    select e.id, e.nome, e.plano, l.nome as plano_nome, e.plano_fim, e.criado_em,
           (select count(*) from public.projetos p where p.empresa_id = e.id) as projetos,
           (select count(*) from public.clientes c where c.empresa_id = e.id) as clientes,
           (select count(*) from public.membros m where m.empresa_id = e.id) as membros,
           (select u.email::text from auth.users u
             where u.id = coalesce(e.criada_por, (select m.usuario_id from public.membros m where m.empresa_id = e.id and m.papel = 'admin' order by m.criado_em limit 1))) as responsavel,
           (select max(u.last_sign_in_at) from public.membros m join auth.users u on u.id = m.usuario_id where m.empresa_id = e.id) as ultimo_acesso
      from public.empresas e
      join public.limites_plano l on l.plano = e.plano
     where (fp = '' or e.plano = fp)
       and (b = '' or position(b in lower(e.nome)) > 0
            or exists (select 1 from public.membros m join auth.users u on u.id = m.usuario_id
                        where m.empresa_id = e.id and position(b in lower(u.email::text)) > 0))
     order by e.criado_em desc, e.id
     limit lim offset des) x;

  return jsonb_build_object(
    'total_empresas', (select count(*) from public.empresas),
    'contas', (select count(*) from auth.users),
    'por_plano', coalesce((select jsonb_object_agg(plano, c) from (select plano, count(*) as c from public.empresas group by plano) q), '{}'::jsonb),
    'total', qtd,
    'itens', achou);
end $$;

create or replace function public.excluir_empresa_inteira(emp uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  if not exists (select 1 from public.empresas where id = emp) then raise exception 'Empresa não encontrada'; end if;
  delete from public.empresas where id = emp;
end $$;

revoke execute on function public.painel_empresas(text, text, integer, integer) from public, anon;
revoke execute on function public.excluir_empresa_inteira(uuid) from public, anon;
grant execute on function public.painel_empresas(text, text, integer, integer) to authenticated;
grant execute on function public.excluir_empresa_inteira(uuid) to authenticated;
