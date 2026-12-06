-- Pedidos de contato e de demonstração vindos da página inicial.
-- Quem grava é a função "contato" (chave de serviço). Ninguém lê nem escreve pela API pública: a tabela é consultada no painel do Supabase.
create table public.contatos_comerciais (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  nome text not null check (char_length(nome) between 2 and 120),
  email text not null check (char_length(email) between 5 and 200),
  empresa text check (char_length(empresa) <= 160),
  telefone text check (char_length(telefone) <= 40),
  interesse text not null check (interesse in ('demonstracao', 'individual', 'empresa', 'outro')),
  usuarios int check (usuarios between 1 and 100000),
  mensagem text check (char_length(mensagem) <= 2000),
  privacidade_aceita_em timestamptz not null default now(),
  email_enviado boolean not null default false,   -- o aviso por e-mail saiu?
  email_erro text                                  -- por que não saiu (ex.: serviço de e-mail ainda não configurado)
);
create index contatos_comerciais_criado_em on public.contatos_comerciais (criado_em desc);
create index contatos_comerciais_email on public.contatos_comerciais (email, criado_em desc);

alter table public.contatos_comerciais enable row level security;
-- sem nenhuma política: só a chave de serviço (que ignora a RLS) lê e grava
revoke all on public.contatos_comerciais from anon, authenticated;
grant select, insert, update on public.contatos_comerciais to service_role;
