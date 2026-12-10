-- CPU: Composição de Preços Unitários.
-- Uma CPU é um preço unitário que o próprio orçamentista compõe a partir de insumos (material, mão de obra, equipamento…),
-- cada um com coeficiente (consumo por unidade da CPU), preço, moeda e perda. O total da CPU é calculado no site
-- (Σ coeficiente × preço × câmbio × (1 + perda), em R$).
--
-- Escopo igual ao dos demais parâmetros:
--   projeto_id nulo  = padrão da empresa (catálogo de composições da casa; só o Administrador altera);
--   projeto_id certo = CPUs daquele projeto (cópia dos padrões, ajustável; quem edita o projeto altera).
--
-- O item da grade guarda o PREÇO (como sempre) e, opcionalmente, o vínculo com a CPU (cpu_id). O preço é gravado na
-- linha: revisões emitidas continuam congeladas e o motor de cálculo não muda. Atualizar o preço a partir da CPU é uma
-- ação do usuário.

create table public.cpus (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas(id) on delete cascade,
  projeto_id  uuid references public.projetos(id) on delete cascade,
  nome        text not null check (length(trim(nome)) between 1 and 80),
  unidade     text not null default '' check (length(unidade) <= 20),
  observacao  text not null default '' check (length(observacao) <= 500),
  ordem       integer not null default 0,
  criado_em   timestamptz not null default now(),
  unique nulls not distinct (empresa_id, projeto_id, nome)
);
create index on public.cpus (empresa_id, projeto_id);

create trigger projeto_do_parametro before insert or update on public.cpus
  for each row execute function public.checa_projeto_do_parametro();

alter table public.cpus enable row level security;
create policy cpus_ler on public.cpus for select using (
  (projeto_id is null and public.eh_membro(empresa_id)) or (projeto_id is not null and public.pode_ver_projeto(projeto_id)));
create policy cpus_escrever on public.cpus for all
  using ((projeto_id is null and public.eh_admin(empresa_id)) or (projeto_id is not null and public.pode_editar_projeto(projeto_id)))
  with check ((projeto_id is null and public.eh_admin(empresa_id)) or (projeto_id is not null and public.pode_editar_projeto(projeto_id)));
grant select, insert, update, delete on public.cpus to authenticated;

-- Insumos de cada CPU. Coeficiente e preço podem ficar vazios enquanto o usuário preenche (a CPU aparece "incompleta").
create table public.cpu_insumos (
  id          uuid primary key default gen_random_uuid(),
  cpu_id      uuid not null references public.cpus(id) on delete cascade,
  ordem       integer not null default 0,
  tipo        text not null default 'material' check (tipo in ('material', 'mao_de_obra', 'equipamento', 'servico', 'outros')),
  descricao   text not null default '' check (length(descricao) <= 120),
  unidade     text not null default '' check (length(unidade) <= 20),
  coeficiente numeric(20,6) check (coeficiente is null or coeficiente >= 0),   -- consumo por unidade da CPU
  preco       numeric(20,6) check (preco is null or preco >= 0),               -- preço unitário do insumo, na moeda dele
  moeda       text not null default 'BRL',
  perda       numeric(9,6) not null default 0 check (perda >= 0 and perda < 10), -- fração: 0,05 = 5%
  fonte       text not null default '' check (length(fonte) <= 120),           -- de onde veio o preço (cotação, histórico…)
  criado_em   timestamptz not null default now()
);
create index on public.cpu_insumos (cpu_id, ordem);

-- Quem vê / edita os insumos é quem vê / edita a CPU
create or replace function public.pode_ver_cpu(cpu uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.cpus c where c.id = cpu
                   and ((c.projeto_id is null and public.eh_membro(c.empresa_id)) or (c.projeto_id is not null and public.pode_ver_projeto(c.projeto_id))));
$$;
create or replace function public.pode_editar_cpu(cpu uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.cpus c where c.id = cpu
                   and ((c.projeto_id is null and public.eh_admin(c.empresa_id)) or (c.projeto_id is not null and public.pode_editar_projeto(c.projeto_id))));
$$;
revoke execute on function public.pode_ver_cpu(uuid), public.pode_editar_cpu(uuid) from public, anon;
grant execute on function public.pode_ver_cpu(uuid), public.pode_editar_cpu(uuid) to authenticated;

alter table public.cpu_insumos enable row level security;
create policy cpu_insumos_ler on public.cpu_insumos for select using (public.pode_ver_cpu(cpu_id));
create policy cpu_insumos_escrever on public.cpu_insumos for all
  using (public.pode_editar_cpu(cpu_id)) with check (public.pode_editar_cpu(cpu_id));
grant select, insert, update, delete on public.cpu_insumos to authenticated;

-- CPU escolhida em cada item (sem chave estrangeira: excluir uma CPU não pode alterar revisões emitidas; o preço fica gravado)
alter table public.itens add column cpu_id uuid;

create or replace function public.checa_cpu_do_item()
returns trigger language plpgsql as $$
declare e uuid;
begin
  -- CPU de outra empresa: recusa; CPU que não existe mais (excluída): o item fica sem vínculo (o preço continua gravado)
  if new.cpu_id is not null then
    select empresa_id into e from public.cpus where id = new.cpu_id;
    if not found then new.cpu_id := null;
    elsif e <> new.empresa_id then raise exception 'CPU inválida para este item';
    end if;
  end if;
  return new;
end $$;
create trigger cpu_do_item before insert or update on public.itens
  for each row execute function public.checa_cpu_do_item();

-- Emitir revisão copia também a CPU escolhida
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
                     frete_nacional, frete_internacional, cpu_id)
    select empresa_id, nova, posicao, seq, titulo, pq_doc, pq_item, area, subarea, ativo, descricao,
           unidade, quantidade, provisao, hh, pacote, tipo, natureza, moeda, preco, bdi_id, origem, extras, tributos_ligados,
           frete_nacional, frete_internacional, cpu_id
      from itens where revisao_id = atual.id;
  update pxs set atualizado_em = now() where id = px;
  return nova;
end $$;

-- Copiar parâmetros: agora também as CPUs (com os insumos). CPUs de mesmo nome são atualizadas no lugar (o id é mantido,
-- para não soltar o vínculo dos itens) e os insumos delas são substituídos pelos da origem.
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
  if 'maturidade' = any(partes) and origem is not null then
    update projetos d set fase = o.fase, classe = o.classe from projetos o where d.id = destino and o.id = origem;
  end if;
end $$;

-- Todo projeto novo nasce com a sua cópia dos padrões da empresa (moedas, tributos, fretes, BDIs e CPUs)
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
  return new;
end $$;

-- Coluna "CPU": no modelo Mapa Padrão e nos Mapas que já têm Preço unit. (junto da Origem do preço)
update public.modelos set colunas = colunas || array['cpu']
 where empresa_id is null and nome = 'Mapa Padrão' and not ('cpu' = any(colunas));
update public.pxs set colunas = colunas || array['cpu']
 where 'preco' = any(colunas) and not ('cpu' = any(colunas));
