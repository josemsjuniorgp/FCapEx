-- Privilégios mínimos nas funções do esquema public (aviso "SECURITY DEFINER callable" do advisor do Supabase).
--  1) Visitantes (anon) e o grupo PUBLIC não executam nenhuma função do sistema. O app só chama funções depois do login.
--  2) Funções de gatilho (retorno "trigger") não são executáveis por usuários logados: o Postgres só confere EXECUTE na criação do
--     gatilho, não quando ele dispara, e a API (PostgREST) nem expõe funções de gatilho. Elas deixam de ser "chamáveis" por RPC.
--  3) Funções novas nascem sem EXECUTE para anon e PUBLIC (continuam executáveis por usuários logados e pelo servidor, como no Supabase).
-- O que NÃO muda: as funções que as políticas de acesso (RLS) e o app usam seguem executáveis por usuários logados.
-- Observação: as funções "SECURITY DEFINER" restantes para usuários logados conferem quem chama (auth.uid()) ou só devolvem
-- dados da própria pessoa; foram revisadas uma a uma em 16/12/2026 (ver docs/operacao/seguranca-do-site.md).

-- Antes de tirar PUBLIC, garante acesso explícito a quem hoje só chega por PUBLIC e precisa (funções que não são de gatilho).
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as assinatura, has_function_privilege('authenticated', p.oid, 'execute') as logado
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f' and p.prorettype <> 'trigger'::regtype
  loop
    if f.logado then execute format('grant execute on function %s to authenticated', f.assinatura); end if;
    execute format('grant execute on function %s to service_role', f.assinatura);
  end loop;
end $$;

revoke execute on all functions in schema public from public, anon;

-- Gatilhos: ninguém precisa chamá-los diretamente.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as assinatura
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f' and p.prorettype = 'trigger'::regtype
  loop
    execute format('revoke execute on function %s from authenticated', f.assinatura);
  end loop;
end $$;

-- Funções criadas daqui para frente: sem EXECUTE para visitantes e para PUBLIC.
alter default privileges for role postgres in schema public revoke execute on functions from anon;
alter default privileges for role postgres revoke execute on functions from public;
