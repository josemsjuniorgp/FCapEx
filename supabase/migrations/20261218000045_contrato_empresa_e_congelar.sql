-- Contrato da empresa (plano Empresa com usuários padrão e premium), congelar empresa e avisos por ciclo.
-- Depende das migrações 25, 29, 42, 43 e 44.
--
--   * Contrato: ciclo (mensal/anual), início do plano e as cotas de pessoas: administradores, usuários padrão e usuários premium.
--     No plano Empresa o contrato exige no mínimo 10 usuários somando padrão e premium (o administrador não conta nesse mínimo).
--     Quem define o contrato é só o operador da plataforma (funções abaixo); o navegador não grava nenhuma dessas colunas.
--   * Tipo de usuário (membros.licenca): 'padrao' ou 'premium' (administrador não tem tipo). O banco recusa convite acima da cota de
--     cada tipo. O usuário padrão acessa UM único projeto; o premium acessa quantos projetos o administrador liberar.
--     Empresas sem cotas definidas (sem contrato novo) seguem exatamente como antes.
--   * Congelar: o operador congela uma empresa com pendência. Congelada = somente leitura (nada se grava, nem equipe) e sem download de
--     arquivos da biblioteca. O motivo fica numa tabela que só o operador lê. O operador continua editando.
--   * Avisos de fim de plano: 30, 7 e 1 dia valem para plano anual (e Individual); plano mensal avisa só 7 e 1 dia.

-- ---------------------------------------------------------------
-- Estrutura
-- ---------------------------------------------------------------
alter table public.empresas
  add column ciclo            text check (ciclo in ('mensal', 'anual')),
  add column plano_inicio     timestamptz,
  add column usuarios_admin   integer check (usuarios_admin >= 1),
  add column usuarios_padrao  integer check (usuarios_padrao >= 0),
  add column usuarios_premium integer check (usuarios_premium >= 0),
  add column congelada_em     timestamptz;

alter table public.empresas add constraint empresas_cotas_ok check (
  (usuarios_admin is null and usuarios_padrao is null and usuarios_premium is null)
  or (usuarios_admin is not null and usuarios_padrao is not null and usuarios_premium is not null
      and (plano <> 'empresa' or usuarios_padrao + usuarios_premium >= 10)));

alter table public.membros add column licenca text check (licenca in ('padrao', 'premium'));

-- Motivo do congelamento: só o operador lê (por painel_empresas); o cliente nunca vê o motivo
create table public.empresas_congelamento (
  empresa_id     uuid primary key references public.empresas(id) on delete cascade,
  motivo         text not null default '',
  congelado_por  uuid references auth.users(id) on delete set null,
  congelado_em   timestamptz not null default now()
);
create index on public.empresas_congelamento (congelado_por);
alter table public.empresas_congelamento enable row level security;
revoke all on public.empresas_congelamento from anon, authenticated;
grant select on public.empresas_congelamento to service_role;

-- ---------------------------------------------------------------
-- Congelada? (não vale para o operador, que segue editando)
-- ---------------------------------------------------------------
create or replace function public.empresa_congelada(emp uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select congelada_em is not null from public.empresas where id = emp), false) and not public.eh_operador();
$$;
revoke execute on function public.empresa_congelada(uuid) from public, anon;
grant execute on function public.empresa_congelada(uuid) to authenticated;

-- Somente leitura = plano encerrado OU empresa congelada (o operador não fica)
create or replace function public.empresa_somente_leitura(emp uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (plano_fim is not null and plano_fim <= now()) or congelada_em is not null from public.empresas where id = emp), false)
     and not public.eh_operador();
$$;

-- Trava das gravações: a mensagem diz o motivo (plano encerrado ou empresa congelada)
create or replace function public.bloqueia_plano_encerrado()
returns trigger language plpgsql security definer set search_path = public as $$
declare j jsonb; emp uuid;
begin
  if auth.uid() is not null then
    if tg_op = 'DELETE' then j := to_jsonb(old); else j := to_jsonb(new); end if;
    if tg_table_name = 'cpu_insumos' then
      select c.empresa_id into emp from public.cpus c where c.id = (j->>'cpu_id')::uuid;
    else
      emp := (j->>'empresa_id')::uuid;
    end if;
    if emp is not null and public.empresa_congelada(emp) then
      raise exception 'EMPRESA_CONGELADA: Esta empresa está congelada e só pode ser consultada: nada pode ser alterado nem baixado. Para liberar, escreva para contato@fcapex.com.br.';
    end if;
    if emp is not null and public.empresa_somente_leitura(emp) then
      raise exception 'PLANO_ENCERRADO: O plano desta empresa terminou e o acesso está somente leitura. Você pode consultar e baixar tudo em Excel. Para voltar a editar, renove o plano.';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
revoke execute on function public.bloqueia_plano_encerrado() from public, anon, authenticated;

-- Congelada: a equipe (membros e acessos) e o nome da empresa também não mudam
create or replace function public.bloqueia_congelada()
returns trigger language plpgsql security definer set search_path = public as $$
declare j jsonb; emp uuid;
begin
  if auth.uid() is not null then
    if tg_op = 'DELETE' then j := to_jsonb(old); else j := to_jsonb(new); end if;
    emp := coalesce((j->>'empresa_id')::uuid, case when tg_table_name = 'empresas' then (j->>'id')::uuid end);
    if emp is not null and public.empresa_congelada(emp) then
      raise exception 'EMPRESA_CONGELADA: Esta empresa está congelada e só pode ser consultada: nada pode ser alterado nem baixado. Para liberar, escreva para contato@fcapex.com.br.';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
revoke execute on function public.bloqueia_congelada() from public, anon, authenticated;
create trigger congelada_membros before insert or update or delete on public.membros for each row execute function public.bloqueia_congelada();
create trigger congelada_membros_projetos before insert or update or delete on public.membros_projetos for each row execute function public.bloqueia_congelada();
create trigger congelada_empresa before update on public.empresas for each row execute function public.bloqueia_congelada();

-- Biblioteca: congelada não baixa arquivo (consulta a lista, mas não abre o arquivo)
drop policy if exists biblioteca_ler on storage.objects;
create policy biblioteca_ler on storage.objects for select to authenticated
  using (bucket_id = 'biblioteca' and public.eh_membro(((storage.foldername(name))[1])::uuid)
         and not public.empresa_congelada(((storage.foldername(name))[1])::uuid));

-- ---------------------------------------------------------------
-- Cotas por tipo de usuário
-- ---------------------------------------------------------------

-- Vagas do contrato: usa as cotas quando a empresa tem contrato novo no plano Empresa; senão o limite de antes (usuarios_contratados)
create or replace function public.limites_da_empresa(emp uuid)
returns table (plano text, nome text, max_projetos integer, max_linhas_mapa integer, max_usuarios integer, um_por_papel boolean)
language sql stable security definer set search_path = public as $$
  select e.plano, l.nome, l.max_projetos, l.max_linhas_mapa,
         case when e.plano = 'empresa' then coalesce(e.usuarios_admin + e.usuarios_padrao + e.usuarios_premium, e.usuarios_contratados)
              else l.max_usuarios end,
         l.um_por_papel
    from public.empresas e join public.limites_plano l on l.plano = e.plano
   where e.id = emp;
$$;
revoke execute on function public.limites_da_empresa(uuid) from public, anon, authenticated;

-- Motivo pelo qual NÃO cabe mais uma pessoa com este papel e tipo (nulo = cabe). Só olha as cotas do contrato; os outros limites
-- (total de pessoas, uma pessoa por papel) seguem nos lugares de antes. `fora` = a pessoa que está sendo trocada (não conta contra si mesma).
create or replace function public.motivo_sem_vaga(emp uuid, papel_novo text, licenca_nova text, fora uuid default null)
returns text language plpgsql stable security definer set search_path = public as $$
declare e record; quota integer; usados integer;
begin
  select plano, usuarios_admin, usuarios_padrao, usuarios_premium into e from public.empresas where id = emp;
  if not found or e.plano <> 'empresa' or e.usuarios_padrao is null then return null; end if;
  if papel_novo = 'admin' then
    select count(*) into usados from public.membros where empresa_id = emp and papel = 'admin' and usuario_id is distinct from fora;
    if usados >= e.usuarios_admin then
      return format('O contrato desta empresa inclui %s %s. Para ter mais, fale com o contato.', e.usuarios_admin,
        case when e.usuarios_admin = 1 then 'administrador' else 'administradores' end);
    end if;
    return null;
  end if;
  if licenca_nova is null then return 'Escolha o tipo de usuário: padrão ou premium.'; end if;
  quota := case licenca_nova when 'padrao' then e.usuarios_padrao else e.usuarios_premium end;
  select count(*) into usados from public.membros
   where empresa_id = emp and papel <> 'admin' and licenca = licenca_nova and usuario_id is distinct from fora;
  if usados >= quota then
    return format('Todas as vagas de usuário %s do contrato (%s) estão em uso. Remova alguém desse tipo ou fale com o contato para ampliar o contrato.',
      case licenca_nova when 'padrao' then 'padrão' else 'premium' end, quota);
  end if;
  return null;
end $$;
revoke execute on function public.motivo_sem_vaga(uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.motivo_sem_vaga(uuid, text, text, uuid) to service_role;

-- Pessoas na empresa: além do total e de "uma pessoa por papel" (como antes), confere as cotas por tipo quando há contrato novo
create or replace function public.limite_membros()
returns trigger language plpgsql security definer set search_path = public as $$
declare l record; ctx record; motivo text; cotas boolean;
begin
  -- quem já é membro não ocupa vaga nova (trocar o papel ou reenviar convite)
  if tg_op = 'INSERT' and exists (select 1 from public.membros where empresa_id = new.empresa_id and usuario_id = new.usuario_id) then
    return new;
  end if;
  select * into l from public.limites_da_empresa(new.empresa_id);
  select usuarios_padrao into ctx from public.empresas where id = new.empresa_id;
  cotas := l.plano = 'empresa' and ctx.usuarios_padrao is not null;
  if cotas then
    if new.papel = 'admin' then
      new.licenca := null;
    elsif new.licenca is null and tg_op = 'UPDATE' then
      -- administrador rebaixado: fica premium se houver vaga, senão padrão
      if public.motivo_sem_vaga(new.empresa_id, new.papel::text, 'premium', new.usuario_id) is null then new.licenca := 'premium';
      elsif public.motivo_sem_vaga(new.empresa_id, new.papel::text, 'padrao', new.usuario_id) is null then new.licenca := 'padrao';
      end if;
    end if;
    motivo := public.motivo_sem_vaga(new.empresa_id, new.papel::text, new.licenca, new.usuario_id);
    if motivo is not null then raise exception 'LIMITE_PLANO: %', motivo; end if;
  end if;
  if tg_op = 'INSERT' and l.max_usuarios is not null then
    perform 1 from public.empresas where id = new.empresa_id for update;
    if (select count(*) from public.membros where empresa_id = new.empresa_id) >= l.max_usuarios then
      raise exception 'LIMITE_PLANO: O plano % permite % % na empresa. Para incluir mais pessoas, contrate um plano maior.',
        l.nome, l.max_usuarios, case when l.max_usuarios = 1 then 'usuário' else 'usuários' end;
    end if;
  end if;
  if l.um_por_papel and exists (select 1 from public.membros
        where empresa_id = new.empresa_id and papel = new.papel and usuario_id <> new.usuario_id) then
    raise exception 'LIMITE_PLANO: O plano % permite uma pessoa em cada papel. Já existe alguém com esse papel.', l.nome;
  end if;
  return new;
end $$;
drop trigger limite_membros_upd on public.membros;
create trigger limite_membros_upd before update of papel, licenca on public.membros for each row
  when (old.papel is distinct from new.papel or old.licenca is distinct from new.licenca) execute function public.limite_membros();

-- Usuário padrão: um único projeto
create or replace function public.limite_projeto_padrao()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.membros m join public.empresas e on e.id = m.empresa_id
              where m.empresa_id = new.empresa_id and m.usuario_id = new.usuario_id and m.licenca = 'padrao'
                and e.plano = 'empresa' and e.usuarios_padrao is not null)
     and exists (select 1 from public.membros_projetos where usuario_id = new.usuario_id and projeto_id <> new.projeto_id) then
    raise exception 'LIMITE_PLANO: O usuário padrão acessa um único projeto. Para dar acesso a vários projetos, a pessoa precisa ser usuário premium.';
  end if;
  return new;
end $$;
revoke execute on function public.limite_projeto_padrao() from public, anon, authenticated;
create trigger limite_projeto_padrao before insert on public.membros_projetos for each row execute function public.limite_projeto_padrao();

-- Acesso da equipe: usuário padrão não pode ter "todos os projetos"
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
  if total and exists (select 1 from membros m join empresas e on e.id = m.empresa_id
                        where m.empresa_id = emp and m.usuario_id = usuario and m.licenca = 'padrao'
                          and e.plano = 'empresa' and e.usuarios_padrao is not null) then
    raise exception 'LIMITE_PLANO: O usuário padrão acessa um único projeto. Para dar acesso a todos os projetos, a pessoa precisa ser usuário premium.';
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

-- Antes de convidar (a função de servidor "convidar" chama isto ANTES de mandar o e-mail): motivo se não há vaga, ou nulo.
drop function public.verifica_vaga_equipe(uuid, text, public.papel);
create or replace function public.verifica_vaga_equipe(emp uuid, email_convidado text, papel_convidado public.papel, licenca_convidada text default null)
returns text language plpgsql stable security definer set search_path = public as $$
declare l record; ja uuid; lic_atual text; motivo text;
begin
  select * into l from public.limites_da_empresa(emp);
  select u.id, m.licenca into ja, lic_atual from auth.users u join public.membros m on m.usuario_id = u.id
   where m.empresa_id = emp and lower(u.email) = lower(trim(email_convidado));
  -- quem já está na equipe (reenvio de convite, troca de papel) mantém o tipo que tem
  motivo := public.motivo_sem_vaga(emp, papel_convidado::text, coalesce(licenca_convidada, lic_atual), ja);
  if motivo is not null then return motivo; end if;
  if ja is null and l.max_usuarios is not null
     and (select count(*) from public.membros where empresa_id = emp) >= l.max_usuarios then
    return format('O plano %s permite %s %s na empresa. Para incluir mais pessoas, contrate um plano maior.',
      l.nome, l.max_usuarios, case when l.max_usuarios = 1 then 'usuário' else 'usuários' end);
  end if;
  if l.um_por_papel and exists (select 1 from public.membros where empresa_id = emp and papel = papel_convidado and usuario_id is distinct from ja) then
    return format('O plano %s permite uma pessoa em cada papel. Já existe alguém com esse papel.', l.nome);
  end if;
  return null;
end $$;
revoke execute on function public.verifica_vaga_equipe(uuid, text, public.papel, text) from public, anon, authenticated;
grant execute on function public.verifica_vaga_equipe(uuid, text, public.papel, text) to service_role;

-- ---------------------------------------------------------------
-- Situação do plano: agora com ciclo, início, congelada e as vagas por tipo
-- ---------------------------------------------------------------
create or replace function public.situacao_plano(emp uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare l record; e record;
begin
  if not public.eh_membro(emp) then raise exception 'Sem permissão'; end if;
  select * into l from public.limites_da_empresa(emp);
  select plano_fim, ciclo, plano_inicio, usuarios_admin, usuarios_padrao, usuarios_premium into e from public.empresas where id = emp;
  return jsonb_build_object(
    'plano', l.plano, 'nome', l.nome,
    'max_projetos', l.max_projetos, 'max_linhas_mapa', l.max_linhas_mapa,
    'max_usuarios', l.max_usuarios, 'um_por_papel', l.um_por_papel,
    'projetos', (select count(*) from public.projetos where empresa_id = emp),
    'usuarios', (select count(*) from public.membros where empresa_id = emp),
    'maior_mapa', coalesce((select max(c) from (
        select count(*) as c from public.itens i join public.revisoes r on r.id = i.revisao_id
         where i.empresa_id = emp and r.emitida_em is null group by i.revisao_id) q), 0),
    'plano_fim', e.plano_fim,
    'somente_leitura', public.empresa_somente_leitura(emp),
    'exclusao_prevista', case when l.plano = 'individual' and e.plano_fim is not null then e.plano_fim + interval '3 months' end,
    'ciclo', e.ciclo,
    'plano_inicio', e.plano_inicio,
    'congelada', public.empresa_congelada(emp),
    'vagas', case when l.plano = 'empresa' and e.usuarios_padrao is not null then jsonb_build_object(
        'admin',   jsonb_build_object('usado', (select count(*) from public.membros where empresa_id = emp and papel = 'admin'), 'total', e.usuarios_admin),
        'padrao',  jsonb_build_object('usado', (select count(*) from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'padrao'), 'total', e.usuarios_padrao),
        'premium', jsonb_build_object('usado', (select count(*) from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'premium'), 'total', e.usuarios_premium)) end);
end $$;
revoke execute on function public.situacao_plano(uuid) from public, anon;
grant execute on function public.situacao_plano(uuid) to authenticated;

-- Lista da equipe: agora diz também o tipo de usuário
drop function public.listar_membros(uuid);
create or replace function public.listar_membros(emp uuid)
returns table (usuario_id uuid, email text, papel public.papel, pendente boolean, criado_em timestamptz, acesso_total boolean, licenca text)
language sql stable security definer set search_path = public as $$
  select m.usuario_id, u.email::text, m.papel, u.last_sign_in_at is null, m.criado_em, m.acesso_total, m.licenca
    from public.membros m join auth.users u on u.id = m.usuario_id
   where m.empresa_id = emp and public.eh_membro(emp)
   order by m.criado_em;
$$;
revoke execute on function public.listar_membros(uuid) from public, anon;
grant execute on function public.listar_membros(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Operador: contrato, nova empresa contratada, congelar
-- ---------------------------------------------------------------

-- Define o contrato de uma empresa (plano, ciclo, datas e cotas). No plano Empresa: mínimo de 10 usuários padrão + premium.
-- Quem já está na equipe sem tipo vira premium (ou padrão se faltar vaga premium e a pessoa tiver projetos restritos).
create or replace function public.definir_contrato_empresa(emp uuid, p_plano text, p_ciclo text, p_inicio timestamptz, p_fim timestamptz,
                                                           p_admin integer, p_padrao integer, p_premium integer)
returns void language plpgsql security definer set search_path = public as $$
declare m record; np integer; nm integer; ap integer; am integer;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  if not exists (select 1 from public.empresas where id = emp) then raise exception 'Empresa não encontrada'; end if;
  if p_plano not in ('gratis', 'individual', 'empresa', 'ilimitado') then raise exception 'Plano inválido'; end if;
  if p_ciclo is not null and p_ciclo not in ('mensal', 'anual') then raise exception 'Ciclo inválido'; end if;
  if p_inicio is not null and p_fim is not null and p_fim <= p_inicio then raise exception 'O fim do plano deve ser depois do início'; end if;
  if p_plano = 'empresa' then
    if p_ciclo is null then raise exception 'Informe se o plano é mensal ou anual'; end if;
    if coalesce(p_admin, 0) < 1 then raise exception 'O contrato precisa de ao menos 1 administrador'; end if;
    if coalesce(p_padrao, -1) < 0 or coalesce(p_premium, -1) < 0 then raise exception 'Informe as vagas de usuário padrão e premium'; end if;
    if p_padrao + p_premium < 10 then
      raise exception 'O plano Empresa precisa de no mínimo 10 usuários (padrão + premium). Informado: %', p_padrao + p_premium;
    end if;
    -- o contrato não pode ficar abaixo do que já está em uso
    if (select count(*) from public.membros where empresa_id = emp and papel = 'admin') > p_admin then
      raise exception 'Há mais administradores em uso do que o contrato informado';
    end if;
    if (select count(*) from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'padrao') > p_padrao then
      raise exception 'Há mais usuários padrão em uso do que o contrato informado';
    end if;
    if (select count(*) from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'premium') > p_premium then
      raise exception 'Há mais usuários premium em uso do que o contrato informado';
    end if;
  end if;

  update public.empresas set plano = p_plano, ciclo = p_ciclo, plano_inicio = p_inicio, plano_fim = p_fim,
         usuarios_admin   = case when p_plano = 'empresa' then p_admin end,
         usuarios_padrao  = case when p_plano = 'empresa' then p_padrao end,
         usuarios_premium = case when p_plano = 'empresa' then p_premium end,
         usuarios_contratados = case when p_plano = 'empresa' then p_admin + p_padrao + p_premium end
   where id = emp;

  if p_plano = 'empresa' then
    select count(*) into np from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'padrao';
    select count(*) into nm from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'premium';
    for m in select usuario_id, acesso_total from public.membros where empresa_id = emp and papel <> 'admin' and licenca is null order by criado_em loop
      if m.acesso_total and nm >= p_premium then raise exception 'Faltam vagas de usuário premium para quem já vê todos os projetos'; end if;
      if m.acesso_total or nm < p_premium then
        update public.membros set licenca = 'premium' where empresa_id = emp and usuario_id = m.usuario_id; nm := nm + 1;
      elsif np < p_padrao then
        update public.membros set licenca = 'padrao' where empresa_id = emp and usuario_id = m.usuario_id; np := np + 1;
      else
        raise exception 'Faltam vagas no contrato para a equipe atual';
      end if;
    end loop;
  end if;
end $$;
revoke execute on function public.definir_contrato_empresa(uuid, text, text, timestamptz, timestamptz, integer, integer, integer) from public, anon;
grant execute on function public.definir_contrato_empresa(uuid, text, text, timestamptz, timestamptz, integer, integer, integer) to authenticated;

-- Cria a empresa de um cliente que contratou (Individual ou Empresa) já com o contrato. O administrador é convidado em seguida
-- pela função de servidor "convidar". Devolve o id da empresa.
create or replace function public.criar_empresa_contratada(p_nome text, p_plano text, p_ciclo text, p_inicio timestamptz, p_fim timestamptz,
                                                           p_admin integer, p_padrao integer, p_premium integer)
returns uuid language plpgsql security definer set search_path = public as $$
declare emp uuid;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  if length(trim(coalesce(p_nome, ''))) = 0 then raise exception 'Informe o nome da empresa'; end if;
  if p_plano not in ('individual', 'empresa') then raise exception 'Escolha o plano Individual ou Empresa'; end if;
  insert into public.empresas (nome, plano) values (trim(p_nome), p_plano) returning id into emp;
  update public.empresas set criada_por = null where id = emp;                      -- quem criou foi o operador; o responsável será o administrador convidado
  insert into public.moedas (empresa_id, codigo, nome, simbolo, cambio_brl) values
    (emp, 'BRL', 'Real', 'R$', 1), (emp, 'USD', 'Dólar', 'US$', 5.2), (emp, 'EUR', 'Euro', '€', 6.0);
  perform public.semear_tributos(emp);
  perform public.definir_contrato_empresa(emp, p_plano, p_ciclo, p_inicio, p_fim, p_admin, p_padrao, p_premium);
  return emp;
end $$;
revoke execute on function public.criar_empresa_contratada(text, text, text, timestamptz, timestamptz, integer, integer, integer) from public, anon;
grant execute on function public.criar_empresa_contratada(text, text, text, timestamptz, timestamptz, integer, integer, integer) to authenticated;

-- Congelar / descongelar (só o operador). Congelar não apaga nada.
create or replace function public.congelar_empresa(emp uuid, p_motivo text default '')
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  if not exists (select 1 from public.empresas where id = emp) then raise exception 'Empresa não encontrada'; end if;
  update public.empresas set congelada_em = coalesce(congelada_em, now()) where id = emp;
  insert into public.empresas_congelamento (empresa_id, motivo, congelado_por) values (emp, left(trim(coalesce(p_motivo, '')), 500), auth.uid())
    on conflict (empresa_id) do update set motivo = excluded.motivo, congelado_por = excluded.congelado_por, congelado_em = now();
end $$;
create or replace function public.descongelar_empresa(emp uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;
  update public.empresas set congelada_em = null where id = emp;
  delete from public.empresas_congelamento where empresa_id = emp;
end $$;
revoke execute on function public.congelar_empresa(uuid, text) from public, anon;
revoke execute on function public.descongelar_empresa(uuid) from public, anon;
grant execute on function public.congelar_empresa(uuid, text) to authenticated;
grant execute on function public.descongelar_empresa(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Painel: cada empresa mostra contrato, vagas em uso e se está congelada
-- ---------------------------------------------------------------
create or replace function public.painel_empresas(busca text default '', filtro_plano text default '', situacao text default 'ativas', limite integer default 60, deslocamento integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  b   text := lower(trim(coalesce(busca, '')));
  fp  text := trim(coalesce(filtro_plano, ''));
  excl boolean := coalesce(situacao, 'ativas') = 'excluidas';
  lim integer := least(greatest(coalesce(limite, 60), 1), 200);
  des integer := greatest(coalesce(deslocamento, 0), 0);
  achou jsonb; qtd integer;
begin
  if not public.eh_operador() then raise exception 'Sem permissão'; end if;

  select count(*) into qtd from public.empresas e
   where (e.excluida_em is not null) = excl
     and (fp = '' or e.plano = fp)
     and (b = '' or position(b in lower(e.nome)) > 0
          or exists (select 1 from public.membros m join auth.users u on u.id = m.usuario_id
                      where m.empresa_id = e.id and position(b in lower(u.email::text)) > 0));

  select coalesce(jsonb_agg(to_jsonb(x) order by x.ordem desc, x.id), '[]'::jsonb) into achou from (
    select e.id, e.nome, e.plano, l.nome as plano_nome, e.plano_fim, e.criado_em, e.excluida_em,
           coalesce(e.excluida_em, e.criado_em) as ordem,
           e.ciclo, e.plano_inicio, e.congelada_em,
           (select c.motivo from public.empresas_congelamento c where c.empresa_id = e.id) as congelada_motivo,
           e.usuarios_admin, e.usuarios_padrao, e.usuarios_premium,
           (select count(*) from public.membros m where m.empresa_id = e.id and m.papel = 'admin') as admin_usado,
           (select count(*) from public.membros m where m.empresa_id = e.id and m.papel <> 'admin' and m.licenca = 'padrao') as padrao_usado,
           (select count(*) from public.membros m where m.empresa_id = e.id and m.papel <> 'admin' and m.licenca = 'premium') as premium_usado,
           (select count(*) from public.projetos p where p.empresa_id = e.id) as projetos,
           (select count(*) from public.clientes c where c.empresa_id = e.id) as clientes,
           (select count(*) from public.membros m where m.empresa_id = e.id) as membros,
           (select u.email::text from auth.users u
             where u.id = coalesce(e.criada_por, (select m.usuario_id from public.membros m where m.empresa_id = e.id and m.papel = 'admin' order by m.criado_em limit 1))) as responsavel,
           (select max(u.last_sign_in_at) from public.membros m join auth.users u on u.id = m.usuario_id where m.empresa_id = e.id) as ultimo_acesso
      from public.empresas e
      join public.limites_plano l on l.plano = e.plano
     where (e.excluida_em is not null) = excl
       and (fp = '' or e.plano = fp)
       and (b = '' or position(b in lower(e.nome)) > 0
            or exists (select 1 from public.membros m join auth.users u on u.id = m.usuario_id
                        where m.empresa_id = e.id and position(b in lower(u.email::text)) > 0))
     order by coalesce(e.excluida_em, e.criado_em) desc, e.id
     limit lim offset des) x;

  return jsonb_build_object(
    'total_empresas', (select count(*) from public.empresas where excluida_em is null),
    'total_excluidas', (select count(*) from public.empresas where excluida_em is not null),
    'contas', (select count(*) from auth.users),
    'por_plano', coalesce((select jsonb_object_agg(plano, c) from (select plano, count(*) as c from public.empresas where (excluida_em is not null) = excl group by plano) q), '{}'::jsonb),
    'total', qtd,
    'itens', achou);
end $$;

-- ---------------------------------------------------------------
-- Avisos de fim de plano por ciclo: anual (e Individual) 30, 7 e 1 dia; mensal só 7 e 1
-- ---------------------------------------------------------------
create or replace function public.avisos_plano_pendentes()
returns table (empresa_id uuid, empresa_nome text, plano text, tipo text, dias integer, dias_restantes integer, data_evento date, emails text[])
language sql stable security definer set search_path = public as $$
  with hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
  eventos as (
    select e.id, e.nome, e.plano, e.ciclo, 'leitura'::text as tipo, (e.plano_fim at time zone 'America/Sao_Paulo')::date as data_evento
      from public.empresas e where e.plano_fim is not null and e.plano in ('individual', 'empresa') and e.excluida_em is null
    union all
    select e.id, e.nome, e.plano, null::text, 'exclusao', ((e.plano_fim + interval '3 months') at time zone 'America/Sao_Paulo')::date
      from public.empresas e where e.plano_fim is not null and e.plano = 'individual' and e.excluida_em is null
  ),
  candidatos as (
    select ev.*, ev.data_evento - h.d as restam,
           (select min(m) from unnest(case when ev.ciclo = 'mensal' then array[7, 1] else array[30, 7, 1] end) m where m >= ev.data_evento - h.d) as marco
      from eventos ev, hoje h where ev.data_evento > h.d
  )
  select c.id, c.nome, c.plano, c.tipo, c.marco, c.restam, c.data_evento,
         coalesce((select array_agg(distinct u.email::text) from public.membros m join auth.users u on u.id = m.usuario_id
                    where m.empresa_id = c.id and m.papel = 'admin' and u.email is not null), '{}')
    from candidatos c
   where c.marco is not null
     and not exists (select 1 from public.avisos_plano a
                      where a.empresa_id = c.id and a.tipo = c.tipo and a.dias = c.marco and a.referencia = c.data_evento);
$$;
revoke execute on function public.avisos_plano_pendentes() from public, anon, authenticated;
grant execute on function public.avisos_plano_pendentes() to service_role;
