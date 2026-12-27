// Regras puras do aviso (webhook) do eNotas / Nota Gateway: situação, identificador, link e token. Sem Deno nem rede: o Vitest testa.
// Fica na pasta da própria função para ela poder ser publicada sozinha (a emissão, em ../nota-fiscal/nota.ts, tem a sua cópia de iguaisSemPressa e motivoCurto).

export type SituacaoNota = 'autorizada' | 'negada' | 'cancelada' | 'cancelamento_negado';

/** Os quatro estados finais que o eNotas avisa por webhook (nfeStatus). Os intermediários não geram aviso. */
export function situacaoDoAviso(nfeStatus: unknown): SituacaoNota | null {
  switch (String(nfeStatus ?? '').trim().toLowerCase()) {
    case 'autorizada': return 'autorizada';
    case 'negada': return 'negada';
    case 'cancelada': return 'cancelada';
    case 'cancelamentonegado': return 'cancelamento_negado';
    default: return null;
  }
}

/** idExterno que nós criamos: fcapex-<pedido> (produção) ou fcapex-hml-<pedido> (teste). Qualquer outro é de outra origem. */
export function pedidoDoIdExterno(id: unknown): { pedido: string; ambiente: 'producao' | 'homologacao' } | null {
  const m = /^fcapex-(hml-)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(String(id ?? ''));
  return m ? { pedido: m[2].toLowerCase(), ambiente: m[1] ? 'homologacao' : 'producao' } : null;
}

/** Link guardado para o PDF/XML: só http(s), e sempre https. Qualquer outra coisa (javascript:, data:…) vira nada. */
export function linkSeguro(v: unknown): string | null {
  const s = String(v ?? '').trim();
  if (!/^https?:\/\/[^\s]+$/i.test(s) || s.length > 500) return null;
  return s.replace(/^http:\/\//i, 'https://');
}

/** Comparação de texto em tempo constante (para o token do webhook). */
export function iguaisSemPressa(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return d === 0;
}

/** Texto curto e sem quebra de linha para guardar o motivo de uma recusa. */
export function motivoCurto(v: unknown, limite = 300): string {
  return String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, limite);
}
