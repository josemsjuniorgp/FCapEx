-- Escalation: reajuste de preços no tempo.
-- Escalation é a parcela do orçamento que prevê o aumento dos preços entre a DATA-BASE do preço (quando foi cotado) e a DATA
-- PREVISTA DO GASTO (quando o dinheiro será pago). É mostrada à parte do custo-base. A conta é feita no site:
--   fator = (1 + taxa ao ano) ^ anos entre as datas (anos = dias / 365,25; data do gasto antes da data-base = 0 ano)
--   escalation (R$) = Total geral da linha × (fator − 1)   (BDI, frete e tributos acompanham proporcionalmente)
--
-- Taxas: mesmo escopo dos demais parâmetros (projeto_id nulo = padrão da empresa, só o Administrador altera;
-- projeto_id certo = cópia do projeto, ajustável por quem edita o projeto).
-- Cada linha do Mapa escolhe uma taxa (escalation_id, sem chave estrangeira: excluir a taxa não altera revisões emitidas)
-- e pode ter as próprias datas; as datas padrão do Mapa ficam em pxs.data_base / pxs.data_gasto.

create table public.escalations (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas(id) on delete cascade,
  projeto_id  uuid references public.projetos(id) on delete cascade,
  nome        text not null check (length(trim(nome)) between 1 and 80),
  taxa        numeric(9,6) not null check (taxa >= -0.5 and taxa < 5),   -- fração ao ano: 0,05 = 5% a.a.
  observacao  text not null default '' check (length(observacao) <= 300),
  ordem       integer not null default 0,
  criado_em   timestamptz not null default now(),
  unique nulls not distinct (empresa_id, projeto_id, nome)
);
create index on public.escalations (empresa_id, projeto_id);

create trigger projeto_do_parametro before insert or update on public.escalations
  for each row execute function public.checa_projeto_do_parametro();

alter table public.escalations enable row level security;
create policy escalations_ler on public.escalations for select using (
  (projeto_id is null and public.eh_membro(empresa_id)) or (projeto_id is not null and public.pode_ver_projeto(projeto_id)));
create policy escalations_escrever on public.escalations for all
  using ((projeto_id is null and public.eh_admin(empresa_id)) or (projeto_id is not null and public.pode_editar_projeto(projeto_id)))
  with check ((projeto_id is null and public.eh_admin(empresa_id)) or (projeto_id is not null and public.pode_editar_projeto(projeto_id)));
grant select, insert, update, delete on public.escalations to authenticated;

-- Escalation e datas em cada item
alter table public.itens add column escalation_id uuid, add column data_base date, add column data_gasto date;

create or replace function public.checa_escalation_do_item()
returns trigger language plpgsql as $$
declare e uuid;
begin
  -- taxa de outra empresa: recusa; taxa que não existe mais (excluída): a linha fica sem taxa
  if new.escalation_id is not null then
    select empresa_id into e from public.escalations where id = new.escalation_id;
    if not found then new.escalation_id := null;
    elsif e <> new.empresa_id then raise exception 'Taxa de escalation inválida para este item';
    end if;
  end if;
  return new;
end $$;
create trigger escalation_do_item before insert or update on public.itens
  for each row execute function public.checa_escalation_do_item();

-- Datas padrão do Mapa (usadas pelas linhas que não têm data própria)
alter table public.pxs add column data_base date, add column data_gasto date;

-- Emitir revisão copia também a taxa e as datas das linhas
create or replace function public.emitir_revisao(px uuid, total_geral numeric)
returns uuid language plpgsql set search_path = public as $$
declare emp uuid; atual revisoes%rowtype; nova uuid;
begin
  select empresa_id into emp from pxs where id = px;
  if emp is null or not public.pode_editar_projeto(public.projeto_do_px(px)) then raise exception 'Sem permissão'; end if;
  select * into atual from revisoes where px_id = px and emitida_em is null for update;
  if not found then raise exception 'PX sem revisão em edição'; end if;
  update revisoes set emitida_em = now(), total = total_geral, bdis_congelados = public.bdis_da_revisao(atual.id) where id = atual.id;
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

-- Copiar parâmetros: agora também as taxas de escalation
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
    insert into moedas (empresa_id, projeto_id, codigo, nome, simbolo, cambio_brl)
      select emp, destino, m.codigo, m.nome, m.simbolo, m.cambio_brl from moedas m
       where m.empresa_id = emp and m.projeto_id is not distinct from origem
    on conflict (empresa_id, projeto_id, codigo) do update set nome = excluded.nome, simbolo = excluded.simbolo, cambio_brl = excluded.cambio_brl;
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
  if 'cpus' = any(partes) then
    insert into cpus (empresa_id, projeto_id, nome, unidade, observacao, ordem)
      select emp, destino, c.nome, c.unidade, c.observacao, c.ordem from cpus c
       where c.empresa_id = emp and c.projeto_id is not distinct from origem
    on conflict (empresa_id, projeto_id, nome) do update set unidade = excluded.unidade, observacao = excluded.observacao, ordem = excluded.ordem;
    delete from cpu_insumos i using cpus d, cpus o
     where i.cpu_id = d.id and d.empresa_id = emp and d.projeto_id = destino
       and o.empresa_id = emp and o.projeto_id is not distinct from origem and o.nome = d.nome;
    insert into cpu_insumos (cpu_id, ordem, tipo, descricao, unidade, coeficiente, preco, moeda, perda, fonte)
      select d.id, i.ordem, i.tipo, i.descricao, i.unidade, i.coeficiente, i.preco, i.moeda, i.perda, i.fonte
        from cpus o
        join cpu_insumos i on i.cpu_id = o.id
        join cpus d on d.empresa_id = emp and d.projeto_id = destino and d.nome = o.nome
       where o.empresa_id = emp and o.projeto_id is not distinct from origem;
  end if;
  if 'escalations' = any(partes) then
    insert into escalations (empresa_id, projeto_id, nome, taxa, observacao, ordem)
      select emp, destino, e.nome, e.taxa, e.observacao, e.ordem from escalations e
       where e.empresa_id = emp and e.projeto_id is not distinct from origem
    on conflict (empresa_id, projeto_id, nome) do update set taxa = excluded.taxa, observacao = excluded.observacao, ordem = excluded.ordem;
  end if;
  if 'maturidade' = any(partes) and origem is not null then
    update projetos d set fase = o.fase, classe = o.classe from projetos o where d.id = destino and o.id = origem;
  end if;
end $$;

-- Todo projeto novo nasce com a sua cópia dos padrões da empresa (moedas, tributos, fretes, BDIs, CPUs e taxas de escalation)
create or replace function public.projeto_recebe_padroes()
returns trigger language plpgsql security definer set search_path = public as $$
declare emp uuid := new.empresa_id;
begin
  insert into moedas (empresa_id, projeto_id, codigo, nome, simbolo, cambio_brl)
    select emp, new.id, codigo, nome, simbolo, cambio_brl from moedas where empresa_id = emp and projeto_id is null;
  insert into tributos (empresa_id, projeto_id, nome, aliquota, aplica_fornecimento, aplica_servico, aplica_nacional, aplica_importado, ordem)
    select emp, new.id, nome, aliquota, aplica_fornecimento, aplica_servico, aplica_nacional, aplica_importado, ordem from tributos where empresa_id = emp and projeto_id is null;
  insert into fretes (empresa_id, projeto_id, tipo, nome, local, criterio, valor, moeda, ordem)
    select emp, new.id, tipo, nome, local, criterio, valor, moeda, ordem from fretes where empresa_id = emp and projeto_id is null;
  insert into bdis (empresa_id, projeto_id, nome, administracao, seguros, garantias, riscos, financeiras, lucro, extras)
    select emp, new.id, nome, administracao, seguros, garantias, riscos, financeiras, lucro, extras from bdis where empresa_id = emp and projeto_id is null;
  insert into cpus (empresa_id, projeto_id, nome, unidade, observacao, ordem)
    select emp, new.id, nome, unidade, observacao, ordem from cpus where empresa_id = emp and projeto_id is null;
  insert into cpu_insumos (cpu_id, ordem, tipo, descricao, unidade, coeficiente, preco, moeda, perda, fonte)
    select d.id, i.ordem, i.tipo, i.descricao, i.unidade, i.coeficiente, i.preco, i.moeda, i.perda, i.fonte
      from cpus o
      join cpu_insumos i on i.cpu_id = o.id
      join cpus d on d.empresa_id = emp and d.projeto_id = new.id and d.nome = o.nome
     where o.empresa_id = emp and o.projeto_id is null;
  insert into escalations (empresa_id, projeto_id, nome, taxa, observacao, ordem)
    select emp, new.id, nome, taxa, observacao, ordem from escalations where empresa_id = emp and projeto_id is null;
  return new;
end $$;

-- Colunas do escalation: no modelo Mapa Padrão e nos Mapas que já têm Preço unit.
update public.modelos set colunas = colunas || array['esc', 'dbase', 'dgasto', 'escv', 'totesc']
 where empresa_id is null and nome = 'Mapa Padrão' and not ('esc' = any(colunas));
update public.pxs set colunas = colunas || array['esc', 'dbase', 'dgasto', 'escv', 'totesc']
 where 'preco' = any(colunas) and not ('esc' = any(colunas));
