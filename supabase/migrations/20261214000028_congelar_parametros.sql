-- Congelar câmbio, tributos, fretes (e taxas de escalation + datas padrão do Mapa) na emissão da revisão.
-- Até aqui só os itens, o total e os BDIs ficavam congelados; uma revisão antiga reaberta era recalculada com o câmbio, os tributos e
-- os fretes de HOJE. Agora a emissão guarda uma foto desses parâmetros em revisoes.parametros_congelados, no mesmo molde dos BDIs.
-- Revisões já emitidas NÃO ganham foto (não há como saber os valores da época): seguem sendo lidas com os valores de hoje, com aviso.
-- É uma migração só de acréscimo (coluna nova + função nova + emitir_revisao grava a foto): o site atual continua funcionando antes dela.

alter table public.revisoes add column parametros_congelados jsonb;

-- Foto dos parâmetros do projeto do Mapa no momento da chamada
create or replace function public.parametros_da_revisao(rev uuid)
returns jsonb language sql stable set search_path = public as $$
  with r as (
    select x.projeto_id, x.data_base, x.data_gasto
      from revisoes v join pxs x on x.id = v.px_id where v.id = rev
  )
  select jsonb_build_object(
    'cambio', coalesce((select jsonb_object_agg(m.codigo, m.cambio_brl) from moedas m, r where m.projeto_id = r.projeto_id), '{}'::jsonb),
    'moedas', coalesce((select jsonb_agg(jsonb_build_object('codigo', m.codigo, 'nome', m.nome, 'simbolo', m.simbolo, 'cambio_brl', m.cambio_brl) order by m.codigo)
                          from moedas m, r where m.projeto_id = r.projeto_id), '[]'::jsonb),
    'tributos', coalesce((select jsonb_agg(to_jsonb(t) - 'empresa_id' - 'projeto_id' - 'criado_em' order by t.ordem, t.criado_em)
                            from tributos t, r where t.projeto_id = r.projeto_id), '[]'::jsonb),
    'fretes', coalesce((select jsonb_agg(to_jsonb(f) - 'empresa_id' - 'projeto_id' - 'criado_em' order by f.ordem, f.criado_em)
                          from fretes f, r where f.projeto_id = r.projeto_id), '[]'::jsonb),
    'escalations', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'nome', e.nome, 'taxa', e.taxa, 'observacao', e.observacao) order by e.ordem, e.nome)
                               from escalations e, r where e.projeto_id = r.projeto_id), '[]'::jsonb),
    'datas', (select jsonb_build_object('base', r.data_base, 'gasto', r.data_gasto) from r)
  );
$$;
revoke execute on function public.parametros_da_revisao(uuid) from public, anon;
grant execute on function public.parametros_da_revisao(uuid) to authenticated;

-- Emitir revisão: além da foto dos BDIs, guarda a foto dos demais parâmetros
create or replace function public.emitir_revisao(px uuid, total_geral numeric)
returns uuid language plpgsql set search_path = public as $$
declare emp uuid; atual revisoes%rowtype; nova uuid;
begin
  select empresa_id into emp from pxs where id = px;
  if emp is null or not public.pode_editar_projeto(public.projeto_do_px(px)) then raise exception 'Sem permissão'; end if;
  select * into atual from revisoes where px_id = px and emitida_em is null for update;
  if not found then raise exception 'PX sem revisão em edição'; end if;
  update revisoes set emitida_em = now(), total = total_geral, bdis_congelados = public.bdis_da_revisao(atual.id),
                      parametros_congelados = public.parametros_da_revisao(atual.id)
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
