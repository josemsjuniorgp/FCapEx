-- Escalation E2: a data prevista do gasto de uma linha pode vir do Cronograma do projeto.
--   pxs.gasto_do_cronograma: nulo = desligado (valem as datas da linha e a data padrão do Mapa, como antes);
--   'inicio' | 'meio' | 'fim' = ponto da atividade do Cronograma que vira a data do gasto das linhas da Área ligada a ela.
-- O cálculo das datas (caminho crítico) é feito no navegador, que já o tem; ao emitir a revisão o navegador manda o resultado
-- (Área -> data) e ele é congelado dentro da foto dos parâmetros (parametros_congelados.datas.gasto_por_area): mudar o Cronograma
-- depois não altera revisões emitidas. Migração só de acréscimo: o site atual continua funcionando antes dela.

alter table public.pxs add column gasto_do_cronograma text check (gasto_do_cronograma in ('inicio', 'meio', 'fim'));

-- emitir_revisao ganha o 3º argumento (opcional). A versão de 2 argumentos sai para não haver duas funções com o mesmo nome:
-- as chamadas antigas (px, total_geral) continuam valendo, pois o 3º argumento tem padrão.
drop function public.emitir_revisao(uuid, numeric);
create or replace function public.emitir_revisao(px uuid, total_geral numeric, gasto_por_area jsonb default null)
returns uuid language plpgsql set search_path = public as $$
declare emp uuid; atual revisoes%rowtype; nova uuid; foto jsonb;
begin
  select empresa_id into emp from pxs where id = px;
  if emp is null or not public.pode_editar_projeto(public.projeto_do_px(px)) then raise exception 'Sem permissão'; end if;
  if gasto_por_area is not null and jsonb_typeof(gasto_por_area) <> 'object' then raise exception 'Datas do Cronograma inválidas'; end if;
  select * into atual from revisoes where px_id = px and emitida_em is null for update;
  if not found then raise exception 'PX sem revisão em edição'; end if;
  foto := public.parametros_da_revisao(atual.id);
  if gasto_por_area is not null and gasto_por_area <> '{}'::jsonb then
    foto := jsonb_set(foto, '{datas}', coalesce(foto -> 'datas', '{}'::jsonb) || jsonb_build_object('gasto_por_area', gasto_por_area));
  end if;
  update revisoes set emitida_em = now(), total = total_geral, bdis_congelados = public.bdis_da_revisao(atual.id),
                      parametros_congelados = foto
   where id = atual.id;
  insert into revisoes (empresa_id, px_id, numero) values (emp, px, atual.numero + 1) returning id into nova;
  insert into itens (empresa_id, revisao_id, posicao, seq, titulo, pq_doc, pq_item, area, subarea, ativo, descricao,
                     unidade, quantidade, provisao, hh, pacote, tipo, natureza, moeda, preco, bdi_id, origem, extras, tributos_ligados,
                     frete_nacional, frete_internacional, cpu_id, escalation_id, data_base, data_gasto)
    select empresa_id, nova, posicao, seq, titulo, pq_doc, pq_item, area, subarea, ativo, descricao,
           unidade, quantidade, provisao, hh, pacote, tipo, natureza, moeda, preco, bdi_id, origem, extras, tributos_ligados,
           frete_nacional, frete_internacional, cpu_id, escalation_id, data_base, data_gasto
      from itens where revisao_id = atual.id;
  update pxs set atualizado_em = now() where id = px;
  return nova;
end $$;
revoke execute on function public.emitir_revisao(uuid, numeric, jsonb) from public, anon;
grant execute on function public.emitir_revisao(uuid, numeric, jsonb) to authenticated;
