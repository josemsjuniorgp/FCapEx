/**
 * Carteira de estudos: ranking por índice de lucratividade (IL = VPL ÷ VP do CapEx) e seleção dentro do orçamento disponível,
 * ano a ano (ano-calendário). Regras: um estudo por projeto (as demais alternativas ficam de fora); estudo com VPL ≤ 0 fica de fora,
 * salvo decisão "forçar entrada"; "excluir" tira o estudo da disputa. Só o CapEx inicial conta no orçamento (sem reinvestimentos).
 */
export type Decisao = 'forcar' | 'excluir';                        // sem decisão = automática
export type OrcamentoAnual = Record<number, number>;               // R$ por ano-calendário (ano sem valor = sem orçamento)

export interface Candidato {
  id: string;
  projeto: string;
  vpl: number;                                                     // R$
  il: number | null;                                               // VPL ÷ VP do CapEx (null sem CapEx)
  capex: number;                                                   // R$ (total do CapEx inicial)
  porAno: Record<number, number>;                                  // CapEx por ano-calendário (R$)
}

export type Situacao =
  | { tipo: 'financiado' }
  | { tipo: 'forcado' }
  | { tipo: 'sem-orcamento'; excede: Record<number, number> }      // quanto estoura em cada ano (R$)
  | { tipo: 'alternativa'; entrou: string }                        // id do estudo do mesmo projeto que já entrou
  | { tipo: 'vpl-negativo' }
  | { tipo: 'excluido' };

export interface Selecao {
  financiados: string[];
  situacao: Record<string, Situacao>;
  uso: Record<number, number>;                                     // CapEx da carteira por ano (R$)
  vpl: number;
  capex: number;
  estouros: Record<number, number>;                                // anos em que decisões "forçar" passam do orçamento (R$ acima)
}

const EPS = 1e-6;
const anosDe = (cs: Candidato[], orc: OrcamentoAnual) =>
  [...new Set([...Object.keys(orc).map(Number), ...cs.flatMap(c => Object.keys(c.porAno).map(Number))])].sort((a, b) => a - b);
const somaAno = (uso: Record<number, number>, c: Candidato) => { const r = { ...uso }; for (const [a, v] of Object.entries(c.porAno)) r[+a] = (r[+a] ?? 0) + v; return r; };
/** Quanto o uso passa do orçamento, por ano (só anos que estouram). */
export function excesso(uso: Record<number, number>, orc: OrcamentoAnual): Record<number, number> {
  const e: Record<number, number> = {};
  for (const a of Object.keys(uso).map(Number)) { const x = uso[a] - (orc[a] ?? 0); if (x > EPS) e[a] = x; }
  return e;
}
const ilDe = (c: Candidato) => c.il ?? -Infinity;
/** Ordem do ranking: maior IL primeiro (empate: maior VPL). */
export const porIL = (a: Candidato, b: Candidato) => ilDe(b) - ilDe(a) || b.vpl - a.vpl;

/** Seleção "automática": decisões forçadas primeiro; depois, do maior IL para o menor, enquanto couber no orçamento de cada ano. */
export function selecionarPorIL(cands: Candidato[], orc: OrcamentoAnual, decisoes: Record<string, Decisao> = {}): Selecao {
  const situacao: Record<string, Situacao> = {};
  const financiados: string[] = [];
  const projetoEscolhido = new Map<string, string>();
  let uso: Record<number, number> = {};
  const ordem = [...cands].sort(porIL);
  const entra = (c: Candidato, forcado: boolean) => {
    financiados.push(c.id); projetoEscolhido.set(c.projeto, c.id); uso = somaAno(uso, c);
    situacao[c.id] = forcado ? { tipo: 'forcado' } : { tipo: 'financiado' };
  };
  // 1) forçados (um por projeto)
  for (const c of ordem.filter(x => decisoes[x.id] === 'forcar')) {
    if (projetoEscolhido.has(c.projeto)) situacao[c.id] = { tipo: 'alternativa', entrou: projetoEscolhido.get(c.projeto)! };
    else entra(c, true);
  }
  const estouros = excesso(uso, orc);
  // 2) automáticos, por IL
  for (const c of ordem) {
    if (situacao[c.id]) continue;
    if (decisoes[c.id] === 'excluir') { situacao[c.id] = { tipo: 'excluido' }; continue; }
    if (projetoEscolhido.has(c.projeto)) { situacao[c.id] = { tipo: 'alternativa', entrou: projetoEscolhido.get(c.projeto)! }; continue; }
    if (c.vpl <= EPS) { situacao[c.id] = { tipo: 'vpl-negativo' }; continue; }
    const novo = somaAno(uso, c), ex = excesso(novo, orc);
    // só conta o estouro causado por este estudo (os anos que os forçados já estouravam não o barram por si sós)
    const proprio: Record<number, number> = {};
    for (const [a, v] of Object.entries(ex)) if ((c.porAno[+a] ?? 0) > EPS) proprio[+a] = v;
    if (Object.keys(proprio).length) situacao[c.id] = { tipo: 'sem-orcamento', excede: proprio };
    else entra(c, false);
  }
  const por = new Map(cands.map(c => [c.id, c]));
  return {
    financiados, situacao, uso, estouros,
    vpl: financiados.reduce((s, id) => s + por.get(id)!.vpl, 0),
    capex: financiados.reduce((s, id) => s + por.get(id)!.capex, 0),
  };
}

export interface Otimo { ids: string[]; vpl: number; limitada: boolean }

/**
 * Combinação que maximiza o VPL dentro do orçamento de cada ano (uma alternativa por projeto; "forçar" fica dentro, "excluir" fora,
 * VPL ≤ 0 fora). Busca em profundidade com corte por orçamento e por limite superior; parte da seleção por IL como piso.
 * Se passar de `limite` nós, devolve o melhor achado e `limitada: true`.
 */
export function melhorCombinacao(cands: Candidato[], orc: OrcamentoAnual, decisoes: Record<string, Decisao> = {}, limite = 200_000): Otimo {
  const piso = selecionarPorIL(cands, orc, decisoes);
  const anos = anosDe(cands, orc);
  // forçados fixam o grupo (projeto) deles; o teto de cada ano nunca fica abaixo do que os forçados já usam
  const forcados = cands.filter(c => decisoes[c.id] === 'forcar' && piso.situacao[c.id]?.tipo === 'forcado');
  let base: Record<number, number> = {};
  for (const c of forcados) base = somaAno(base, c);
  const teto: Record<number, number> = {};
  for (const a of anos) teto[a] = Math.max(orc[a] ?? 0, base[a] ?? 0);
  const fixos = new Set(forcados.map(c => c.projeto));
  const grupos = new Map<string, Candidato[]>();
  for (const c of cands) {
    if (decisoes[c.id] === 'excluir' || fixos.has(c.projeto) || c.vpl <= EPS) continue;
    (grupos.get(c.projeto) ?? grupos.set(c.projeto, []).get(c.projeto)!).push(c);
  }
  // projetos em ordem do melhor IL (acha boas soluções cedo e poda mais); dentro de cada projeto, a alternativa de maior VPL primeiro
  const lista = [...grupos.values()].map(g => g.sort((a, b) => b.vpl - a.vpl)).sort((a, b) => Math.max(...b.map(ilDe)) - Math.max(...a.map(ilDe)));
  const restante = new Array<number>(lista.length + 1).fill(0);
  for (let i = lista.length - 1; i >= 0; i--) restante[i] = restante[i + 1] + lista[i][0].vpl;
  // limite superior: relaxa o orçamento por ano para um orçamento total (soma das folgas) e a escolha única por projeto;
  // enche essa folga com os itens de maior VPL por real de CapEx (mochila fracionária) — sempre ≥ ao ótimo verdadeiro
  const itens = lista.flatMap((g, gi) => g.map(c => ({ gi, vpl: c.vpl, capex: c.capex }))).sort((a, b) => b.vpl / Math.max(b.capex, 1e-9) - a.vpl / Math.max(a.capex, 1e-9));
  const limiteSup = (i: number, folga: number) => {
    let v = 0, f = folga;
    for (const it of itens) {
      if (it.gi < i) continue;
      if (it.capex <= f) { v += it.vpl; f -= it.capex; } else { v += it.vpl * (f / Math.max(it.capex, 1e-9)); break; }
    }
    return v;
  };
  const folgaTotal = (uso: Record<number, number>) => anos.reduce((s, a) => s + Math.max(0, teto[a] - (uso[a] ?? 0)), 0);
  const vplForcados = forcados.reduce((s, c) => s + c.vpl, 0);
  let melhor = { ids: piso.financiados, vpl: piso.vpl };
  let nos = 0, limitada = false;
  const atual: string[] = [];
  const cabe = (uso: Record<number, number>) => anos.every(a => (uso[a] ?? 0) <= teto[a] + EPS);
  const busca = (i: number, uso: Record<number, number>, vpl: number) => {
    if (limitada) return;
    if (++nos > limite) { limitada = true; return; }
    if (vpl > melhor.vpl + EPS) melhor = { ids: [...forcados.map(c => c.id), ...atual], vpl };
    if (i >= lista.length || vpl + restante[i] <= melhor.vpl + EPS || vpl + limiteSup(i, folgaTotal(uso)) <= melhor.vpl + EPS) return;
    for (const c of lista[i]) {
      const novo = somaAno(uso, c);
      if (!cabe(novo)) continue;
      atual.push(c.id); busca(i + 1, novo, vpl + c.vpl); atual.pop();
    }
    busca(i + 1, uso, vpl);                                        // este projeto fica de fora
  };
  busca(0, base, vplForcados);
  return { ids: melhor.ids, vpl: melhor.vpl, limitada };
}

/** Decisões que transformam uma combinação em decisões fixas: quem entra = forçar; os demais candidatos (VPL > 0) = excluir. */
export function decisoesDaCombinacao(cands: Candidato[], ids: string[]): Record<string, Decisao> {
  const d: Record<string, Decisao> = {};
  for (const c of cands) d[c.id] = ids.includes(c.id) ? 'forcar' : 'excluir';
  return d;
}

/** Normaliza decisões vindas do banco (jsonb): só valores válidos de estudos que ainda existem. */
export function normalizarDecisoes(raw: unknown, existentes?: Set<string>): Record<string, Decisao> {
  const out: Record<string, Decisao> = {};
  if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if ((v === 'forcar' || v === 'excluir') && (!existentes || existentes.has(k))) out[k] = v;
  }
  return out;
}
export function normalizarOrcamento(raw: unknown): OrcamentoAnual {
  const out: OrcamentoAnual = {};
  if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const a = Number(k), x = Number(v);
    if (Number.isInteger(a) && a >= 1900 && a <= 2200 && Number.isFinite(x) && x >= 0) out[a] = x;
  }
  return out;
}
