-- Escalation, fase 2 (E6): câmbio projetado por ano.
-- Cada moeda estrangeira pode ter o câmbio previsto para cada ano ({"2027": 5.90, "2028": 6.20}). Na linha do Mapa em moeda estrangeira,
-- o EFEITO CAMBIAL é mostrado à parte do escalation: Total geral × fator do escalation × (câmbio do ano do gasto ÷ câmbio atual − 1).
-- Ano sem previsão usa a do último ano anterior que tem; antes do primeiro ano previsto, vale o câmbio atual (sem efeito). A conta é feita no site.
-- Cópia (padrão → projeto, entre projetos) e foto da revisão levam a projeção junto com a moeda.
-- Migração só de acréscimo: o site atual continua funcionando antes dela.

alter table public.moedas add column cambio_por_ano jsonb check (cambio_por_ano is null or jsonb_typeof(cambio_por_ano) = 'object');

create or replace function public.checa_cambio_por_ano()
returns trigger language plpgsql as $$
declare k text; v jsonb;
begin
  if new.cambio_por_ano is not null then
    if (select count(*) from jsonb_object_keys(new.cambio_por_ano)) > 120 then raise exception 'Câmbio por ano: no máximo 120 anos'; end if;
    for k, v in select * from jsonb_each(new.cambio_por_ano) loop
      if k !~ '^[0-9]{4}$' or k::int < 1990 or k::int > 2100 then raise exception 'Câmbio por ano: ano inválido (%)', k; end if;
      if jsonb_typeof(v) <> 'number' or (v #>> '{}')::numeric <= 0 or (v #>> '{}')::numeric >= 1000000 then raise exception 'Câmbio por ano: valor inválido para %', k; end if;
    end loop;
    if new.cambio_por_ano = '{}'::jsonb then new.cambio_por_ano := null; end if;
  end if;
  return new;
end $$;
create trigger checa_cambio_por_ano before insert or update on public.moedas
  for each row execute function public.checa_cambio_por_ano();

-- Copiar parâmetros e projeto novo: o câmbio projetado por ano acompanha a moeda
create or replace function public.copiar_parametros(destino uuid, origem uuid, partes text[])
returns void language plpgsql security definer set search_path = public as $$
declare emp uuid; emp_o uuid;
begin
  select empresa_id into emp from projetos where id = destino;
  if emp is null or not public.pode_editar_projeto(destino) then raise exception 'Sem permissão'; end if;
  if origem is not null then
    select empresa_id into emp_o from projetos where id = origem;
    if emp_o is distinct from emp or not public.pode_ver_projeto(origem) then raise exception 'Projeto de origem inválido'; end if;
  end if;

  if 'moedas' = any(partes) then
    insert into moedas (empresa_id, projeto_id, codigo, nome, simbolo, cambio_brl, cambio_por_ano)
      select emp, destino, m.codigo, m.nome, m.simbolo, m.cambio_brl, m.cambio_por_ano from moedas m
       where m.empresa_id = emp and m.projeto_id is not distinct from origem
    on conflict (empresa_id, projeto_id, codigo) do update set nome = excluded.nome, simbolo = excluded.simbolo, cambio_brl = excluded.cambio_brl, cambio_por_ano = excluded.cambio_por_ano;
  end if;
  if 'tributos' = any(partes) then
    insert into tributos (empresa_id, projeto_id, nome, aliquota, aplica_fornecimento, aplica_servico, aplica_nacional, aplica_importado, ordem)
      select emp, destino, t.nome, t.aliquota, t.aplica_fornecimento, t.aplica_servico, t.aplica_nacional, t.aplica_importado, t.ordem from tributos t
       where t.empresa_id = emp and t.projeto_id is not distinct from origem
    on conflict (empresa_id, projeto_id, nome) do update set aliquota = excluded.aliquota, aplica_fornecimento = excluded.aplica_fornecimento,
      aplica_servico = excluded.aplica_servico, aplica_nacional = excluded.aplica_nacional, aplica_importado = excluded.aplica_importado, ordem = excluded.ordem;
  end if;
  if 'fretes' = any(partes) then
    insert into fretes (empresa_id, projeto_id, tipo, nome, local, criterio, valor, moeda, ordem)
      select emp, destino, f.tipo, f.nome, f.local, f.criterio, f.valor, f.moeda, f.ordem from fretes f
       where f.empresa_id = emp and f.projeto_id is not distinct from origem
    on conflict (empresa_id, projeto_id, tipo, nome) do update set local = excluded.local, criterio = excluded.criterio,
      valor = excluded.valor, moeda = excluded.moeda, ordem = excluded.ordem;
  end if;
  if 'bdis' = any(partes) then
    insert into bdis (empresa_id, projeto_id, nome, administracao, seguros, garantias, riscos, financeiras, lucro, extras)
      select emp, destino, b.nome, b.administracao, b.seguros, b.garantias, b.riscos, b.financeiras, b.lucro, b.extras from bdis b
       where b.empresa_id = emp and b.projeto_id is not distinct from origem
    on conflict (empresa_id, projeto_id, nome) do update set administracao = excluded.administracao, seguros = excluded.seguros,
      garantias = excluded.garantias, riscos = excluded.riscos, financeiras = excluded.financeiras, lucro = excluded.lucro, extras = excluded.extras;
  end if;
  if 'escalations' = any(partes) then
    insert into escalations (empresa_id, projeto_id, nome, taxa, observacao, ordem, por_ano, serie)
      select emp, destino, e.nome, e.taxa, e.observacao, e.ordem, e.por_ano, e.serie from escalations e
       where e.empresa_id = emp and e.projeto_id is not distinct from origem
    on conflict (empresa_id, projeto_id, nome) do update set taxa = excluded.taxa, observacao = excluded.observacao, ordem = excluded.ordem,
      por_ano = excluded.por_ano, serie = excluded.serie;
  end if;
  if 'cpus' = any(partes) then
    insert into cpus (empresa_id, projeto_id, nome, unidade, observacao, ordem)
      select emp, destino, c.nome, c.unidade, c.observacao, c.ordem from cpus c
       where c.empresa_id = emp and c.projeto_id is not distinct from origem
    on conflict (empresa_id, projeto_id, nome) do update set unidade = excluded.unidade, observacao = excluded.observacao, ordem = excluded.ordem;
    delete from cpu_insumos i using cpus d, cpus o
     where i.cpu_id = d.id and d.empresa_id = emp and d.projeto_id = destino
       and o.empresa_id = emp and o.projeto_id is not distinct from origem and o.nome = d.nome;
    insert into cpu_insumos (cpu_id, ordem, tipo, descricao, unidade, coeficiente, preco, moeda, perda, fonte, escalation_id)
      select d.id, i.ordem, i.tipo, i.descricao, i.unidade, i.coeficiente, i.preco, i.moeda, i.perda, i.fonte,
             (select de.id from escalations de join escalations oe on oe.nome = de.nome
               where oe.id = i.escalation_id and de.empresa_id = emp and de.projeto_id is not distinct from destino)
        from cpus o
        join cpu_insumos i on i.cpu_id = o.id
        join cpus d on d.empresa_id = emp and d.projeto_id = destino and d.nome = o.nome
       where o.empresa_id = emp and o.projeto_id is not distinct from origem;
  end if;
  if 'maturidade' = any(partes) and origem is not null then
    update projetos d set fase = o.fase, classe = o.classe from projetos o where d.id = destino and o.id = origem;
  end if;
end $$;

-- Todo projeto novo nasce com a sua cópia dos padrões da empresa
create or replace function public.projeto_recebe_padroes()
returns trigger language plpgsql security definer set search_path = public as $$
declare emp uuid := new.empresa_id;
begin
  insert into moedas (empresa_id, projeto_id, codigo, nome, simbolo, cambio_brl, cambio_por_ano)
    select emp, new.id, codigo, nome, simbolo, cambio_brl, cambio_por_ano from moedas where empresa_id = emp and projeto_id is null;
  insert into tributos (empresa_id, projeto_id, nome, aliquota, aplica_fornecimento, aplica_servico, aplica_nacional, aplica_importado, ordem)
    select emp, new.id, nome, aliquota, aplica_fornecimento, aplica_servico, aplica_nacional, aplica_importado, ordem from tributos where empresa_id = emp and projeto_id is null;
  insert into fretes (empresa_id, projeto_id, tipo, nome, local, criterio, valor, moeda, ordem)
    select emp, new.id, tipo, nome, local, criterio, valor, moeda, ordem from fretes where empresa_id = emp and projeto_id is null;
  insert into bdis (empresa_id, projeto_id, nome, administracao, seguros, garantias, riscos, financeiras, lucro, extras)
    select emp, new.id, nome, administracao, seguros, garantias, riscos, financeiras, lucro, extras from bdis where empresa_id = emp and projeto_id is null;
  insert into escalations (empresa_id, projeto_id, nome, taxa, observacao, ordem, por_ano, serie)
    select emp, new.id, nome, taxa, observacao, ordem, por_ano, serie from escalations where empresa_id = emp and projeto_id is null;
  insert into cpus (empresa_id, projeto_id, nome, unidade, observacao, ordem)
    select emp, new.id, nome, unidade, observacao, ordem from cpus where empresa_id = emp and projeto_id is null;
  insert into cpu_insumos (cpu_id, ordem, tipo, descricao, unidade, coeficiente, preco, moeda, perda, fonte, escalation_id)
    select d.id, i.ordem, i.tipo, i.descricao, i.unidade, i.coeficiente, i.preco, i.moeda, i.perda, i.fonte,
           (select de.id from escalations de join escalations oe on oe.nome = de.nome
             where oe.id = i.escalation_id and de.empresa_id = emp and de.projeto_id is not distinct from new.id)
      from cpus o
      join cpu_insumos i on i.cpu_id = o.id
      join cpus d on d.empresa_id = emp and d.projeto_id = new.id and d.nome = o.nome
     where o.empresa_id = emp and o.projeto_id is null;
  return new;
end $$;

-- Foto da revisão: também o câmbio projetado por ano de cada moeda
create or replace function public.parametros_da_revisao(rev uuid)
returns jsonb language sql stable set search_path = public as $$
  with r as (
    select x.projeto_id, x.data_base, x.data_gasto
      from revisoes v join pxs x on x.id = v.px_id where v.id = rev
  )
  select jsonb_build_object(
    'cambio', coalesce((select jsonb_object_agg(m.codigo, m.cambio_brl) from moedas m, r where m.projeto_id = r.projeto_id), '{}'::jsonb),
    'moedas', coalesce((select jsonb_agg(jsonb_build_object('codigo', m.codigo, 'nome', m.nome, 'simbolo', m.simbolo, 'cambio_brl', m.cambio_brl, 'cambio_por_ano', m.cambio_por_ano) order by m.codigo)
                          from moedas m, r where m.projeto_id = r.projeto_id), '[]'::jsonb),
    'tributos', coalesce((select jsonb_agg(to_jsonb(t) - 'empresa_id' - 'projeto_id' - 'criado_em' order by t.ordem, t.criado_em)
                            from tributos t, r where t.projeto_id = r.projeto_id), '[]'::jsonb),
    'fretes', coalesce((select jsonb_agg(to_jsonb(f) - 'empresa_id' - 'projeto_id' - 'criado_em' order by f.ordem, f.criado_em)
                          from fretes f, r where f.projeto_id = r.projeto_id), '[]'::jsonb),
    'escalations', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'nome', e.nome, 'taxa', e.taxa, 'observacao', e.observacao, 'por_ano', e.por_ano, 'serie', e.serie) order by e.ordem, e.nome)
                               from escalations e, r where e.projeto_id = r.projeto_id), '[]'::jsonb),
    'cpus', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'unidade', c.unidade, 'observacao', c.observacao,
                         'insumos', (select coalesce(jsonb_agg(to_jsonb(i) - 'cpu_id' order by i.ordem), '[]'::jsonb) from cpu_insumos i where i.cpu_id = c.id))
                         order by c.ordem, c.nome)
                        from cpus c, r where c.projeto_id = r.projeto_id
                         and c.id in (select cpu_id from itens where revisao_id = rev and cpu_id is not null)), '[]'::jsonb),
    'datas', (select jsonb_build_object('base', r.data_base, 'gasto', r.data_gasto) from r)
  );
$$;
revoke execute on function public.parametros_da_revisao(uuid) from public, anon;
grant execute on function public.parametros_da_revisao(uuid) to authenticated;

-- Coluna "Efeito cambial (R$)" (camv): entra antes do "Total com escalation" no modelo Mapa Padrão, nos modelos e nos Mapas que já têm essa coluna
update public.modelos set colunas = (
    select array_agg(c order by o, s) from (
      select c, o, 0 as s from unnest(colunas) with ordinality t(c, o)
      union all select 'camv', o, -1 from unnest(colunas) with ordinality t(c, o) where c = 'totesc') z)
 where 'totesc' = any(colunas) and not ('camv' = any(colunas));
update public.pxs set colunas = (
    select array_agg(c order by o, s) from (
      select c, o, 0 as s from unnest(colunas) with ordinality t(c, o)
      union all select 'camv', o, -1 from unnest(colunas) with ordinality t(c, o) where c = 'totesc') z)
 where 'totesc' = any(colunas) and not ('camv' = any(colunas));
