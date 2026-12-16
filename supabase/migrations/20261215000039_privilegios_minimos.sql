-- Privilégios mínimos nas tabelas (achado da revisão de segurança de 15/12/2026).
--
-- Por quê: no Supabase, tabela nova do esquema public nasce com acesso total (inclusive TRUNCATE) para anon, authenticated e service_role.
-- A migração inicial revogou o acesso do anon só das tabelas que existiam naquele dia; as 13 criadas depois (bdis, carteiras, cpu_insumos,
-- cpus, cronograma_deps, cronograma_itens, escalations, estudo_linhas, estudos, fretes, opex_linhas, opex_orcamentos, tributos) ficaram
-- abertas ao visitante. A RLS já impedia o acesso às linhas e a API não expõe TRUNCATE, então não há exploração conhecida; mas TRUNCATE,
-- REFERENCES e TRIGGER não são controlados por RLS, e o certo é não conceder o que não se usa.
--
-- O que muda: (1) visitante (anon) sem nenhum acesso às tabelas e sequências; (2) usuário logado sem TRUNCATE, REFERENCES e TRIGGER
-- (continua com SELECT, INSERT, UPDATE e DELETE, e a RLS decide as linhas); (3) tabelas e sequências novas já nascem assim.
-- O sistema não muda de comportamento: o app só usa usuário logado, e as funções de servidor usam a chave de serviço (service_role).
-- Seguro de rodar de novo (só revoga).

revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- Padrão para o que for criado daqui para frente por quem aplica as migrações (papel postgres).
-- Tabela nova continua nascendo com SELECT, INSERT, UPDATE e DELETE para o usuário logado (a RLS decide as linhas); quem não quiser isso
-- (tabelas internas, só do servidor) revoga explicitamente, como já se faz em avisos_plano, exclusoes_plano e registros_acesso.
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke truncate, references, trigger on tables from authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
