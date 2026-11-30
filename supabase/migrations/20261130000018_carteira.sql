-- Carteira da empresa: orçamento disponível por ano-calendário, taxa única de comparação e decisões por estudo.
--   orcamento: {"2027": 45000000, ...} em R$ por ano-calendário
--   taxa_unica: taxa de desconto usada para comparar todos os estudos nas mesmas condições (nulo = a de cada estudo)
--   decisoes:   {"<estudo_id>": "forcar" | "excluir"}  (sem entrada = automática)
create table public.carteiras (
  empresa_id    uuid primary key references public.empresas(id) on delete cascade,
  orcamento     jsonb not null default '{}'::jsonb,
  taxa_unica    numeric(9,6) check (taxa_unica is null or (taxa_unica > -0.99 and taxa_unica < 5)),
  decisoes      jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);

alter table public.carteiras enable row level security;
create policy carteiras_ler on public.carteiras for select using (public.eh_membro(empresa_id));
create policy carteiras_escrever on public.carteiras for all using (public.pode_editar(empresa_id)) with check (public.pode_editar(empresa_id));
grant select, insert, update, delete on public.carteiras to authenticated;
