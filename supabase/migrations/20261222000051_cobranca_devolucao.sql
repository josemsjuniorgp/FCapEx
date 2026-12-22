-- Fase D4 (cobrança): devolver um pagamento pelo painel (os 7 dias de desistência dos Termos), com auditoria.
-- Depende das migrações 47 (auditoria do operador) e 49 (pedidos e pagamentos).
--
--   * A função de servidor cobranca-estorno (só quem opera a plataforma) devolve o valor inteiro no Mercado Pago e, só se der certo, chama
--     registrar_estorno aqui. Chamada só pela chave de serviço; ninguém logado a executa.
--   * registrar_estorno: o pedido vira "estornado" sem pendência, o pagamento aprovado vira "refunded", e, se o operador pediu,
--     o plano da empresa termina na hora (fica somente leitura, sem apagar dado nenhum). Só encerra se o plano em vigor é o mesmo do pedido.
--     Grava a ação "devolver_cobranca" na auditoria em nome do operador (a chave de serviço não tem sessão: o id vem da função de servidor).
--   * Idempotente: repetir não duplica a auditoria nem mexe de novo no plano. Se o aviso do Mercado Pago chegou antes (pedido "estornado"
--     com a pendência de conferência), esta chamada resolve a pendência.

alter table public.auditoria_operador drop constraint auditoria_operador_acao_check;
alter table public.auditoria_operador add constraint auditoria_operador_acao_check
  check (acao in ('criar_empresa', 'contrato', 'pessoa_fisica', 'congelar', 'descongelar', 'excluir_empresa',
                  'restaurar_empresa', 'apagar_empresa', 'resolver_chamado', 'reabrir_chamado', 'abrir_empresa',
                  'gerar_cobranca', 'cancelar_cobranca', 'devolver_cobranca'));

create or replace function public.registrar_estorno(p_pedido uuid, p_operador uuid, p_encerrar boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p record; encerrou boolean := false; linhas integer;
begin
  select * into p from public.pedidos where id = p_pedido for update;
  if not found then return jsonb_build_object('resultado', 'pedido_desconhecido'); end if;
  -- só se devolve o que foi pago; "estornado" com pendência = o aviso do Mercado Pago chegou antes de nós
  if not (p.status = 'pago' or (p.status = 'estornado' and p.pendencia is not null)) then
    return jsonb_build_object('resultado', case when p.status = 'estornado' then 'ja_estornado' else 'pedido_nao_pago' end);
  end if;

  update public.pagamentos set status = 'refunded', atualizado_em = now() where pedido_id = p.id and status = 'approved';
  update public.pedidos set status = 'estornado', pendencia = null, atualizado_em = now() where id = p.id;

  if coalesce(p_encerrar, false) then
    update public.empresas set plano_fim = now()
     where id = p.empresa_id and plano = p.plano and plano_fim is not null and plano_fim > now();
    get diagnostics linhas = row_count;
    encerrou := linhas > 0;
  end if;

  insert into public.auditoria_operador (operador_id, operador_email, acao, empresa_id, empresa_nome, detalhes)
  values (p_operador, (select email::text from auth.users where id = p_operador), 'devolver_cobranca', p.empresa_id, p.empresa_nome,
          jsonb_build_object('pedido', p.id, 'plano', p.plano, 'ciclo', p.ciclo, 'valor_centavos', p.valor_centavos, 'plano_encerrado', encerrou));
  return jsonb_build_object('resultado', 'estornado', 'plano_encerrado', encerrou);
end $$;
revoke execute on function public.registrar_estorno(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.registrar_estorno(uuid, uuid, boolean) to service_role;
