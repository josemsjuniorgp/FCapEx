-- Usuário mestre (desenvolvedor da plataforma): enxerga e edita TUDO, em todas as empresas, sem ser membro de nenhuma.
--
-- Como funciona:
--   * Tabela "administradores_plataforma": quem está nela é mestre. Nenhum usuário da aplicação consegue ler ou gravar
--     nela (sem políticas e sem privilégios para anon/authenticated). Só se cadastra pelo painel/SQL do Supabase.
--     O CADASTRO NÃO FAZ PARTE DESTA MIGRAÇÃO (para não gravar e-mail pessoal no repositório): veja docs/operacao/usuario-mestre.md.
--   * "eh_operador()" diz se quem consulta é mestre.
--   * O mestre conta como Administrador com acesso total em TODAS as empresas e projetos. Isso é feito nas funções de base
--     (as políticas de segurança das tabelas, do armazenamento e as funções de equipe usam essas funções), então tudo herda.
--   * Nas funções de base a checagem normal vem ANTES: quem é membro não paga consulta a mais (elas rodam na leitura de várias tabelas).
--   * O mestre não é barrado pelo fim do plano da empresa (somente leitura), para poder dar suporte.
--   * Os limites do plano (projetos, linhas, pessoas) continuam valendo para o mestre: são regra do produto, não de acesso.
--   * Quem está na tabela e também é membro de uma empresa continua sendo membro normal (nada se perde).

create table public.administradores_plataforma (
  usuario_id  uuid primary key references auth.users(id) on delete cascade,
  criado_em   timestamptz not null default now()
);
alter table public.administradores_plataforma enable row level security;      -- sem políticas: ninguém da aplicação lê nem grava
revoke all on public.administradores_plataforma from anon, authenticated;
grant select on public.administradores_plataforma to service_role;             -- a função de convite confere por aqui

create or replace function public.eh_operador()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.administradores_plataforma where usuario_id = auth.uid());
$$;
revoke execute on function public.eh_operador() from public, anon;
grant execute on function public.eh_operador() to authenticated;

-- ---------------------------------------------------------------
-- Funções de base: o mestre vale como Administrador com acesso total em qualquer empresa
-- ---------------------------------------------------------------
create or replace function public.eh_membro(emp uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros where empresa_id = emp and usuario_id = auth.uid())
      or public.eh_operador();
$$;

create or replace function public.tem_papel(emp uuid, papeis public.papel[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros
                 where empresa_id = emp and usuario_id = auth.uid() and papel = any(papeis))
      or public.eh_operador();
$$;

create or replace function public.eh_membro_total(emp uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros
                  where empresa_id = emp and usuario_id = auth.uid() and (papel = 'admin' or acesso_total))
      or public.eh_operador();
$$;

-- Papel dentro do projeto: o mestre é administrador de qualquer projeto que exista; nulo = sem acesso (ou projeto inexistente)
create or replace function public.papel_no_projeto(proj uuid)
returns public.papel language sql stable security definer set search_path = public as $$
  select coalesce(
    (select case when m.papel = 'admin' then 'admin'::public.papel
                 when m.acesso_total then m.papel
                 else mp.papel end
       from public.projetos p
       join public.membros m on m.empresa_id = p.empresa_id and m.usuario_id = auth.uid()
       left join public.membros_projetos mp on mp.projeto_id = p.id and mp.usuario_id = m.usuario_id
      where p.id = proj),
    (select 'admin'::public.papel from public.projetos p where p.id = proj and public.eh_operador()));
$$;

create or replace function public.pode_ver_projeto_da_empresa(proj uuid, emp uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros m
                   left join public.membros_projetos mp on mp.projeto_id = proj and mp.usuario_id = m.usuario_id
                  where m.empresa_id = emp and m.usuario_id = auth.uid()
                    and (m.papel = 'admin' or m.acesso_total or mp.usuario_id is not null))
      or public.eh_operador();
$$;

create or replace function public.pode_editar_algum_projeto(emp uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros m
                  where m.empresa_id = emp and m.usuario_id = auth.uid()
                    and (m.papel in ('admin', 'orcamentista')
                         or exists (select 1 from public.membros_projetos mp
                                     where mp.usuario_id = m.usuario_id and mp.empresa_id = emp and mp.papel = 'orcamentista')))
      or public.eh_operador();
$$;

-- Fim do plano (somente leitura): não vale para o mestre (a trava, o armazenamento e a tela leem esta função)
create or replace function public.empresa_somente_leitura(emp uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select plano_fim is not null and plano_fim <= now() from public.empresas where id = emp), false)
     and not public.eh_operador();
$$;

-- A tela lê a situação do plano para saber se mostra a empresa em somente leitura: o mestre não fica (igual ao banco).
-- Igual à versão da migração 20261214000029; só muda a linha "somente_leitura".
create or replace function public.situacao_plano(emp uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare l record; fim timestamptz;
begin
  if not public.eh_membro(emp) then raise exception 'Sem permissão'; end if;
  select * into l from public.limites_da_empresa(emp);
  select plano_fim into fim from public.empresas where id = emp;
  return jsonb_build_object(
    'plano', l.plano, 'nome', l.nome,
    'max_projetos', l.max_projetos, 'max_linhas_mapa', l.max_linhas_mapa,
    'max_usuarios', l.max_usuarios, 'um_por_papel', l.um_por_papel,
    'projetos', (select count(*) from public.projetos where empresa_id = emp),
    'usuarios', (select count(*) from public.membros where empresa_id = emp),
    'maior_mapa', coalesce((select max(c) from (
        select count(*) as c from public.itens i join public.revisoes r on r.id = i.revisao_id
         where i.empresa_id = emp and r.emitida_em is null group by i.revisao_id) q), 0),
    'plano_fim', fim,
    'somente_leitura', public.empresa_somente_leitura(emp),
    'exclusao_prevista', case when l.plano = 'individual' and fim is not null then fim + interval '3 months' end);
end $$;
