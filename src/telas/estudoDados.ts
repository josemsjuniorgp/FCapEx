/** Dados de apoio dos estudos: total geral dos Mapas de Preços (revisão em edição) e entrada do cálculo. */
import { listarCronograma, listarItens, listarLinhasEstudo, listarLinhasOpex, type Estudo, type Projeto, type Px, type Revisao } from '../dados/api';
import { calcular, totais } from '../dominio/calculo';
import { resumoParaEstudo, type AreasDosMapas, type ResumoCrono } from '../dominio/cronograma';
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

/** Total geral (R$) de cada Área de cada Mapa (revisão em edição, ou a última emitida): mapaId → área → total. */
export async function areasDosMapas(pxs: Px[], revs: Revisao[], parametrosDe: (projetoId: string) => { p: Parametros } | null): Promise<AreasDosMapas> {
  const pares = await Promise.all(pxs.map(async x => {
    const dele = revs.filter(r => r.px_id === x.id);
    const rev = dele.find(r => !r.emitida_em) ?? dele.sort((a, b) => b.numero - a.numero)[0];
    const p = parametrosDe(x.projeto_id)?.p;
    const areas: Record<string, number> = {};
    if (rev && p) {
      const cols = new Set(x.colunas);
      for (const it of await listarItens(rev.id)) { const g = calcular(it, p, cols).ger; if (g) areas[it.area || '(sem área)'] = (areas[it.area || '(sem área)'] ?? 0) + g; }
    }
    return [x.id, areas] as const;
  }));
  return Object.fromEntries(pares);
}

/** O que o cronograma do projeto dá ao estudo (anos de obra, ano 1 e desembolso); null se o projeto não tem cronograma calculável. */
export async function resumoDoCronograma(projeto: Projeto, pxs: Px[], revs: Revisao[], parametrosDe: (projetoId: string) => { p: Parametros } | null): Promise<ResumoCrono | null> {
  const { itens, deps } = await listarCronograma(projeto.id);
  if (!itens.length) return null;
  const usados = new Set(itens.map(i => i.mapaId).filter((x): x is string => !!x));
  const areas = await areasDosMapas(pxs.filter(x => usados.has(x.id)), revs, parametrosDe);
  return resumoParaEstudo(itens, deps, areas, projeto.data_partida);
}

/** `linhasOrcamentos`: linhas dos orçamentos de OpEx do projeto que o estudo usa (somam-se ao OpEx próprio do estudo). */
export function entradaDoEstudo(e: Estudo, linhas: LinhaEstudo[], totaisMapas: Record<string, number>, p: Parametros, linhasOrcamentos: LinhaEstudo[] = [], crono: ResumoCrono | null = null): EntradaEstudo {
  const { premissas, capex } = comCronograma(e, crono);
  return {
    tipo: e.tipo, premissas, capex, linhas: [...linhasOrcamentos, ...linhas], cambio: p.cambio,
    capexMapas: capex.mapas.reduce((s, id) => s + (totaisMapas[id] ?? 0), 0),
  };
}

/** Linhas (em ordem) dos orçamentos de OpEx escolhidos pelo estudo. */
export async function linhasDosOrcamentos(e: Estudo): Promise<LinhaEstudo[]> {
  const ids = normalizarOpex(e.opex).orcamentos;
  const por = await listarLinhasOpex(ids);
  return ids.flatMap(id => por[id] ?? []);
}

/** Premissas e CapEx "efetivos" do estudo: se está vinculado ao cronograma, anos de obra, ano 1 e desembolso vêm dele. */
export function comCronograma(e: Estudo, crono: ResumoCrono | null) {
  const premissas = normalizarPremissas(e.premissas), capex = normalizarCapex(e.capex);
  if (!capex.vinculoCronograma || !crono) return { premissas, capex, vinculado: false };
  return {
    premissas: { ...premissas, anosObra: crono.anosObra, anoBase: crono.anoBase },
    capex: crono.fracoes.length ? { ...capex, desembolso: crono.fracoes } : capex,
    vinculado: true,
  };
}

export async function entradaCompleta(e: Estudo, totaisMapas: Record<string, number>, p: Parametros, crono: ResumoCrono | null = null) {
  const [linhas, orc] = await Promise.all([listarLinhasEstudo(e.id), linhasDosOrcamentos(e)]);
  return entradaDoEstudo(e, linhas, totaisMapas, p, orc, crono);
}
