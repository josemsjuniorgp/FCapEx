// Regras puras da assinatura mensal no Mercado Pago (API "Assinaturas", POST /preapproval, sem plano associado). Sem Deno nem rede: o Vitest testa.
// Documentação: https://www.mercadopago.com.br/developers/pt/docs/subscriptions (assinatura "pendente": o cliente escolhe o cartão no link do Mercado Pago).

export interface AssinaturaParaLink { id: string; valor_centavos: number; pagador_email: string; inicio: string | null }

const MOTIVO = 'FCapEx Empresa · mensal';   // o Mercado Pago aceita até 60 caracteres

/** Corpo do POST /preapproval. A referência é o id da assinatura (UUID: nada de dado pessoal nela). Sem data de término: renova até alguém cancelar. */
export function montarAssinatura(a: AssinaturaParaLink, o: { site: string }): Record<string, unknown> {
  const recorrencia: Record<string, unknown> = {
    frequency: 1, frequency_type: 'months', transaction_amount: Math.round(a.valor_centavos) / 100, currency_id: 'BRL',
  };
  // com um plano em vigor, a primeira cobrança é no fim dele: o cliente não paga duas vezes o mesmo mês
  if (a.inicio && !Number.isNaN(Date.parse(a.inicio))) recorrencia.start_date = new Date(a.inicio).toISOString();
  return {
    reason: MOTIVO.slice(0, 60),
    external_reference: a.id,
    payer_email: a.pagador_email,
    back_url: `${o.site}plano`,
    status: 'pending',
    auto_recurring: recorrencia,
  };
}

/** Comparação de texto em tempo constante (para conferir a chave de serviço). */
export function iguaisSemPressa(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return d === 0;
}

/** Texto curto e sem quebra de linha para mostrar o motivo de uma recusa do Mercado Pago. */
export function motivoCurto(v: unknown, limite = 300): string {
  return String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, limite);
}
