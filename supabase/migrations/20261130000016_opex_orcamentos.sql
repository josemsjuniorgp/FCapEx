-- Montador de OpEx por projeto: "Orçamentos de OpEx" (como os Mapas de Preços são o CapEx do projeto).
--   opex_orcamentos: um orçamento de OpEx do projeto (nome)
--   opex_linhas:     linhas do orçamento (mesmos campos das linhas de OpEx do estudo)
--   estudos.opex:    quais orçamentos o estudo usa ({"orcamentos": [uuid...]}); o OpEx próprio do estudo continua em estudo_linhas.

create table public.opex_orcamentos (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  projeto_id uuid not null references public.projetos(id) on delete cascade,
  nome       text not null check (length(trim(nome)) between 1 and 120),
  criado_em  timestamptz not null default now()
);
create index on public.opex_orcamentos (empresa_id, projeto_id);

create table public.opex_linhas (
  id            uuid primary key default gen_random_uuid(),
  empresa_id    uuid not null references public.empresas(id) on delete cascade,
  orcamento_id  uuid not null references public.opex_orcamentos(id) on delete cascade,
  posicao       double precision not null default 0,
  titulo        boolean not null default false,
  item          text not null default '',
  descricao     text not null default '',
  comportamento text not null default 'fixo' check (comportamento in ('fixo', 'variavel')),
  unidade       text not null default '',
  quantidade    numeric(20,6),
  preco         numeric(20,6),
  moeda         text not null default 'BRL',
  ano_inicio    integer check (ano_inicio between 1 and 100),
  ano_fim       integer check (ano_fim between 1 and 100),
  reajuste      numeric(9,6) not null default 0 check (reajuste > -1 and reajuste < 1),
  origem        text not null default ''
    check (origem in ('', 'contrato', 'firme', 'orcamentaria', 'cpu', 'historico', 'benchmark', 'parametrica')),
  criado_em     timestamptz not null default now()
);
create index on public.opex_linhas (orcamento_id, posicao);

-- Orçamento e linhas sempre da mesma empresa do projeto/orçamento
create or replace function public.checa_empresa_opex()
returns trigger language plpgsql as $$
declare pai uuid;
begin
  if tg_table_name = 'opex_orcamentos' then select empresa_id into pai from public.projetos where id = new.projeto_id;
  else select empresa_id into pai from public.opex_orcamentos where id = new.orcamento_id;
  end if;
  if pai is null or pai <> new.empresa_id then raise exception 'Registro de outra empresa'; end if;
  return new;
end $$;
create trigger mesma_empresa before insert or update on public.opex_orcamentos for each row execute function public.checa_empresa_opex();
create trigger mesma_empresa before insert or update on public.opex_linhas for each row execute function public.checa_empresa_opex();

alter table public.opex_orcamentos enable row level security;
alter table public.opex_linhas enable row level security;
create policy opex_orcamentos_ler on public.opex_orcamentos for select using (public.eh_membro(empresa_id));
create policy opex_orcamentos_escrever on public.opex_orcamentos for all using (public.pode_editar(empresa_id)) with check (public.pode_editar(empresa_id));
create policy opex_linhas_ler on public.opex_linhas for select using (public.eh_membro(empresa_id));
create policy opex_linhas_escrever on public.opex_linhas for all using (public.pode_editar(empresa_id)) with check (public.pode_editar(empresa_id));
grant select, insert, update, delete on public.opex_orcamentos, public.opex_linhas to authenticated;

alter table public.estudos add column opex jsonb not null default '{}'::jsonb;
