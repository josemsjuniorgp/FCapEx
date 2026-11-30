-- Cronograma do projeto: EAP (pacotes, atividades, marcos) + dependências Término → Início com defasagem.
--   projetos.data_partida: dia 0 do cronograma (início da obra)
--   cronograma_itens:      linhas da EAP, em ordem (posicao) e nível (nivel); custo vem de uma área de um Mapa, de um valor ou de nada
--   cronograma_deps:       a atividade só começa depois do término da predecessora (+ defasagem em dias); ciclos são barrados no banco

alter table public.projetos add column data_partida date not null default current_date;

create table public.cronograma_itens (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas(id) on delete cascade,
  projeto_id  uuid not null references public.projetos(id) on delete cascade,
  posicao     double precision not null default 0,
  nivel       smallint not null default 1 check (nivel between 1 and 6),
  tipo        text not null default 'atividade' check (tipo in ('pacote', 'atividade', 'marco')),
  nome        text not null default '' check (length(nome) <= 200),
  duracao     integer not null default 1 check (duracao between 0 and 36500),
  custo_modo  text not null default 'nenhum' check (custo_modo in ('nenhum', 'valor', 'mapa')),
  custo_valor numeric(20,2) check (custo_valor >= 0),
  mapa_id     uuid references public.pxs(id) on delete set null,
  area        text not null default '',
  pct         numeric(7,6) not null default 1 check (pct >= 0 and pct <= 1),
  criado_em   timestamptz not null default now()
);
create index on public.cronograma_itens (projeto_id, posicao);

create table public.cronograma_deps (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null references public.empresas(id) on delete cascade,
  projeto_id     uuid not null references public.projetos(id) on delete cascade,
  atividade_id   uuid not null references public.cronograma_itens(id) on delete cascade,
  predecessora_id uuid not null references public.cronograma_itens(id) on delete cascade,
  defasagem      integer not null default 0 check (defasagem between -3650 and 3650),
  unique (atividade_id, predecessora_id),
  check (atividade_id <> predecessora_id)
);
create index on public.cronograma_deps (projeto_id);

-- Tudo da mesma empresa; dependência entre itens do mesmo projeto; Mapa do custo do mesmo projeto
create or replace function public.checa_cronograma()
returns trigger language plpgsql as $$
declare emp uuid; proj uuid;
begin
  if tg_table_name = 'cronograma_itens' then
    select empresa_id into emp from public.projetos where id = new.projeto_id;
    if emp is null or emp <> new.empresa_id then raise exception 'Registro de outra empresa'; end if;
    if new.mapa_id is not null and not exists (select 1 from public.pxs where id = new.mapa_id and projeto_id = new.projeto_id) then
      raise exception 'O Mapa de Preços do custo precisa ser do mesmo projeto';
    end if;
  else
    select empresa_id into emp from public.projetos where id = new.projeto_id;
    if emp is null or emp <> new.empresa_id then raise exception 'Registro de outra empresa'; end if;
    if (select count(*) from public.cronograma_itens where id in (new.atividade_id, new.predecessora_id) and projeto_id = new.projeto_id) <> 2 then
      raise exception 'A dependência precisa ligar duas linhas do mesmo projeto';
    end if;
    if exists (select 1 from public.cronograma_itens where id in (new.atividade_id, new.predecessora_id) and tipo = 'pacote') then
      raise exception 'Dependências ligam atividades e marcos, não pacotes';
    end if;
    -- sem ciclos: a atividade não pode já ser (direta ou indiretamente) anterior à predecessora
    if exists (
      with recursive anc(id) as (
        select predecessora_id from public.cronograma_deps where atividade_id = new.predecessora_id and id is distinct from new.id
        union
        select d.predecessora_id from public.cronograma_deps d join anc on d.atividade_id = anc.id where d.id is distinct from new.id
      ) select 1 from anc where id = new.atividade_id
    ) then raise exception 'Essa dependência fecharia um círculo'; end if;
  end if;
  return new;
end $$;
create trigger checa before insert or update on public.cronograma_itens for each row execute function public.checa_cronograma();
create trigger checa before insert or update on public.cronograma_deps for each row execute function public.checa_cronograma();

alter table public.cronograma_itens enable row level security;
alter table public.cronograma_deps enable row level security;
create policy cronograma_itens_ler on public.cronograma_itens for select using (public.eh_membro(empresa_id));
create policy cronograma_itens_escrever on public.cronograma_itens for all using (public.pode_editar(empresa_id)) with check (public.pode_editar(empresa_id));
create policy cronograma_deps_ler on public.cronograma_deps for select using (public.eh_membro(empresa_id));
create policy cronograma_deps_escrever on public.cronograma_deps for all using (public.pode_editar(empresa_id)) with check (public.pode_editar(empresa_id));
grant select, insert, update, delete on public.cronograma_itens, public.cronograma_deps to authenticated;
