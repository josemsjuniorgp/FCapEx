// Regras puras do aviso (webhook) do Mercado Pago: assinatura e leitura do pagamento. Sem Deno nem rede: dá para testar com o Vitest.
// Assinatura (x-signature: "ts=...,v1=..."): HMAC-SHA256 em hexadecimal de "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"
// com o segredo da aplicação (Suas integrações > Webhooks). Só confiamos no aviso se a assinatura bater E se o pagamento
// consultado na API do Mercado Pago confirmar os dados: o aviso em si nunca libera nada.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Comparação de tamanho fixo (não vaza em qual letra errou). */
export function igual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

export async function hmacHex(segredo: string, texto: string): Promise<string> {
  const enc = new TextEncoder();
  const chave = await crypto.subtle.importKey('raw', enc.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', chave, enc.encode(texto)));
}

/** "ts=1700000000,v1=abc..." → { ts, v1 } (ou nulo se faltar algo). */
export function lerAssinatura(cabecalho: string | null): { ts: string; v1: string } | null {
  if (!cabecalho) return null;
  const partes: Record<string, string> = {};
  for (const p of cabecalho.split(',')) {
    const i = p.indexOf('=');
    if (i > 0) partes[p.slice(0, i).trim()] = p.slice(i + 1).trim();
  }
  return partes.ts && partes.v1 ? { ts: partes.ts, v1: partes.v1.toLowerCase() } : null;
}

/** O Mercado Pago pede para usar o data.id em minúsculas quando ele é alfanumérico. */
export const idDoManifesto = (dataId: string) => (/^[0-9a-z]+$/i.test(dataId) ? dataId.toLowerCase() : dataId);

export async function assinaturaValida(o: { segredo: string; cabecalho: string | null; requestId: string | null; dataId: string }): Promise<boolean> {
  const a = lerAssinatura(o.cabecalho);
  if (!a || !o.segredo || !o.dataId) return false;
  const manifesto = `id:${idDoManifesto(o.dataId)};request-id:${o.requestId ?? ''};ts:${a.ts};`;
  return igual(await hmacHex(o.segredo, manifesto), a.v1);
}

/** Valor em reais (como o Mercado Pago informa) → centavos inteiros. */
export const emCentavos = (reais: number) => Math.round(Number(reais) * 100);

export interface PagamentoMp {
  id?: number | string; status?: string; transaction_amount?: number; currency_id?: string;
  external_reference?: string | null; payment_type_id?: string; installments?: number;
}
export interface RegistroPagamento { pedido: string; mp_id: string; status: string; valor_centavos: number; metodo: string | null; parcelas: number }

/** Dados do pagamento consultado na API → argumentos de registrar_pagamento_mp. Nulo = pagamento que não é de uma cobrança nossa. */
export function registroDoPagamento(p: PagamentoMp): RegistroPagamento | null {
  const ref = String(p.external_reference ?? '');
  if (!UUID.test(ref) || p.id === undefined || p.id === null || !p.status) return null;
  if (p.currency_id && p.currency_id !== 'BRL') return null;
  const valor = emCentavos(p.transaction_amount ?? 0);
  if (!Number.isFinite(valor) || valor < 0) return null;
  return {
    pedido: ref.toLowerCase(), mp_id: String(p.id), status: String(p.status).slice(0, 40), valor_centavos: valor,
    metodo: p.payment_type_id ? String(p.payment_type_id).slice(0, 40) : null, parcelas: Math.max(1, Math.floor(Number(p.installments) || 1)),
  };
}
