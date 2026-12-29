// Regras puras da renovação no cartão (assinatura) no Mercado Pago (API "Assinaturas", POST /preapproval, sem plano associado). Sem Deno nem rede: o Vitest testa.
// Documentação: https://www.mercadopago.com.br/developers/pt/docs/subscriptions (assinatura "pendente": o cliente escolhe o cartão no link do Mercado Pago).

export interface AssinaturaParaLink {
  id: string; valor_centavos: number; pagador_email: string; inicio: string | null;
  plano?: 'individual' | 'empresa'; meses?: 1 | 12;   // sem plano e período (banco antigo): Empresa mensal
}

/** Motivo que o cliente lê na página do Mercado Pago (até 60 caracteres): diz o plano e a periodicidade da cobrança. */
export function motivoDaAssinatura(plano: 'individual' | 'empresa' = 'empresa', meses: 1 | 12 = 1): string {
  const nome = plano === 'individual' ? 'Individual' : 'Empresa';
  const quando = meses === 12 ? 'renovação anual no cartão' : plano === 'individual' ? 'mensal no cartão' : 'mensal';
  return `FCapEx ${nome} · ${quando}`.slice(0, 60);
}

/** Corpo do POST /preapproval. A referência é o id da assinatura (UUID: nada de dado pessoal nela). Sem data de término: renova até alguém cancelar.
 *  Mensal: cobra todo mês. Automática anual (meses = 12): cobra a cada 12 meses, sempre o valor inteiro à vista (o cartão recorrente não parcela). */
export function montarAssinatura(a: AssinaturaParaLink, o: { site: string }): Record<string, unknown> {
  const recorrencia: Record<string, unknown> = {
    frequency: a.meses === 12 ? 12 : 1, frequency_type: 'months', transaction_amount: Math.round(a.valor_centavos) / 100, currency_id: 'BRL',
  };
  // com um plano em vigor, a primeira cobrança é no fim dele: o cliente não paga duas vezes o mesmo mês
  if (a.inicio && !Number.isNaN(Date.parse(a.inicio))) recorrencia.start_date = new Date(a.inicio).toISOString();
  return {
    reason: motivoDaAssinatura(a.plano, a.meses),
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

/** O Mercado Pago responde 400 "You can not modify a cancelled preapproval" quando a assinatura já está cancelada lá (ele mesmo cancela, por exemplo,
 *  depois de recusar o cartão). Para quem quer cancelar o resultado é o desejado: a situação deve ficar "cancelada" aqui também. */
export function jaCanceladaNoMercadoPago(status: number, texto: string): boolean {
  return status === 400 && /cancell?ed preapproval/i.test(texto);
}

// ---- "Atualizar situação": consulta a assinatura no Mercado Pago na hora (o aviso automático dele pode não chegar).
// O mesmo leitor do webhook (cobranca-webhook/assinatura.ts): uma cópia, porque cada função é publicada separada. O teste confere que as duas dão o mesmo resultado.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const idDeAssinaturaValido = (s: string) => /^[0-9a-zA-Z]{8,64}$/.test(s);

export interface AssinaturaMp {
  id?: string; status?: string; external_reference?: string | null; next_payment_date?: string | null;
  auto_recurring?: { transaction_amount?: number; currency_id?: string; frequency?: number; frequency_type?: string } | null;
}
export interface RegistroAssinatura { assinatura: string | null; mp_id: string; status: string; valor_centavos: number | null; proxima: string | null }

/** Assinatura consultada na API → argumentos de registrar_assinatura_mp. Nulo = não serve (sem identificador, sem situação ou em outra moeda). */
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

/** Frase para o operador: o que o Mercado Pago respondeu e o que mudou aqui. */
export function resumoDaAtualizacao(resultado: string, statusAqui?: string): string {
  switch (resultado) {
    case 'atualizada': return `Situação atualizada: ${({ aguardando: 'aguardando o cartão do cliente', ativa: 'assinatura ativa', pausada: 'assinatura pausada', cancelada: 'assinatura cancelada' } as Record<string, string>)[statusAqui ?? ''] ?? 'situação registrada'}.`;
    case 'ja_cancelada': return 'Esta renovação já estava cancelada.';
    case 'fora_de_ordem': return 'O Mercado Pago ainda mostra a assinatura como pendente; aqui ela já passou dessa etapa. Nada foi alterado.';
    case 'assinatura_de_outra': return 'O Mercado Pago devolveu outra assinatura que não é desta renovação. Nada foi alterado.';
    case 'situacao_sem_tratamento': return 'O Mercado Pago devolveu uma situação que o sistema não trata. Nada foi alterado.';
    default: return 'Não consegui atualizar a situação.';
  }
}
