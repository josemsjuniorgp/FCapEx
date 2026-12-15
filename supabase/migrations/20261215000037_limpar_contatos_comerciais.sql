-- Pedidos de contato do site (tabela contatos_comerciais): guardados por 30 dias, contados do envio, e depois excluídos (Política de Privacidade, seção 6).
-- Agendada uma vez por dia (veja docs/operacao/retencao-de-contatos.md). Só o servidor (service_role) pode chamar.
create or replace function public.limpar_contatos_comerciais()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  delete from public.contatos_comerciais where criado_em < now() - interval '30 days';
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.limpar_contatos_comerciais() from public, anon, authenticated;
grant execute on function public.limpar_contatos_comerciais() to service_role;
grant delete on public.contatos_comerciais to service_role;
