-- Desempenho (avisos do advisor do Supabase): índices nas chaves estrangeiras que não tinham e política que reavaliava auth.uid() por linha.
-- Não muda nenhum resultado, só acelera exclusões em cascata, junções e a leitura de membros_projetos quando as tabelas crescerem.

create index if not exists arquivos_enviado_por_idx on public.arquivos (enviado_por);
create index if not exists arquivos_pasta_id_idx on public.arquivos (pasta_id);
create index if not exists cpus_projeto_id_idx on public.cpus (projeto_id);
create index if not exists cronograma_deps_empresa_id_idx on public.cronograma_deps (empresa_id);
create index if not exists cronograma_deps_predecessora_id_idx on public.cronograma_deps (predecessora_id);
create index if not exists cronograma_itens_empresa_id_idx on public.cronograma_itens (empresa_id);
create index if not exists cronograma_itens_mapa_id_idx on public.cronograma_itens (mapa_id);
create index if not exists empresas_criada_por_idx on public.empresas (criada_por);
create index if not exists escalations_projeto_id_idx on public.escalations (projeto_id);
create index if not exists estudo_linhas_empresa_id_idx on public.estudo_linhas (empresa_id);
create index if not exists estudos_projeto_id_idx on public.estudos (projeto_id);
create index if not exists itens_empresa_id_idx on public.itens (empresa_id);
create index if not exists membros_projetos_empresa_usuario_idx on public.membros_projetos (empresa_id, usuario_id);
create index if not exists membros_projetos_projeto_empresa_idx on public.membros_projetos (projeto_id, empresa_id);
create index if not exists modelos_empresa_id_idx on public.modelos (empresa_id);
create index if not exists opex_linhas_empresa_id_idx on public.opex_linhas (empresa_id);
create index if not exists opex_orcamentos_projeto_id_idx on public.opex_orcamentos (projeto_id);
create index if not exists projetos_empresa_id_idx on public.projetos (empresa_id);
create index if not exists revisoes_empresa_id_idx on public.revisoes (empresa_id);

-- auth.uid() dentro de (select ...) é calculado uma vez por consulta, não por linha. Mesma regra de antes.
alter policy mp_ler on public.membros_projetos
  using ((usuario_id = (select auth.uid())) or public.eh_admin(empresa_id));
