-- Fase D2 (cobrança): o próprio administrador da empresa contrata ou renova o plano pela página Plano.
-- Depende das migrações 42 (eh_operador), 45 (contrato) e 49 (pedidos e pagamentos).
--
--   * Preço calculado AQUI, no banco: o navegador nunca manda valor. (Espelho no navegador: src/dominio/precos.ts, só para mostrar; um teste confere que os dois batem.)
--   * Chave de lançamento "autoatendimento_cobranca" (tabela plataforma_config), nascendo DESLIGADA: enquanto estiver desligada só quem opera a plataforma
--     vê e usa o pagamento pela página Plano. Para ligar (quando as credenciais do Mercado Pago forem as de produção):
--       update public.plataforma_config set valor = 'ligado', atualizado_em = now() where chave = 'autoatendimento_cobranca';
--   * criar_pedido_cliente: só o administrador da empresa. Regras: Empresa com no mínimo 10 usuários (padrão + premium), sem ficar abaixo do que a empresa já usa,
--     sem reduzir vagas no meio do contrato, sem trocar de plano com outro plano pago em vigor (isso o operador faz), no máximo 5 cobranças em aberto.
--     Renovação (mesmo plano em vigor) soma ao fim atual; senão o plano conta a partir do pagamento.
--     Contratante pessoa física: a escolha só liga a marca (quem opera é quem desliga).
--   * listar_pedidos_cliente / cancelar_pedido_cliente: o administrador vê e cancela as cobranças da própria empresa (sem os campos internos).
--   * pode_gerar_link: a função de servidor cobranca-link confere por aqui quem pode gerar o link de um pedido (operador, ou administrador com a chave ligada).

-- ---------------------------------------------------------------
-- Chave de lançamento
-- ---------------------------------------------------------------
create table public.plataforma_config (
  chave         text primary key,
  valor         text not null,
  atualizado_em timestamptz not null default now()
);
alter table public.plataforma_config enable row level security;
revoke all on public.plataforma_config from anon, authenticated;
grant select, insert, update on public.plataforma_config to service_role;
insert into public.plataforma_config (chave, valor) values ('autoatendimento_cobranca', 'desligado');

-- Quem pode usar o pagamento pela página Plano: o operador sempre; os administradores só com a chave ligada
create or replace function public.cobranca_disponivel()
returns boolean language sql stable security definer set search_path = public as $$
  select public.eh_operador()
      or coalesce((select valor = 'ligado' from public.plataforma_config where chave = 'autoatendimento_cobranca'), false);
$$;
revoke execute on function public.cobranca_disponivel() from public, anon;
grant execute on function public.cobranca_disponivel() to authenticated;

-- ---------------------------------------------------------------
-- Preço (em centavos). Empresa: R$ 350 por usuário padrão e R$ 650 por premium, por mês; o administrador não é cobrado; pagando o ano de uma vez, 10 meses.
-- Individual: R$ 1.490 por projeto, 12 meses.
-- ---------------------------------------------------------------
create or replace function public.preco_cobranca(p_plano text, p_ciclo text, p_padrao integer, p_premium integer)
returns bigint language sql immutable set search_path = public as $$
  select case p_plano
    when 'individual' then 149000::bigint
    when 'empresa' then (greatest(coalesce(p_padrao, 0), 0)::bigint * 35000 + greatest(coalesce(p_premium, 0), 0)::bigint * 65000)
                        * case p_ciclo when 'anual' then 10 else 1 end
  end;
$$;
revoke execute on function public.preco_cobranca(text, text, integer, integer) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Administrador: contratar ou renovar
-- ---------------------------------------------------------------
create or replace function public.criar_pedido_cliente(emp uuid, p_plano text, p_ciclo text, p_padrao integer, p_premium integer, p_parcelas integer, p_pessoa_fisica boolean default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare e record; novo uuid; meses integer; parcelas integer; admin_q integer; renova boolean; valor bigint; descr text; abertos integer;
begin
  if auth.uid() is null then raise exception 'Sem permissão'; end if;
  if not public.eh_admin(emp) then raise exception 'Só o administrador da empresa pode contratar ou renovar o plano'; end if;
  if not public.cobranca_disponivel() then raise exception 'O pagamento pelo sistema ainda não está disponível. Fale com a nossa equipe.'; end if;
  select id, nome, plano, ciclo, plano_fim, excluida_em, usuarios_admin, usuarios_padrao, usuarios_premium into e from public.empresas where id = emp;
  if not found or e.excluida_em is not null then raise exception 'Empresa não encontrada'; end if;
  if e.plano = 'ilimitado' then raise exception 'Esta empresa não tem cobrança'; end if;
  if p_plano not in ('individual', 'empresa') then raise exception 'Plano inválido'; end if;
  renova := e.plano = p_plano and e.plano_fim is not null and e.plano_fim > now();
  if e.plano in ('individual', 'empresa') and e.plano <> p_plano and e.plano_fim is not null and e.plano_fim > now() then
    raise exception 'A empresa já tem o plano % em vigor. Para trocar de plano, peça à nossa equipe.', case e.plano when 'individual' then 'Individual' else 'Empresa' end;
  end if;
  select count(*) into abertos from public.pedidos where empresa_id = emp and status = 'aberto' and expira_em > now();
  if abertos >= 5 then raise exception 'Já existem 5 cobranças em aberto. Pague ou cancele uma delas antes de criar outra.'; end if;

  if p_plano = 'individual' then
    meses := 12; p_ciclo := null; p_padrao := null; p_premium := null; admin_q := null;
    descr := 'FCapEx Individual · 12 meses';
  else
    if p_ciclo not in ('mensal', 'anual') then raise exception 'Informe se o pagamento é mensal ou anual'; end if;
    meses := case p_ciclo when 'mensal' then 1 else 12 end;
    if coalesce(p_padrao, -1) < 0 or coalesce(p_premium, -1) < 0 or p_padrao > 5000 or p_premium > 5000 then raise exception 'Informe as vagas de usuário padrão e premium'; end if;
    if p_padrao + p_premium < 10 then
      raise exception 'O plano Empresa precisa de no mínimo 10 usuários (padrão + premium). Informado: %', p_padrao + p_premium;
    end if;
    admin_q := case when e.plano = 'empresa' then coalesce(e.usuarios_admin, 1) else 1 end;
    if (select count(*) from public.membros where empresa_id = emp and papel = 'admin') > admin_q
       or (select count(*) from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'padrao') > p_padrao
       or (select count(*) from public.membros where empresa_id = emp and papel <> 'admin' and licenca = 'premium') > p_premium then
      raise exception 'As vagas escolhidas ficam abaixo do que a empresa já usa';
    end if;
    -- no meio de um contrato em vigor não dá para reduzir vagas pagas (a redução é combinada com a nossa equipe)
    if renova and (p_padrao < coalesce(e.usuarios_padrao, 0) or p_premium < coalesce(e.usuarios_premium, 0)) then
      raise exception 'Com o plano em vigor não é possível reduzir as vagas. Para reduzir, fale com a nossa equipe.';
    end if;
    descr := case p_ciclo when 'mensal' then format('FCapEx Empresa · mensal · %s padrão + %s premium', p_padrao, p_premium)
                          else format('FCapEx Empresa · 12 meses · %s padrão + %s premium', p_padrao, p_premium) end;
  end if;
  parcelas := case when meses = 12 then least(greatest(coalesce(p_parcelas, 1), 1), 12) else 1 end;
  valor := public.preco_cobranca(p_plano, p_ciclo, p_padrao, p_premium);

  if p_pessoa_fisica is true then update public.empresas set pessoa_fisica = true where id = emp and not pessoa_fisica; end if;

  insert into public.pedidos (empresa_id, empresa_nome, criado_por, plano, ciclo, meses, usuarios_admin, usuarios_padrao, usuarios_premium,
                              valor_centavos, parcelas_max, descricao, renovacao)
  values (emp, e.nome, auth.uid(), p_plano, p_ciclo, meses, admin_q, p_padrao, p_premium, valor, parcelas, descr, renova)
  returning id into novo;
  return novo;
end $$;
revoke execute on function public.criar_pedido_cliente(uuid, text, text, integer, integer, integer, boolean) from public, anon;
grant execute on function public.criar_pedido_cliente(uuid, text, text, integer, integer, integer, boolean) to authenticated;

-- Cobranças da própria empresa (só o administrador), sem os campos internos
create or replace function public.listar_pedidos_cliente(emp uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_admin(emp) then raise exception 'Sem permissão'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.criado_em desc) from (
      select p.id, p.criado_em, p.expira_em, p.plano, p.ciclo, p.descricao, p.valor_centavos, p.parcelas_max, p.renovacao, p.status,
             case when p.status = 'aberto' and p.expira_em > now() then p.link_pagamento end as link_pagamento,
             p.pago_em, (p.status = 'aberto' and p.expira_em < now()) as expirado, p.pendencia is not null as em_analise,
             coalesce((select jsonb_agg(jsonb_build_object('status', g.status, 'valor_centavos', g.valor_centavos, 'metodo', g.metodo, 'parcelas', g.parcelas) order by g.criado_em)
                         from public.pagamentos g where g.pedido_id = p.id), '[]'::jsonb) as pagamentos
        from public.pedidos p where p.empresa_id = emp order by p.criado_em desc limit 50) x), '[]'::jsonb);
end $$;
revoke execute on function public.listar_pedidos_cliente(uuid) from public, anon;
grant execute on function public.listar_pedidos_cliente(uuid) to authenticated;

create or replace function public.cancelar_pedido_cliente(p_pedido uuid)
returns void language plpgsql security definer set search_path = public as $$
declare p record;
begin
  select * into p from public.pedidos where id = p_pedido for update;
  if not found or not public.eh_admin(p.empresa_id) then raise exception 'Cobrança não encontrada'; end if;
  if p.status <> 'aberto' then raise exception 'Só dá para cancelar uma cobrança em aberto'; end if;
  update public.pedidos set status = 'cancelado', atualizado_em = now() where id = p_pedido;
end $$;
revoke execute on function public.cancelar_pedido_cliente(uuid) from public, anon;
grant execute on function public.cancelar_pedido_cliente(uuid) to authenticated;

-- A função de servidor cobranca-link pergunta (com o token de quem chamou) se essa pessoa pode gerar o link deste pedido
create or replace function public.pode_gerar_link(p_pedido uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.eh_operador()
      or (public.cobranca_disponivel() and exists (select 1 from public.pedidos p where p.id = p_pedido and public.eh_admin(p.empresa_id)));
$$;
revoke execute on function public.pode_gerar_link(uuid) from public, anon;
grant execute on function public.pode_gerar_link(uuid) to authenticated;
