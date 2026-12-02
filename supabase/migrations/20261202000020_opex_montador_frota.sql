-- Montador de frota e equipamentos: as linhas geradas por ele (locação fixa e diesel variável) têm marca própria.
alter table public.opex_linhas drop constraint opex_linhas_montador_check;
alter table public.opex_linhas add constraint opex_linhas_montador_check
  check (montador in ('', 'mo_proprio', 'mo_terceiro', 'frota_locacao', 'frota_diesel'));
