-- Dois endurecimentos de segurança:
--
--   1) adicionar_membro(emp, email, papel) deixa de existir. O app nunca a usou (o convite passa pela função de servidor "convidar"),
--      e ela respondia "Não existe conta com o e-mail X": qualquer usuário logado cria a própria empresa, vira administrador dela e
--      conseguiria descobrir quais e-mails têm cadastro no FCapEx.
--   2) Teto de empresas por conta: além da regra que já existia (uma empresa Grátis por pessoa), uma mesma conta não cria mais do que
--      max_empresas_por_conta() empresas ativas, de qualquer plano. Empresa excluída (seção Excluídas) não conta; quem opera a plataforma
--      não é limitado (as empresas contratadas que ele cria ficam sem "criada_por" depois de criadas).

drop function if exists public.adicionar_membro(uuid, text, public.papel);

-- Número máximo de empresas ativas criadas pela mesma conta. Para mudar o teto, troque o número aqui numa nova migração.
create or replace function public.max_empresas_por_conta()
returns integer language sql immutable set search_path = public as $$ select 5 $$;
revoke execute on function public.max_empresas_por_conta() from public, anon, authenticated;

create or replace function public.empresa_nova()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.criada_por is null then new.criada_por := auth.uid(); end if;
  if new.plano = 'gratis' and new.criada_por is not null
     and exists (select 1 from public.empresas where criada_por = new.criada_por and plano = 'gratis') then
    raise exception 'LIMITE_PLANO: Você já tem uma empresa no plano Grátis. Use a que já existe ou contrate um plano para criar outra.';
  end if;
  if new.criada_por is not null and not public.eh_operador()
     and (select count(*) from public.empresas where criada_por = new.criada_por and excluida_em is null) >= public.max_empresas_por_conta() then
    raise exception 'LIMITE_PLANO: Esta conta já criou % empresas, que é o máximo permitido. Para criar outra, escreva para contato@fcapex.com.br.', public.max_empresas_por_conta();
  end if;
  return new;
end $$;
