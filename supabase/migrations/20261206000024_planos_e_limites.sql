-- Planos e limites (Fase 3 do plano comercial, parte A: ainda sem cobrança).
-- Cada empresa tem um plano; os limites de cada plano ficam numa tabela e são aplicados AQUI, no banco,
-- para valerem mesmo que alguém tente driblar o navegador. As travas só impedem CRIAR além do limite:
-- nada é apagado nem alterado em quem já passou do limite (regra do plano: nunca apagar dados do cliente).
-- Planos: gratis, individual, empresa e ilimitado (uso interno/parceiros, sem travas).
-- Empresas que já existem ficam em "ilimitado"; empresa nova nasce em "gratis".

alter table public.empresas
  add column plano text not null default 'ilimitado' check (plano in ('gratis', 'individual', 'empresa', 'ilimitado')),
  add column usuarios_contratados integer check (usuarios_contratados >= 1),      -- plano Empresa: quantos usuários foram contratados
  add column criada_por uuid references auth.users(id) on delete set null;
alter table public.empresas alter column plano set default 'gratis';

-- O cliente (navegador) só altera nome e padrão de código; plano e contrato mudam só pelo servidor (cobrança) ou pelo painel.
-- Lista de permissão: coluna nova da empresa NÃO fica editável pelo navegador até alguém liberar aqui.
revoke update on public.empresas from anon, authenticated;
grant update (nome, padrao_codigo) on public.empresas to authenticated;

create table public.limites_plano (
  plano            text primary key check (plano in ('gratis', 'individual', 'empresa', 'ilimitado')),
  nome             text not null,
  max_projetos     integer check (max_projetos >= 1),          -- nulo = sem limite
  max_linhas_mapa  integer check (max_linhas_mapa >= 1),
  max_usuarios     integer check (max_usuarios >= 1),
  um_por_papel     boolean not null default false              -- Individual: no máximo uma pessoa em cada papel
);
insert into public.limites_plano (plano, nome, max_projetos, max_linhas_mapa, max_usuarios, um_por_papel) values
  ('gratis',     'Grátis',      1,    30,   1,    false),
  ('individual', 'Individual',  1,    null, 4,    true),
  ('empresa',    'Empresa',     null, null, null, false),       -- o limite de usuários é o contratado (empresas.usuarios_contratados)
  ('ilimitado',  'Sem limites', null, null, null, false);
alter table public.limites_plano enable row level security;
revoke all on public.limites_plano from anon, authenticated;
grant select on public.limites_plano to authenticated;
create policy limites_ler on public.limites_plano for select to authenticated using (true);

-- Limites em vigor de uma empresa (uso interno das travas e de situacao_plano)
create or replace function public.limites_da_empresa(emp uuid)
returns table (plano text, nome text, max_projetos integer, max_linhas_mapa integer, max_usuarios integer, um_por_papel boolean)
language sql stable security definer set search_path = public as $$
  select e.plano, l.nome, l.max_projetos, l.max_linhas_mapa,
         case when e.plano = 'empresa' then e.usuarios_contratados else l.max_usuarios end,
         l.um_por_papel
    from public.empresas e join public.limites_plano l on l.plano = e.plano
   where e.id = emp;
$$;
revoke execute on function public.limites_da_empresa(uuid) from public, anon, authenticated;

-- Plano atual e uso, para a tela "Plano" e para avisos antes de o limite estourar
create or replace function public.situacao_plano(emp uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare l record;
begin
  if not public.eh_membro(emp) then raise exception 'Sem permissão'; end if;
  select * into l from public.limites_da_empresa(emp);
  return jsonb_build_object(
    'plano', l.plano, 'nome', l.nome,
    'max_projetos', l.max_projetos, 'max_linhas_mapa', l.max_linhas_mapa,
    'max_usuarios', l.max_usuarios, 'um_por_papel', l.um_por_papel,
    'projetos', (select count(*) from public.projetos where empresa_id = emp),
    'usuarios', (select count(*) from public.membros where empresa_id = emp),
    'maior_mapa', coalesce((select max(c) from (
        select count(*) as c from public.itens i join public.revisoes r on r.id = i.revisao_id
         where i.empresa_id = emp and r.emitida_em is null group by i.revisao_id) q), 0));
end $$;
revoke execute on function public.situacao_plano(uuid) from public, anon;
grant execute on function public.situacao_plano(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Travas. As mensagens começam com "LIMITE_PLANO:" (a tela remove o prefixo).
-- ---------------------------------------------------------------

-- Empresa nova: registra quem criou e permite só uma empresa Grátis por pessoa
create or replace function public.empresa_nova()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.criada_por is null then new.criada_por := auth.uid(); end if;
  if new.plano = 'gratis' and new.criada_por is not null
     and exists (select 1 from public.empresas where criada_por = new.criada_por and plano = 'gratis') then
    raise exception 'LIMITE_PLANO: Você já tem uma empresa no plano Grátis. Use a que já existe ou contrate um plano para criar outra.';
  end if;
  return new;
end $$;
create trigger empresa_nova before insert on public.empresas for each row execute function public.empresa_nova();

-- Projetos
create or replace function public.limite_projetos()
returns trigger language plpgsql security definer set search_path = public as $$
declare l record;
begin
  select * into l from public.limites_da_empresa(new.empresa_id);
  if l.max_projetos is not null then
    perform 1 from public.empresas where id = new.empresa_id for update;      -- evita dois pedidos ao mesmo tempo
    if (select count(*) from public.projetos where empresa_id = new.empresa_id) >= l.max_projetos then
      raise exception 'LIMITE_PLANO: O plano % permite % % nesta empresa. Para criar mais projetos, contrate um plano maior.',
        l.nome, l.max_projetos, case when l.max_projetos = 1 then 'projeto' else 'projetos' end;
    end if;
  end if;
  return new;
end $$;
create trigger limite_projetos before insert on public.projetos for each row execute function public.limite_projetos();

-- Pessoas na empresa (convites pendentes contam: já ocupam a vaga)
create or replace function public.limite_membros()
returns trigger language plpgsql security definer set search_path = public as $$
declare l record;
begin
  -- quem já é membro não ocupa vaga nova (trocar o papel ou reenviar convite)
  if tg_op = 'INSERT' and exists (select 1 from public.membros where empresa_id = new.empresa_id and usuario_id = new.usuario_id) then
    return new;
  end if;
  select * into l from public.limites_da_empresa(new.empresa_id);
  if tg_op = 'INSERT' and l.max_usuarios is not null then
    perform 1 from public.empresas where id = new.empresa_id for update;
    if (select count(*) from public.membros where empresa_id = new.empresa_id) >= l.max_usuarios then
      raise exception 'LIMITE_PLANO: O plano % permite % % na empresa. Para incluir mais pessoas, contrate um plano maior.',
        l.nome, l.max_usuarios, case when l.max_usuarios = 1 then 'usuário' else 'usuários' end;
    end if;
  end if;
  if l.um_por_papel and exists (select 1 from public.membros
        where empresa_id = new.empresa_id and papel = new.papel and usuario_id <> new.usuario_id) then
    raise exception 'LIMITE_PLANO: O plano % permite uma pessoa em cada papel. Já existe alguém com esse papel.', l.nome;
  end if;
  return new;
end $$;
create trigger limite_membros_ins before insert on public.membros for each row execute function public.limite_membros();
create trigger limite_membros_upd before update of papel on public.membros for each row
  when (old.papel is distinct from new.papel) execute function public.limite_membros();

-- Linhas por Mapa: confere o total da revisão depois de cada inserção (o lote inteiro é recusado, nada fica pela metade)
create or replace function public.limite_linhas()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in
    select n.revisao_id, l.nome, l.max_linhas_mapa as maximo
      from (select distinct empresa_id, revisao_id from novos) n
      cross join lateral public.limites_da_empresa(n.empresa_id) l
     where l.max_linhas_mapa is not null
  loop
    if (select count(*) from public.itens where revisao_id = r.revisao_id) > r.maximo then
      raise exception 'LIMITE_PLANO: O plano % permite até % linhas por Mapa de Preços. Para ter mais linhas, contrate um plano maior.',
        r.nome, r.maximo;
    end if;
  end loop;
  return null;
end $$;
create trigger limite_linhas after insert on public.itens
  referencing new table as novos for each statement execute function public.limite_linhas();

-- Antes de convidar alguém (a função de servidor "convidar" chama isto ANTES de mandar o e-mail de convite):
-- devolve o motivo se não há vaga, ou nulo se pode convidar.
create or replace function public.verifica_vaga_equipe(emp uuid, email_convidado text, papel_convidado public.papel)
returns text language plpgsql stable security definer set search_path = public as $$
declare l record; ja uuid;
begin
  select * into l from public.limites_da_empresa(emp);
  select u.id into ja from auth.users u join public.membros m on m.usuario_id = u.id
   where m.empresa_id = emp and lower(u.email) = lower(trim(email_convidado));
  if ja is null and l.max_usuarios is not null
     and (select count(*) from public.membros where empresa_id = emp) >= l.max_usuarios then
    return format('O plano %s permite %s %s na empresa. Para incluir mais pessoas, contrate um plano maior.',
      l.nome, l.max_usuarios, case when l.max_usuarios = 1 then 'usuário' else 'usuários' end);
  end if;
  if l.um_por_papel and exists (select 1 from public.membros where empresa_id = emp and papel = papel_convidado and usuario_id is distinct from ja) then
    return format('O plano %s permite uma pessoa em cada papel. Já existe alguém com esse papel.', l.nome);
  end if;
  return null;
end $$;
revoke execute on function public.verifica_vaga_equipe(uuid, text, public.papel) from public, anon, authenticated;
grant execute on function public.verifica_vaga_equipe(uuid, text, public.papel) to service_role;
