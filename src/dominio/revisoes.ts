/**
 * Consulta de revisões já emitidas.
 * Na emissão ficam congelados os itens, o total e os BDIs; câmbio, alíquotas e fretes NÃO ficam. Por isso, ao reabrir
 * uma revisão antiga, o total recalculado pode diferir do total emitido: a tela avisa quando isso acontece.
 */
import type { Bdi, Parametros } from './tipos';

/** Parâmetros para ler uma revisão emitida: usa a foto dos BDIs da emissão (mudanças posteriores no cadastro não a alteram). */
export function parametrosDaRevisao(p: Parametros, bdisCongelados?: Bdi[] | null): Parametros {
  if (!bdisCongelados?.length) return p;
  return { ...p, bdis: [...bdisCongelados, ...p.bdis.filter(b => !bdisCongelados.some(f => f.id === b.id))] };
}

/** O total recalculado hoje difere do total emitido? (o emitido é gravado com 2 casas) */
export function totalDivergente(emitido: number | null, recalculado: number): boolean {
  return emitido !== null && Math.abs(Math.round(recalculado * 100) / 100 - emitido) > 0.01;
}

/** Número da revisão pedida na URL (?rev=N); nulo se ausente ou inválido. */
export function revisaoDaUrl(valor: string | null): number | null {
  if (valor === null || !/^\d+$/.test(valor)) return null;
  return Number(valor);
}
