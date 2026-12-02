-- OpEx por grupo de custo e área + montador de mão de obra.
--   estudo_linhas / opex_linhas: "grupo" (grupo de custo: combustíveis, mão de obra própria…) e "area" (área do processo) — texto livre com sugestões na tela
--   opex_linhas.montador:        marca as linhas geradas por um montador ('' = linha digitada à mão)
--   opex_orcamentos.montador:    configuração do montador do orçamento (parâmetros e cargos); null = orçamento livre

alter table public.estudo_linhas
  add column grupo text not null default '' check (length(grupo) <= 80),
  add column area  text not null default '' check (length(area) <= 80);

alter table public.opex_linhas
  add column grupo    text not null default '' check (length(grupo) <= 80),
  add column area     text not null default '' check (length(area) <= 80),
  add column montador text not null default '' check (montador in ('', 'mo_proprio', 'mo_terceiro'));

alter table public.opex_orcamentos
  add column montador jsonb check (montador is null or (jsonb_typeof(montador) = 'object' and pg_column_size(montador) < 262144));
