/** Dados de apoio dos estudos: total geral dos Mapas de Preços (revisão em edição) e entrada do cálculo. */
import { lerDatasDoMapa, listarCronograma, listarItens, listarLinhasEstudo, listarLinhasOpex, type Estudo, type Projeto, type Px, type Revisao } from '../dados/api';
import { calcular, totais } from '../dominio/calculo';
import { escalationDaLinha } from '../dominio/escalation';
import { datasDaRevisao } from '../dominio/revisoes';
import { calcularMaturidade, type Maturidade } from '../dominio/maturidade';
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

/** Num passe só por Mapa: total geral, total por Área e maturidade (preço firme) da revisão em edição (ou da última emitida). */
export interface DadosDoMapa { total: number; areas: Record<string, number>; mat: Maturidade }
export async function dadosDosMapas(pxs: Px[], revs: Revisao[], parametrosDe: (projetoId: string) => { p: Parametros } | null): Promise<Record<string, DadosDoMapa>> {
  const pares = await Promise.all(pxs.map(async x => {
    const dele = revs.filter(r => r.px_id === x.id);
    const rev = dele.find(r => !r.emitida_em) ?? dele.sort((a, b) => b.numero - a.numero)[0];
    const p = parametrosDe(x.projeto_id)?.p;
    const vazio: DadosDoMapa = { total: 0, areas: {}, mat: { total: 0, firme: 0, pct: null, porOrigem: {}, linhas: 0, semOrigem: 0 } };
    if (!rev || !p) return [x.id, vazio] as const;
    const cols = new Set(x.colunas), itens = await listarItens(rev.id);
    const res = new Map(itens.map(i => [i.id, calcular(i, p, cols)]));
    const areas: Record<string, number> = {};
    let total = 0;
    for (const it of itens) { const g = res.get(it.id)!.ger; if (g) { total += g; const a = it.area || '(sem área)'; areas[a] = (areas[a] ?? 0) + g; } }
    return [x.id, { total, areas, mat: calcularMaturidade(itens, res) }] as const;
  }));
  return Object.fromEntries(pares);
}

/** Resumo do cronograma de um projeto, com as áreas dos Mapas já calculadas (evita ler os itens de novo). */
export async function resumoComAreas(projeto: Projeto, areas: AreasDosMapas): Promise<ResumoCrono | null> {
  const { itens, deps } = await listarCronograma(projeto.id);
  return itens.length ? resumoParaEstudo(itens, deps, areas, projeto.data_partida) : null;
}

/** O que o cronograma do projeto dá ao estudo (anos de obra, ano 1 e desembolso); null se o projeto não tem cronograma calculável. */
export async function resumoDoCronograma(projeto: Projeto, pxs: Px[], revs: Revisao[], parametrosDe: (projetoId: string) => { p: Parametros } | null): Promise<ResumoCrono | null> {
  const { itens, deps } = await listarCronograma(projeto.id);
  if (!itens.length) return null;
  const usados = new Set(itens.map(i => i.mapaId).filter((x): x is string => !!x));
  const areas = await areasDosMapas(pxs.filter(x => usados.has(x.id)), revs, parametrosDe);
  return resumoParaEstudo(itens, deps, areas, projeto.data_partida);
}

/** Escalation + efeito cambial (R$) de cada Mapa, por ano-calendário do gasto: mapaId → ano → valor. Só o regime nominal do CapEx usa. */
export type EscalacaoMapas = Record<string, Record<number, number>>;

/**
 * Soma, por ano-calendário da data do gasto, o escalation e o efeito cambial das linhas de cada Mapa (revisão em edição, ou a última
 * emitida, com as datas da emissão). Mapa sem data do gasto nas linhas não tem escalation.
 */
export async function escalacaoDosMapas(pxs: Px[], revs: Revisao[], parametrosDe: (projetoId: string) => { p: Parametros } | null): Promise<EscalacaoMapas> {
  const pares = await Promise.all(pxs.map(async x => {
    const dele = revs.filter(r => r.px_id === x.id);
    const rev = dele.find(r => !r.emitida_em) ?? dele.sort((a, b) => b.numero - a.numero)[0];
    const p = parametrosDe(x.projeto_id)?.p;
    const porAno: Record<number, number> = {};
    if (rev && p) {
      const cols = new Set(x.colunas), datas = datasDaRevisao(await lerDatasDoMapa(x.id), rev.emitida_em ? rev.parametros_congelados : null);
      for (const it of await listarItens(rev.id)) {
        const r = calcular(it, p, cols, datas);
        const v = (r.escv ?? 0) + (r.camv ?? 0);
        const gasto = escalationDaLinha(it, p.escalations ?? [], datas, { cpus: p.cpus, cambio: p.cambio }).gasto;
        if (v && gasto) { const ano = Number(gasto.slice(0, 4)); porAno[ano] = (porAno[ano] ?? 0) + v; }
      }
    }
    return [x.id, porAno] as const;
  }));
  return Object.fromEntries(pares);
}

/** Lê o escalation dos Mapas só se algum dos estudos usa o regime nominal do CapEx (senão devolve vazio, sem ler os itens). */
export async function escalacaoSeNominal(estudos: Pick<Estudo, 'capex'>[], pxs: Px[], revs: Revisao[], parametrosDe: (projetoId: string) => { p: Parametros } | null): Promise<EscalacaoMapas> {
  const usados = new Set(estudos.flatMap(e => { const c = normalizarCapex(e.capex); return c.regime === 'nominal' ? c.mapas : []; }));
  return usados.size ? escalacaoDosMapas(pxs.filter(x => usados.has(x.id)), revs, parametrosDe) : {};
}

/** `linhasOrcamentos`: linhas dos orçamentos de OpEx do projeto que o estudo usa (somam-se ao OpEx próprio do estudo). */
export function entradaDoEstudo(e: Estudo, linhas: LinhaEstudo[], totaisMapas: Record<string, number>, p: Parametros, linhasOrcamentos: LinhaEstudo[] = [], crono: ResumoCrono | null = null, escalacao: EscalacaoMapas = {}): EntradaEstudo {
  const { premissas, capex, fracaoTransicao } = comCronograma(e, crono);
  let escalacaoPorAno: number[] | undefined;
  if (capex.regime === 'nominal') {
    // cada valor cai no ano do projeto da data do gasto (antes do ano 1 = ano 1; depois do horizonte = último ano)
    const n = Math.max(1, premissas.anosObra + premissas.anosOperacao);
    escalacaoPorAno = Array.from({ length: n }, () => 0);
    for (const id of capex.mapas) for (const [ano, v] of Object.entries(escalacao[id] ?? {}))
      escalacaoPorAno[Math.min(n, Math.max(1, Number(ano) - premissas.anoBase + 1)) - 1] += v;
  }
  return {
    tipo: e.tipo, premissas, capex, linhas: [...linhasOrcamentos, ...linhas], cambio: p.cambio, fracaoTransicao,
    capexMapas: capex.mapas.reduce((s, id) => s + (totaisMapas[id] ?? 0), 0),
    ...(escalacaoPorAno ? { escalacaoPorAno } : {}),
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
  if (!capex.vinculoCronograma || !crono) return { premissas, capex, vinculado: false, fracaoTransicao: 0 };
  return {
    premissas: { ...premissas, anosObra: crono.anosObra, anoBase: crono.anoBase },
    capex: crono.fracoes.length ? { ...capex, desembolso: crono.fracoes } : capex,
    vinculado: true,
    fracaoTransicao: capex.semTransicao ? 0 : crono.fracaoTransicao,   // 0 = sem ano de transição
  };
}

export async function entradaCompleta(e: Estudo, totaisMapas: Record<string, number>, p: Parametros, crono: ResumoCrono | null = null, escalacao: EscalacaoMapas = {}) {
  const [linhas, orc] = await Promise.all([listarLinhasEstudo(e.id), linhasDosOrcamentos(e)]);
  return entradaDoEstudo(e, linhas, totaisMapas, p, orc, crono, escalacao);
}
