-- Papéis da empresa:
--   admin        controla tudo e vê tudo (inclusive a Carteira de Investimentos)
--   orcamentista edita tudo, exceto a Carteira (nem a enxerga)
--   gerencia     (antes "revisor") só consulta, tudo, inclusive a Carteira
--   leitura      só consulta, exceto a Carteira (nem a enxerga)
-- Quem era "revisor" passa a "gerencia" automaticamente (renomear o valor do enum preserva as linhas).
alter type public.papel rename value 'revisor' to 'gerencia';

create or replace function public.pode_ver_carteira(emp uuid)
returns boolean language sql stable as $$
  select public.tem_papel(emp, array['admin','gerencia']::public.papel[]);
$$;

-- Carteira: lê quem vê a Carteira (Administrador e Gerência); só o Administrador grava.
drop policy carteiras_ler on public.carteiras;
drop policy carteiras_escrever on public.carteiras;
create policy carteiras_ler on public.carteiras for select using (public.pode_ver_carteira(empresa_id));
create policy carteiras_escrever on public.carteiras for all using (public.eh_admin(empresa_id)) with check (public.eh_admin(empresa_id));
