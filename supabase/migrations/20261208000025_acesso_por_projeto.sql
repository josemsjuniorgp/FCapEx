-- Acesso por projeto (plano Empresa): cada pessoa tem um papel em CADA projeto onde atua e só vê esses projetos.
--
-- Como funciona:
--   * Administrador: vê todos os projetos e é administrador em todos (não pode ser restringido).
--   * Quem já estava na equipe continua vendo tudo ("acesso_total"), com o papel que já tinha.
--   * Pessoa nova convidada em empresa com o recurso (planos Empresa e Sem limites) entra SEM nenhum projeto:
--     o administrador marca os projetos e o papel em cada um (tabela membros_projetos).
--   * Planos Grátis e Individual não têm esse recurso: todos veem tudo, como antes.
--   * Quem cria um projeto passa a ter acesso a ele (como Orçamentista).
--   * O papel na empresa (membros.papel) continua valendo para o que é da empresa toda (Biblioteca, modelos,
--     criar projetos); dentro de um projeto vale o papel do projeto.
--   * Quem tem acesso restrito não vê a Carteira de Investimentos (ela reúne números de todos os projetos)
--     e só vê os clientes dos projetos liberados.
-- Retirar o acesso nunca apaga dados: a pessoa só deixa de ver o projeto.

-- ---------------------------------------------------------------
-- Estrutura
-- ---------------------------------------------------------------
alter table public.projetos add constraint projetos_id_empresa_key unique (id, empresa_id);

alter table public.membros add column acesso_total boolean not null default false;
update public.membros set acesso_total = true;                    -- quem já está na equipe continua vendo tudo

-- Empresa nova no plano sem o recurso, ou administrador: acesso total. Quem vira administrador também fica com acesso total
-- (se for rebaixado depois, não perde o acesso de repente).
create or replace function public.membro_acesso_padrao()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.papel = 'admin' then
    new.acesso_total := true;
  elsif not new.acesso_total and exists (select 1 from public.empresas where id = new.empresa_id and plano not in ('empresa', 'ilimitado')) then
    new.acesso_total := true;
  end if;
  return new;
end $$;
create trigger membro_acesso_padrao_ins before insert on public.membros for each row execute function public.membro_acesso_padrao();
create trigger membro_acesso_padrao_upd before update of papel on public.membros for each row
  when (new.papel = 'admin') execute function public.membro_acesso_padrao();

create table public.membros_projetos (
  empresa_id  uuid not null,
  usuario_id  uuid not null,
  projeto_id  uuid not null,
  papel       public.papel not null default 'leitura' check (papel <> 'admin'),   -- administrador é papel da empresa, não de projeto
  criado_em   timestamptz not null default now(),
  primary key (usuario_id, projeto_id),
  foreign key (empresa_id, usuario_id) references public.membros (empresa_id, usuario_id) on delete cascade,
  foreign key (projeto_id, empresa_id) references public.projetos (id, empresa_id) on delete cascade
);
create index on public.membros_projetos (projeto_id);
create index on public.membros_projetos (empresa_id);
alter table public.membros_projetos enable row level security;
-- ler: a própria pessoa vê o seu acesso; o administrador vê o de todos. Gravar só pelas funções abaixo.
create policy mp_ler on public.membros_projetos for select using (usuario_id = auth.uid() or public.eh_admin(empresa_id));
revoke all on public.membros_projetos from anon, authenticated;
grant select on public.membros_projetos to authenticated;

-- ---------------------------------------------------------------
-- Funções de acesso (security definer: leem membros/projetos sem recursão de RLS)
-- ---------------------------------------------------------------

-- Vê a empresa toda? (administrador ou acesso total)
create or replace function public.eh_membro_total(emp uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros
                  where empresa_id = emp and usuario_id = auth.uid() and (papel = 'admin' or acesso_total));
$$;

-- Papel de quem consulta DENTRO do projeto; nulo = sem acesso ao projeto.
create or replace function public.papel_no_projeto(proj uuid)
returns public.papel language sql stable security definer set search_path = public as $$
  select case when m.papel = 'admin' then 'admin'::public.papel
              when m.acesso_total then m.papel
              else mp.papel end
    from public.projetos p
    join public.membros m on m.empresa_id = p.empresa_id and m.usuario_id = auth.uid()
    left join public.membros_projetos mp on mp.projeto_id = p.id and mp.usuario_id = m.usuario_id
   where p.id = proj;
$$;
-- Variante que não consulta a tabela de projetos (usada na própria política de leitura de projetos, que também vale
-- para a linha recém-inserida num insert ... returning): a empresa vem da própria linha.
create or replace function public.pode_ver_projeto_da_empresa(proj uuid, emp uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros m
                   left join public.membros_projetos mp on mp.projeto_id = proj and mp.usuario_id = m.usuario_id
                  where m.empresa_id = emp and m.usuario_id = auth.uid()
                    and (m.papel = 'admin' or m.acesso_total or mp.usuario_id is not null));
$$;
create or replace function public.pode_ver_projeto(proj uuid)
returns boolean language sql stable as $$ select public.papel_no_projeto(proj) is not null; $$;
create or replace function public.pode_editar_projeto(proj uuid)
returns boolean language sql stable as $$ select coalesce(public.papel_no_projeto(proj) in ('admin', 'orcamentista'), false); $$;

-- Edita em algum lugar da empresa? (para criar Mapas: o contador de códigos é da empresa)
create or replace function public.pode_editar_algum_projeto(emp uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros m
                  where m.empresa_id = emp and m.usuario_id = auth.uid()
                    and (m.papel in ('admin', 'orcamentista')
                         or exists (select 1 from public.membros_projetos mp
                                     where mp.usuario_id = m.usuario_id and mp.empresa_id = emp and mp.papel = 'orcamentista')));
$$;

-- Projeto de um Mapa, de uma revisão, de um estudo, de um orçamento de OpEx
create or replace function public.projeto_do_px(px uuid)
returns uuid language sql stable security definer set search_path = public as $$ select projeto_id from public.pxs where id = px; $$;
create or replace function public.projeto_da_revisao(rev uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select x.projeto_id from public.revisoes r join public.pxs x on x.id = r.px_id where r.id = rev;
$$;
create or replace function public.projeto_do_estudo(est uuid)
returns uuid language sql stable security definer set search_path = public as $$ select projeto_id from public.estudos where id = est; $$;
create or replace function public.projeto_do_orcamento(orc uuid)
returns uuid language sql stable security definer set search_path = public as $$ select projeto_id from public.opex_orcamentos where id = orc; $$;

-- Cliente: quem tem acesso restrito só vê os clientes dos seus projetos
create or replace function public.pode_ver_cliente(cli uuid, emp uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.eh_membro_total(emp)
      or exists (select 1 from public.projetos p where p.cliente_id = cli and public.pode_ver_projeto(p.id));
$$;

-- A Carteira reúne números de todos os projetos: só Administrador e Gerência com acesso total
create or replace function public.pode_ver_carteira(emp uuid)
returns boolean language sql stable as $$
  select public.tem_papel(emp, array['admin', 'gerencia']::public.papel[]) and public.eh_membro_total(emp);
$$;

-- ---------------------------------------------------------------
-- Políticas de acesso (substituem as de "membro da empresa")
-- ---------------------------------------------------------------

-- Clientes
drop policy clientes_ler on public.clientes;
create policy clientes_ler on public.clientes for select using (public.pode_ver_cliente(id, empresa_id));

-- Projetos: criar = papel da empresa (admin/orçamentista); ver e alterar = papel no projeto
drop policy projetos_ler on public.projetos;
drop policy projetos_escrever on public.projetos;
create policy projetos_ler on public.projetos for select using (public.pode_ver_projeto_da_empresa(id, empresa_id));
create policy projetos_inserir on public.projetos for insert with check (public.pode_editar(empresa_id));
create policy projetos_alterar on public.projetos for update using (public.pode_editar_projeto(id)) with check (public.pode_editar_projeto(id));
create policy projetos_excluir on public.projetos for delete using (public.pode_editar_projeto(id));

-- Quem cria o projeto passa a ter acesso a ele (como Orçamentista), se o acesso dele é restrito
create or replace function public.projeto_dono()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and exists (select 1 from public.membros
        where empresa_id = new.empresa_id and usuario_id = auth.uid() and papel <> 'admin' and not acesso_total) then
    insert into public.membros_projetos (empresa_id, usuario_id, projeto_id, papel)
      values (new.empresa_id, auth.uid(), new.id, 'orcamentista') on conflict do nothing;
  end if;
  return null;
end $$;
create trigger projeto_dono after insert on public.projetos for each row execute function public.projeto_dono();

-- Mapas, revisões e itens (a leitura segue a cadeia item → revisão → Mapa → projeto, em bloco; a escrita confere o papel)
drop policy pxs_ler on public.pxs;
drop policy pxs_escrever on public.pxs;
create policy pxs_ler on public.pxs for select using (public.pode_ver_projeto(projeto_id));
create policy pxs_escrever on public.pxs for all using (public.pode_editar_projeto(projeto_id)) with check (public.pode_editar_projeto(projeto_id));

drop policy revisoes_ler on public.revisoes;
drop policy revisoes_escrever on public.revisoes;
create policy revisoes_ler on public.revisoes for select using (exists (select 1 from public.pxs x where x.id = revisoes.px_id));
create policy revisoes_escrever on public.revisoes for all
  using (public.pode_editar_projeto(public.projeto_do_px(px_id))) with check (public.pode_editar_projeto(public.projeto_do_px(px_id)));

drop policy itens_ler on public.itens;
drop policy itens_escrever on public.itens;
create policy itens_ler on public.itens for select using (exists (select 1 from public.revisoes r where r.id = itens.revisao_id));
create policy itens_escrever on public.itens for all
  using (public.pode_editar_projeto(public.projeto_da_revisao(revisao_id))) with check (public.pode_editar_projeto(public.projeto_da_revisao(revisao_id)));

-- Estudos de viabilidade
drop policy estudos_ler on public.estudos;
drop policy estudos_escrever on public.estudos;
create policy estudos_ler on public.estudos for select using (public.pode_ver_projeto(projeto_id));
create policy estudos_escrever on public.estudos for all using (public.pode_editar_projeto(projeto_id)) with check (public.pode_editar_projeto(projeto_id));
drop policy estudo_linhas_ler on public.estudo_linhas;
drop policy estudo_linhas_escrever on public.estudo_linhas;
create policy estudo_linhas_ler on public.estudo_linhas for select using (exists (select 1 from public.estudos e where e.id = estudo_linhas.estudo_id));
create policy estudo_linhas_escrever on public.estudo_linhas for all
  using (public.pode_editar_projeto(public.projeto_do_estudo(estudo_id))) with check (public.pode_editar_projeto(public.projeto_do_estudo(estudo_id)));

-- OpEx
drop policy opex_orcamentos_ler on public.opex_orcamentos;
drop policy opex_orcamentos_escrever on public.opex_orcamentos;
create policy opex_orcamentos_ler on public.opex_orcamentos for select using (public.pode_ver_projeto(projeto_id));
create policy opex_orcamentos_escrever on public.opex_orcamentos for all using (public.pode_editar_projeto(projeto_id)) with check (public.pode_editar_projeto(projeto_id));
drop policy opex_linhas_ler on public.opex_linhas;
drop policy opex_linhas_escrever on public.opex_linhas;
create policy opex_linhas_ler on public.opex_linhas for select using (exists (select 1 from public.opex_orcamentos o where o.id = opex_linhas.orcamento_id));
create policy opex_linhas_escrever on public.opex_linhas for all
  using (public.pode_editar_projeto(public.projeto_do_orcamento(orcamento_id))) with check (public.pode_editar_projeto(public.projeto_do_orcamento(orcamento_id)));

-- Cronograma
drop policy cronograma_itens_ler on public.cronograma_itens;
drop policy cronograma_itens_escrever on public.cronograma_itens;
create policy cronograma_itens_ler on public.cronograma_itens for select using (public.pode_ver_projeto(projeto_id));
create policy cronograma_itens_escrever on public.cronograma_itens for all using (public.pode_editar_projeto(projeto_id)) with check (public.pode_editar_projeto(projeto_id));
drop policy cronograma_deps_ler on public.cronograma_deps;
drop policy cronograma_deps_escrever on public.cronograma_deps;
create policy cronograma_deps_ler on public.cronograma_deps for select using (public.pode_ver_projeto(projeto_id));
create policy cronograma_deps_escrever on public.cronograma_deps for all using (public.pode_editar_projeto(projeto_id)) with check (public.pode_editar_projeto(projeto_id));

-- Parâmetros do projeto (câmbio, tributos, fretes, BDIs). Linhas sem projeto = padrão da empresa: todos leem, só o administrador altera.
do $$
declare t text; quem_padrao text;
begin
  foreach t in array array['moedas', 'tributos', 'fretes', 'bdis'] loop
    -- padrão da empresa (sem projeto): moedas, tributos e fretes só o Administrador; BDIs também o Orçamentista (como já era)
    quem_padrao := case when t = 'bdis' then 'public.pode_editar(empresa_id)' else 'public.eh_admin(empresa_id)' end;
    execute format('drop policy %I on public.%I', t || '_ler', t);
    execute format('drop policy %I on public.%I', t || '_escrever', t);
    execute format($p$create policy %I on public.%I for select using (
      (projeto_id is null and public.eh_membro(empresa_id)) or (projeto_id is not null and public.pode_ver_projeto(projeto_id)))$p$, t || '_ler', t);
    execute format($p$create policy %I on public.%I for all
      using ((projeto_id is null and %s) or (projeto_id is not null and public.pode_editar_projeto(projeto_id)))
      with check ((projeto_id is null and %s) or (projeto_id is not null and public.pode_editar_projeto(projeto_id)))$p$, t || '_escrever', t, quem_padrao, quem_padrao);
  end loop;
end $$;

-- ---------------------------------------------------------------
-- Funções de negócio: a permissão passa a ser a do projeto
-- ---------------------------------------------------------------

create or replace function public.proximo_px_seq(emp uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.pode_editar_algum_projeto(emp) then raise exception 'Sem permissão'; end if;
  update empresas set px_seq = px_seq + 1 where id = emp returning px_seq into n;
  return n;
end $$;

create or replace function public.criar_px(projeto uuid, nome text, modelo_nome text, colunas text[], observacoes text default ''::text, campos jsonb default '{}'::jsonb, codigo_manual text default null::text)
returns uuid language plpgsql set search_path = public as $$
declare emp uuid; n integer; nova uuid; cod text; padrao text;
begin
  select empresa_id into emp from projetos where id = projeto;
  if emp is null or not public.pode_editar_projeto(projeto) then raise exception 'Sem permissão para criar PX neste projeto'; end if;
  if nullif(trim(codigo_manual), '') is not null then
    cod := trim(codigo_manual);
    if length(cod) > 250 then raise exception 'O código pode ter no máximo 250 caracteres'; end if;
  else
    select padrao_codigo into padrao from empresas where id = emp;
    n := public.proximo_px_seq(emp);
    cod := public.montar_codigo_px(padrao, n, coalesce(campos, '{}'::jsonb));
  end if;
  if exists (select 1 from pxs where empresa_id = emp and codigo = cod) then
    raise exception 'Já existe uma PX com o código %', cod;
  end if;
  insert into pxs (empresa_id, projeto_id, codigo, nome, modelo_nome, colunas, observacoes)
    values (emp, projeto, cod, nome, modelo_nome, colunas, coalesce(observacoes, ''))
    returning id into nova;
  insert into revisoes (empresa_id, px_id, numero) values (emp, nova, 0);
  return nova;
end $$;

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
                     frete_nacional, frete_internacional)
    select empresa_id, nova, posicao, seq, titulo, pq_doc, pq_item, area, subarea, ativo, descricao,
           unidade, quantidade, provisao, hh, pacote, tipo, natureza, moeda, preco, bdi_id, origem, extras, tributos_ligados,
           frete_nacional, frete_internacional
      from itens where revisao_id = atual.id;
  update pxs set atualizado_em = now() where id = px;
  return nova;
end $$;

-- Copiar parâmetros: precisa editar o destino e ver a origem (origem nula = padrão da empresa, que todos leem)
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
  if 'maturidade' = any(partes) and origem is not null then
    update projetos d set fase = o.fase, classe = o.classe from projetos o where d.id = destino and o.id = origem;
  end if;
end $$;

-- ---------------------------------------------------------------
-- Administração do acesso da equipe
-- ---------------------------------------------------------------

-- Define se a pessoa vê todos os projetos ou só alguns (e o papel dela em cada um). Só o administrador.
-- A lista é reescrita por inteiro; retirar o acesso nunca apaga dados do projeto.
create or replace function public.definir_acesso_equipe(emp uuid, usuario uuid, total boolean, projetos jsonb default '[]'::jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare it jsonb; pid uuid; pap public.papel;
begin
  if not public.eh_admin(emp) then raise exception 'Só o administrador define o acesso da equipe'; end if;
  perform 1 from membros where empresa_id = emp and usuario_id = usuario and papel <> 'admin';
  if not found then raise exception 'Pessoa não encontrada na equipe (administradores sempre veem todos os projetos)'; end if;
  if not total and exists (select 1 from empresas where id = emp and plano not in ('empresa', 'ilimitado')) then
    raise exception 'LIMITE_PLANO: O acesso por projeto está disponível no plano Empresa.';
  end if;
  update membros set acesso_total = total where empresa_id = emp and usuario_id = usuario;
  delete from membros_projetos where empresa_id = emp and usuario_id = usuario;
  if not total then
    for it in select * from jsonb_array_elements(coalesce(projetos, '[]'::jsonb)) loop
      pid := (it ->> 'projeto_id')::uuid; pap := (it ->> 'papel')::public.papel;
      if pap = 'admin' then raise exception 'O papel Administrador vale para a empresa toda, não para um projeto'; end if;
      if not exists (select 1 from projetos where id = pid and empresa_id = emp) then raise exception 'Projeto inválido'; end if;
      insert into membros_projetos (empresa_id, usuario_id, projeto_id, papel) values (emp, usuario, pid, pap)
        on conflict (usuario_id, projeto_id) do update set papel = excluded.papel;
    end loop;
  end if;
end $$;
revoke execute on function public.definir_acesso_equipe(uuid, uuid, boolean, jsonb) from public, anon;
grant execute on function public.definir_acesso_equipe(uuid, uuid, boolean, jsonb) to authenticated;

-- Lista da equipe: agora diz também se a pessoa vê todos os projetos
drop function public.listar_membros(uuid);
create or replace function public.listar_membros(emp uuid)
returns table (usuario_id uuid, email text, papel public.papel, pendente boolean, criado_em timestamptz, acesso_total boolean)
language sql stable security definer set search_path = public as $$
  select m.usuario_id, u.email::text, m.papel, u.last_sign_in_at is null, m.criado_em, m.acesso_total
    from public.membros m join auth.users u on u.id = m.usuario_id
   where m.empresa_id = emp and public.eh_membro(emp)
   order by m.criado_em;
$$;
