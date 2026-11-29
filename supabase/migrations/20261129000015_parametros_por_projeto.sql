-- Parâmetros por projeto: moedas/câmbio, tributos, fretes e BDIs passam a ter projeto_id.
--   projeto_id nulo  = "padrão da empresa" (modelo): é o que um projeto novo recebe de cópia.
--   projeto_id certo = parâmetros daquele projeto (independentes do modelo e dos outros projetos).
-- Copiar de outro projeto copia os VALORES (sem vínculo): linhas com o mesmo nome são atualizadas no lugar (mantendo
-- o id, para não quebrar Mapas que já usam o tributo/frete/BDI); as que não existem são criadas.

alter table public.moedas   add column projeto_id uuid references public.projetos(id) on delete cascade;
alter table public.tributos add column projeto_id uuid references public.projetos(id) on delete cascade;
alter table public.fretes   add column projeto_id uuid references public.projetos(id) on delete cascade;
alter table public.bdis     add column projeto_id uuid references public.projetos(id) on delete cascade;

-- moedas: chave própria (a chave composta antiga não admite escopo por projeto)
alter table public.moedas drop constraint moedas_pkey;
alter table public.moedas add column id uuid not null default gen_random_uuid();
alter table public.moedas add primary key (id);
alter table public.moedas add constraint moedas_empresa_id_codigo_key unique nulls not distinct (empresa_id, projeto_id, codigo);

-- nomes das restrições mantidos (as mensagens de erro do site dependem deles)
alter table public.tributos drop constraint tributos_empresa_id_nome_key;
alter table public.tributos add constraint tributos_empresa_id_nome_key unique nulls not distinct (empresa_id, projeto_id, nome);
alter table public.fretes drop constraint fretes_empresa_id_tipo_nome_key;
alter table public.fretes add constraint fretes_empresa_id_tipo_nome_key unique nulls not distinct (empresa_id, projeto_id, tipo, nome);
alter table public.bdis drop constraint bdis_empresa_id_nome_key;
alter table public.bdis add constraint bdis_empresa_id_nome_key unique nulls not distinct (empresa_id, projeto_id, nome);

create index on public.moedas (projeto_id);
create index on public.tributos (projeto_id);
create index on public.fretes (projeto_id);
create index on public.bdis (projeto_id);

-- o projeto precisa ser da mesma empresa
create or replace function public.checa_projeto_do_parametro()
returns trigger language plpgsql as $$
declare emp uuid;
begin
  if new.projeto_id is not null then
    select empresa_id into emp from public.projetos where id = new.projeto_id;
    if emp is null or emp <> new.empresa_id then raise exception 'Projeto de outra empresa'; end if;
  end if;
  return new;
end $$;
create trigger projeto_do_parametro before insert or update on public.moedas   for each row execute function public.checa_projeto_do_parametro();
create trigger projeto_do_parametro before insert or update on public.tributos for each row execute function public.checa_projeto_do_parametro();
create trigger projeto_do_parametro before insert or update on public.fretes   for each row execute function public.checa_projeto_do_parametro();
create trigger projeto_do_parametro before insert or update on public.bdis     for each row execute function public.checa_projeto_do_parametro();

-- Permissões: o padrão da empresa só o administrador altera; os parâmetros de um projeto, quem edita o projeto.
drop policy moedas_admin on public.moedas;
drop policy tributos_admin on public.tributos;
drop policy fretes_admin on public.fretes;
drop policy bdis_escrever on public.bdis;
create policy moedas_escrever on public.moedas for all
  using ((projeto_id is null and public.eh_admin(empresa_id)) or (projeto_id is not null and public.pode_editar(empresa_id)))
  with check ((projeto_id is null and public.eh_admin(empresa_id)) or (projeto_id is not null and public.pode_editar(empresa_id)));
create policy tributos_escrever on public.tributos for all
  using ((projeto_id is null and public.eh_admin(empresa_id)) or (projeto_id is not null and public.pode_editar(empresa_id)))
  with check ((projeto_id is null and public.eh_admin(empresa_id)) or (projeto_id is not null and public.pode_editar(empresa_id)));
create policy fretes_escrever on public.fretes for all
  using ((projeto_id is null and public.eh_admin(empresa_id)) or (projeto_id is not null and public.pode_editar(empresa_id)))
  with check ((projeto_id is null and public.eh_admin(empresa_id)) or (projeto_id is not null and public.pode_editar(empresa_id)));
create policy bdis_escrever on public.bdis for all using (public.pode_editar(empresa_id)) with check (public.pode_editar(empresa_id));

-- A semeadura de tributos usa "on conflict" sem alvo (vale para qualquer restrição de unicidade)
create or replace function public.semear_tributos(emp uuid)
returns void language sql security definer set search_path = public as $$
  insert into tributos (empresa_id, nome, aliquota, aplica_fornecimento, aplica_servico, aplica_nacional, aplica_importado, ordem) values
    (emp, 'II',     0,      true,  false, false, true, 1),
    (emp, 'IPI',    0,      true,  false, true,  true, 2),
    (emp, 'PIS',    0.0165, true,  true,  true,  true, 3),
    (emp, 'COFINS', 0.076,  true,  true,  true,  true, 4),
    (emp, 'ICMS',   0,      true,  false, true,  true, 5),
    (emp, 'ISS',    0.05,   false, true,  true,  true, 6),
    (emp, 'IRRF',   0.15,   false, true,  false, true,  7)
  on conflict do nothing;
$$;
revoke execute on function public.semear_tributos(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------------ cópia entre projetos
-- copiar_parametros(destino, origem, partes): copia VALORES de 'origem' (projeto, ou o padrão da empresa se nulo) para
-- 'destino'. partes ⊆ {'moedas','tributos','fretes','bdis','maturidade'}. Sem vínculo: depois o destino muda o que quiser.
-- Linhas com o mesmo nome (ou código de moeda) são atualizadas no lugar; as que faltam são criadas; nada é apagado.
create or replace function public.copiar_parametros(destino uuid, origem uuid, partes text[])
returns void language plpgsql security definer set search_path = public as $$
declare emp uuid; emp_o uuid;
begin
  select empresa_id into emp from projetos where id = destino;
  if emp is null or not public.pode_editar(emp) then raise exception 'Sem permissão'; end if;
  if origem is not null then
    select empresa_id into emp_o from projetos where id = origem;
    if emp_o is distinct from emp then raise exception 'Projeto de origem inválido'; end if;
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
  if 'maturidade' = any(partes) and origem is not null then
    update projetos d set fase = o.fase, classe = o.classe from projetos o where d.id = destino and o.id = origem;
  end if;
end $$;
revoke execute on function public.copiar_parametros(uuid, uuid, text[]) from public, anon;
grant execute on function public.copiar_parametros(uuid, uuid, text[]) to authenticated;

-- Todo projeto novo nasce com a sua cópia dos padrões da empresa (moedas, tributos, fretes e BDIs)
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
  return new;
end $$;
create trigger projeto_recebe_padroes after insert on public.projetos for each row execute function public.projeto_recebe_padroes();
