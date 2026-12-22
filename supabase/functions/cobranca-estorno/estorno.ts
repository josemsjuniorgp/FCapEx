// Decide o que fazer ao pedir a devolução de um pedido. Puro: o Vitest testa (sem Deno nem rede).

export interface PagamentoDoPedido { mp_pagamento_id: string; status: string }
export type Decisao =
  | { acao: 'devolver'; pagamento: string }
  | { acao: 'so_registrar'; pagamento: string }          // o Mercado Pago já devolveu: falta só gravar no banco
  | { acao: 'recusar'; status: number; erro: string };

/**
 * statusPedido: situação do pedido no banco. pagamentos: os pagamentos ligados a ele. statusMp: situação do pagamento aprovado
 * consultada agora na API do Mercado Pago (nulo = ainda não consultamos).
 */
export function decidirEstorno(statusPedido: string, pagamentos: PagamentoDoPedido[], statusMp: string | null): Decisao {
  if (statusPedido !== 'pago' && statusPedido !== 'estornado') return { acao: 'recusar', status: 409, erro: 'Só dá para devolver uma cobrança que foi paga.' };
  const aprovados = pagamentos.filter(p => p.status === 'approved' || p.status === 'refunded');
  if (aprovados.length === 0) return { acao: 'recusar', status: 409, erro: 'Esta cobrança não tem pagamento aprovado para devolver.' };
  if (aprovados.length > 1) return { acao: 'recusar', status: 409, erro: 'Há mais de um pagamento aprovado nesta cobrança: devolva pelo painel do Mercado Pago.' };
  const pagamento = aprovados[0].mp_pagamento_id;
  if (statusMp === null) return { acao: 'devolver', pagamento };
  if (statusMp === 'refunded') return { acao: 'so_registrar', pagamento };
  if (statusMp === 'approved') return { acao: 'devolver', pagamento };
  return { acao: 'recusar', status: 409, erro: `O pagamento está "${statusMp}" no Mercado Pago e não pode ser devolvido por aqui.` };
}
