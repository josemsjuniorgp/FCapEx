-- Simula o mínimo do Supabase para testar as migrações localmente (NÃO é aplicado em produção)
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;   -- como no Supabase: a chave de serviço ignora a RLS
create schema auth;
create table auth.users (id uuid primary key, email text, last_sign_in_at timestamptz, created_at timestamptz not null default now());
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid not null, created_at timestamptz default now(), refreshed_at timestamp);
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create or replace function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
grant usage on schema storage to authenticated;
grant select, insert, delete on storage.objects to authenticated;
grant usage on schema public to authenticated, anon;
-- Como no Supabase: tabelas e sequências novas do esquema public nascem com acesso total para anon, authenticated e service_role
-- (é o que a migração de privilégios mínimos precisa desfazer; sem isto o teste passaria mesmo com o defeito).
alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant all on sequences to anon, authenticated, service_role;
-- Idem para funções: no Supabase, funções novas do esquema public nascem executáveis por anon, authenticated e service_role
-- (além do PUBLIC padrão do Postgres). A migração de privilégios das funções precisa desfazer isso para anon/PUBLIC.
alter default privileges for role postgres in schema public grant execute on functions to anon, authenticated, service_role;
