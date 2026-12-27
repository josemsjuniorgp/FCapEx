// Regras puras dos avisos de ASSINATURA do Mercado Pago (tópicos subscription_preapproval e subscription_authorized_payment). Sem Deno nem rede: o Vitest testa.
// O aviso só diz "este recurso mudou": a verdade vem da API (GET /preapproval/{id}, GET /authorized_payments/{id}, GET /v1/payments/{id}).
// A assinatura nossa vai ao Mercado Pago com external_reference = id da assinatura (UUID, sem dado pessoal); a cobrança mensal herda essa referência.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** O identificador de assinatura do Mercado Pago é alfanumérico (ex.: 2c938084726fca480172750000000000). Só aceitamos isso no caminho da consulta. */
export const idDeAssinaturaValido = (s: string) => /^[0-9a-zA-Z]{8,64}$/.test(s);

export interface AssinaturaMp {
  id?: string; status?: string; external_reference?: string | null; next_payment_date?: string | null;
  auto_recurring?: { transaction_amount?: number; currency_id?: string; frequency?: number; frequency_type?: string } | null;
}
export interface RegistroAssinatura { assinatura: string | null; mp_id: string; status: string; valor_centavos: number | null; proxima: string | null }

/** Assinatura consultada na API → argumentos de registrar_assinatura_mp. Nulo = não é uma assinatura que sirva para nós (sem identificador ou em outra moeda). */
export function registroDaAssinatura(a: AssinaturaMp): RegistroAssinatura | null {
  if (!a.id || !a.status) return null;
  if (a.auto_recurring?.currency_id && a.auto_recurring.currency_id !== 'BRL') return null;
  const ref = String(a.external_reference ?? '');
  const valor = a.auto_recurring?.transaction_amount;
  const proxima = a.next_payment_date && !Number.isNaN(Date.parse(a.next_payment_date)) ? new Date(a.next_payment_date).toISOString() : null;
  return {
    assinatura: UUID.test(ref) ? ref.toLowerCase() : null,
    mp_id: String(a.id),
    status: String(a.status).slice(0, 40),
    valor_centavos: typeof valor === 'number' && Number.isFinite(valor) && valor > 0 ? Math.round(valor * 100) : null,
    proxima,
  };
}

export interface CobrancaMp {
  id?: number | string; preapproval_id?: string | null; external_reference?: string | null; status?: string;
  payment?: { id?: number | string | null; status?: string | null } | null;
}
export interface RegistroCobranca { assinatura: string | null; mp_assinatura_id: string | null; pagamento: string }

/** Cobrança mensal consultada na API → a assinatura a que pertence e o pagamento a consultar. Nulo = ainda não há pagamento (a cobrança está agendada). */
export function registroDaCobranca(c: CobrancaMp): RegistroCobranca | null {
  const pagamento = c.payment?.id;
  if (pagamento === undefined || pagamento === null || !/^\d{1,20}$/.test(String(pagamento))) return null;
  const ref = String(c.external_reference ?? '');
  const mp = c.preapproval_id ? String(c.preapproval_id) : '';
  return {
    assinatura: UUID.test(ref) ? ref.toLowerCase() : null,
    mp_assinatura_id: idDeAssinaturaValido(mp) ? mp : null,
    pagamento: String(pagamento),
  };
}
