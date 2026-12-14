-- Registro de acessos à aplicação (Marco Civil da Internet, art. 15): data, hora e IP de cada acesso à conta, sob sigilo, por 6 meses.
-- Fechado a clientes: só a função de servidor "registrar-acesso" grava e só o servidor consulta (ordem judicial, auditoria).
-- Sem chave estrangeira para usuários: o registro precisa sobreviver à exclusão da conta pelo prazo legal.
create table public.registros_acesso (
  id          bigint generated always as identity primary key,
  usuario_id  uuid not null,
  ip          text,
  agente      text,                                   -- navegador (User-Agent), truncado
  criado_em   timestamptz not null default now()      -- guardado em UTC
);
create index registros_acesso_criado_em on public.registros_acesso (criado_em);
create index registros_acesso_usuario on public.registros_acesso (usuario_id, criado_em);
alter table public.registros_acesso enable row level security;
revoke all on public.registros_acesso from anon, authenticated;
grant select, insert, delete on public.registros_acesso to service_role;

-- Apaga os registros com mais de 6 meses. Agendada uma vez por dia (veja docs/operacao/registro-de-acessos.md).
create or replace function public.limpar_registros_acesso()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  delete from public.registros_acesso where criado_em < now() - interval '6 months';
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.limpar_registros_acesso() from public, anon, authenticated;
grant execute on function public.limpar_registros_acesso() to service_role;
