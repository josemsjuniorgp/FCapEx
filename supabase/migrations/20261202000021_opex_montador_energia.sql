-- Montador de energia elétrica: a linha gerada por ele (MWh × preço, variável) tem marca própria.
alter table public.opex_linhas drop constraint opex_linhas_montador_check;
alter table public.opex_linhas add constraint opex_linhas_montador_check
  check (montador in ('', 'mo_proprio', 'mo_terceiro', 'frota_locacao', 'frota_diesel', 'energia'));
