// Separado para poder ser testado sem o ambiente do Deno.

/** IP de origem: primeiro endereço de x-forwarded-for (o mais próximo do cliente); depois os outros cabeçalhos usuais. */
export function ipDeOrigem(h: Headers): string | null {
  const cand = [h.get('cf-connecting-ip'), (h.get('x-forwarded-for') ?? '').split(',')[0], h.get('x-real-ip')];
  for (const c of cand) { const v = (c ?? '').trim(); if (v && v.length <= 64) return v; }
  return null;
}
