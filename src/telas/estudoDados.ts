/** Dados de apoio dos estudos: total geral dos Mapas de Preços (revisão em edição) e entrada do cálculo. */
import { listarItens, listarLinhasEstudo, listarLinhasOpex, type Estudo, type Px, type Revisao } from '../dados/api';
import { totais } from '../dominio/calculo';
import type { Parametros } from '../dominio/tipos';
import { normalizarCapex, normalizarOpex, normalizarPremissas, type EntradaEstudo, type LinhaEstudo } from '../dominio/viabilidade';

/** Total geral (R$) de cada Mapa, pela revisão em edição (ou a última emitida, se não houver em edição). */
export async function totaisDosMapas(pxs: Px[], revs: Revisao[], parametrosDe: (projetoId: string) => { p: Parametros } | null): Promise<Record<string, number>> {
  const pares = await Promise.all(pxs.map(async x => {
    const dele = revs.filter(r => r.px_id === x.id);
    const rev = dele.find(r => !r.emitida_em) ?? dele.sort((a, b) => b.numero - a.numero)[0];
    const p = parametrosDe(x.projeto_id)?.p;
    if (!rev || !p) return [x.id, 0] as const;
    return [x.id, totais(await listarItens(rev.id), p, new Set(x.colunas)).ger] as const;
  }));
  return Object.fromEntries(pares);
}

/** `linhasOrcamentos`: linhas dos orçamentos de OpEx do projeto que o estudo usa (somam-se ao OpEx próprio do estudo). */
export function entradaDoEstudo(e: Estudo, linhas: LinhaEstudo[], totaisMapas: Record<string, number>, p: Parametros, linhasOrcamentos: LinhaEstudo[] = []): EntradaEstudo {
  const capex = normalizarCapex(e.capex);
  return {
    tipo: e.tipo, premissas: normalizarPremissas(e.premissas), capex, linhas: [...linhasOrcamentos, ...linhas], cambio: p.cambio,
    capexMapas: capex.mapas.reduce((s, id) => s + (totaisMapas[id] ?? 0), 0),
  };
}

/** Linhas (em ordem) dos orçamentos de OpEx escolhidos pelo estudo. */
export async function linhasDosOrcamentos(e: Estudo): Promise<LinhaEstudo[]> {
  const ids = normalizarOpex(e.opex).orcamentos;
  const por = await listarLinhasOpex(ids);
  return ids.flatMap(id => por[id] ?? []);
}

export async function entradaCompleta(e: Estudo, totaisMapas: Record<string, number>, p: Parametros) {
  const [linhas, orc] = await Promise.all([listarLinhasEstudo(e.id), linhasDosOrcamentos(e)]);
  return entradaDoEstudo(e, linhas, totaisMapas, p, orc);
}
