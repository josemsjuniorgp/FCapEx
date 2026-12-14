/**
 * Cronograma do projeto: EAP (pacotes, atividades, marcos) + dependências Término → Início (com defasagem em dias).
 * Cálculo do caminho crítico (CPM): início/término mais cedo e mais tarde, folga, atividades críticas.
 * Prazos em dias corridos, contados a partir da data de partida (dia 0). O término é exclusivo: término = início + duração.
 * Desembolso do CapEx: o custo de cada atividade é distribuído linearmente entre o início e o término dela;
 * os anos de obra são janelas de 365 dias a partir da data de partida.
 */

export type TipoCrono = 'pacote' | 'atividade' | 'marco';
export type CustoModo = 'nenhum' | 'valor' | 'mapa';
export const DIAS_ANO = 365;

export interface ItemCrono {
  id: string;
  posicao: number;
  nivel: number;            // 1 = primeiro nível da EAP
  tipo: TipoCrono;
  nome: string;
  duracao: number;          // dias corridos (marco = 0; pacote ignora)
  custoModo: CustoModo;
  custoValor: number | null;
  mapaId: string | null;    // Mapa de Preços de onde vem o custo
  area: string;             // Área do Mapa
  pct: number;              // fração da área que cabe a esta atividade (0–1)
}
export interface DepCrono { id: string; atividade: string; predecessora: string; defasagem: number }

export const NIVEL_MAX = 6;

/** Itens na ordem da EAP. */
export const ordenar = (itens: ItemCrono[]) => [...itens].sort((a, b) => a.posicao - b.posicao);

export interface Estrutura {
  ordem: ItemCrono[];
  codigo: Map<string, string>;              // id → 1, 1.1, 1.1.1
  pai: Map<string, string | null>;          // id → id do pacote pai
  filhos: Map<string, string[]>;            // id do pacote → ids de todos os descendentes (na ordem)
}

/** Numera a EAP e acha pai e descendentes de cada linha (a linha seguinte de nível maior pertence ao pacote acima). */
export function estrutura(itens: ItemCrono[]): Estrutura {
  const ordem = ordenar(itens);
  const codigo = new Map<string, string>(), pai = new Map<string, string | null>(), filhos = new Map<string, string[]>();
  const cont: number[] = [];
  const pilha: { id: string; nivel: number }[] = [];
  for (const it of ordem) {
    cont.length = it.nivel;                       // zera os níveis mais fundos
    for (let i = 0; i < it.nivel; i++) cont[i] = cont[i] ?? 0;
    cont[it.nivel - 1]++;
    codigo.set(it.id, cont.slice(0, it.nivel).join('.'));
    while (pilha.length && pilha[pilha.length - 1].nivel >= it.nivel) pilha.pop();
    pai.set(it.id, pilha.length ? pilha[pilha.length - 1].id : null);
    for (const p of pilha) filhos.get(p.id)!.push(it.id);
    if (it.tipo === 'pacote') { filhos.set(it.id, []); pilha.push({ id: it.id, nivel: it.nivel }); }
  }
  return { ordem, codigo, pai, filhos };
}

/** Maior nível que a linha de índice `i` pode ter: no máximo um nível abaixo do pacote imediatamente acima (ou o mesmo nível se for atividade). */
export function nivelMaximo(ordem: ItemCrono[], i: number): number {
  if (i === 0) return 1;
  const ant = ordem[i - 1];
  return Math.min(NIVEL_MAX, ant.tipo === 'pacote' ? ant.nivel + 1 : ant.nivel);
}

export interface LinhaCalc {
  es: number; ef: number;            // início e término mais cedo (dias desde a partida; ef exclusivo)
  ls: number; lf: number;            // mais tarde
  folga: number;
  critico: boolean;
}
export interface ResultadoCrono {
  estrutura: Estrutura;
  linhas: Map<string, LinhaCalc>;    // atividades, marcos e (resumo) pacotes
  total: number;                     // dias até o fim do caminho crítico
  ciclo: boolean;                    // dependências em círculo: sem cálculo
  nCriticas: number;
}

const folha = (it: ItemCrono) => it.tipo !== 'pacote';

/** Caminho crítico (CPM) com dependências Término → Início e defasagem (pode ser negativa; o início nunca antes do dia 0). */
export function calcularCronograma(itens: ItemCrono[], deps: DepCrono[]): ResultadoCrono {
  const est = estrutura(itens);
  const folhas = est.ordem.filter(folha);
  const dur = (it: ItemCrono) => (it.tipo === 'marco' ? 0 : Math.max(0, Math.round(it.duracao)));
  const ids = new Set(folhas.map(f => f.id));
  const validas = deps.filter(d => ids.has(d.atividade) && ids.has(d.predecessora) && d.atividade !== d.predecessora);
  const preds = new Map<string, DepCrono[]>(), sucs = new Map<string, DepCrono[]>();
  for (const f of folhas) { preds.set(f.id, []); sucs.set(f.id, []); }
  for (const d of validas) { preds.get(d.atividade)!.push(d); sucs.get(d.predecessora)!.push(d); }

  // ordem topológica (Kahn); sobra de nós = ciclo
  const grau = new Map(folhas.map(f => [f.id, preds.get(f.id)!.length]));
  const fila = folhas.filter(f => grau.get(f.id) === 0).map(f => f.id);
  const topo: string[] = [];
  while (fila.length) {
    const id = fila.shift()!; topo.push(id);
    for (const d of sucs.get(id)!) { const g = grau.get(d.atividade)! - 1; grau.set(d.atividade, g); if (g === 0) fila.push(d.atividade); }
  }
  const linhas = new Map<string, LinhaCalc>();
  if (topo.length < folhas.length) return { estrutura: est, linhas, total: 0, ciclo: true, nCriticas: 0 };

  const porId = new Map(folhas.map(f => [f.id, f]));
  const ES = new Map<string, number>(), EF = new Map<string, number>();
  for (const id of topo) {
    const es = Math.max(0, ...preds.get(id)!.map(d => EF.get(d.predecessora)! + d.defasagem));
    ES.set(id, es); EF.set(id, es + dur(porId.get(id)!));
  }
  const total = Math.max(0, ...EF.values());
  const LS = new Map<string, number>(), LF = new Map<string, number>();
  for (const id of [...topo].reverse()) {
    const lf = Math.min(total, ...sucs.get(id)!.map(d => LS.get(d.atividade)! - d.defasagem));
    LF.set(id, lf); LS.set(id, lf - dur(porId.get(id)!));
  }
  let nCriticas = 0;
  for (const f of folhas) {
    const folga = LS.get(f.id)! - ES.get(f.id)!;
    linhas.set(f.id, { es: ES.get(f.id)!, ef: EF.get(f.id)!, ls: LS.get(f.id)!, lf: LF.get(f.id)!, folga, critico: folga === 0 });
    if (folga === 0 && f.tipo === 'atividade') nCriticas++;
  }
  // pacotes: resumo dos descendentes
  for (const it of est.ordem.filter(i => i.tipo === 'pacote')) {
    const fs = est.filhos.get(it.id)!.filter(id => ids.has(id)).map(id => linhas.get(id)!);
    if (!fs.length) continue;
    const es = Math.min(...fs.map(f => f.es)), ef = Math.max(...fs.map(f => f.ef));
    linhas.set(it.id, { es, ef, ls: Math.min(...fs.map(f => f.ls)), lf: Math.max(...fs.map(f => f.lf)), folga: Math.min(...fs.map(f => f.folga)), critico: fs.some(f => f.critico) });
  }
  return { estrutura: est, linhas, total, ciclo: false, nCriticas };
}

/** Criaria um ciclo ligar `predecessora` → `atividade`? (a atividade já é, direta ou indiretamente, anterior à predecessora) */
export function criaCiclo(deps: DepCrono[], atividade: string, predecessora: string): boolean {
  if (atividade === predecessora) return true;
  const visto = new Set<string>(), pilha = [predecessora];
  while (pilha.length) {
    const x = pilha.pop()!;
    if (x === atividade) return true;
    if (visto.has(x)) continue;
    visto.add(x);
    for (const d of deps) if (d.atividade === x) pilha.push(d.predecessora);
  }
  return false;
}

// ------------------------------------------------------------------ custo e desembolso
/** Totais (R$) de cada Área de cada Mapa: mapaId → área → total geral. */
export type AreasDosMapas = Record<string, Record<string, number>>;

export function custoDoItem(it: ItemCrono, areas: AreasDosMapas): number {
  if (it.tipo === 'pacote') return 0;
  if (it.custoModo === 'valor') return it.custoValor ?? 0;
  if (it.custoModo === 'mapa' && it.mapaId) return (areas[it.mapaId]?.[it.area] ?? 0) * it.pct;
  return 0;
}

export interface Desembolso {
  anos: number[];            // R$ em cada ano de obra (janelas de 365 dias a partir da partida)
  total: number;
  fracoes: number[];         // anos / total (vazio se não há custo)
  anosObra: number;          // quantos anos de obra o cronograma ocupa (parcial conta como ano)
  tempos: (number | null)[]; // momento médio do gasto em cada ano de obra, em anos desde a partida (null = ano sem custo)
}

/** Custo de cada atividade distribuído linearmente do início ao término; custo de duração 0 cai no dia do início. */
export function desembolsoPorAno(itens: ItemCrono[], r: ResultadoCrono, areas: AreasDosMapas): Desembolso {
  const anosObra = r.ciclo || r.total <= 0 ? 0 : Math.ceil(r.total / DIAS_ANO);
  const n = Math.max(1, anosObra);
  const anos = new Array<number>(n).fill(0), diaXvalor = new Array<number>(n).fill(0);
  for (const it of itens) {
    const c = custoDoItem(it, areas), l = r.linhas.get(it.id);
    if (!c || !l) continue;
    if (l.ef <= l.es) { const a = Math.min(n - 1, Math.floor(l.es / DIAS_ANO)); anos[a] += c; diaXvalor[a] += c * l.es; continue; }
    const d = l.ef - l.es;
    for (let a = Math.floor(l.es / DIAS_ANO); a * DIAS_ANO < l.ef; a++) {
      const ini = Math.max(l.es, a * DIAS_ANO), fim = Math.min(l.ef, (a + 1) * DIAS_ANO), sobra = fim - ini, i = Math.min(n - 1, a);
      anos[i] += c * sobra / d; diaXvalor[i] += c * sobra / d * (ini + fim) / 2;
    }
  }
  const total = anos.reduce((s, v) => s + v, 0);
  const tempos = anos.map((v, i) => (v > 0 ? diaXvalor[i] / v / DIAS_ANO : null));
  return { anos, total, fracoes: total > 0 ? anos.map(v => v / total) : [], anosObra, tempos };
}

// ------------------------------------------------------------------ datas (ISO yyyy-mm-dd, em UTC para não depender do fuso)
const MS = 86_400_000;
const paraMs = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const somarDias = (iso: string, dias: number) => new Date(paraMs(iso) + dias * MS).toISOString().slice(0, 10);
export const dataBr = (iso: string) => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y.slice(2)}`; };
export const dataBrCompleta = (iso: string) => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; };
export const anoDe = (iso: string) => Number(iso.slice(0, 4));
export const mesAno = (iso: string) => { const [y, m] = iso.split('-'); return `${m}/${y.slice(2)}`; };
/** Meses aproximados (30,44 dias). */
export const emMeses = (dias: number) => dias / 30.44;

// ------------------------------------------------------------------ ligação com o estudo (Modelo de Negócio)
export interface ResumoCrono {
  anosObra: number;          // anos de obra do cronograma (parcial conta como ano)
  fracoes: number[];         // desembolso do CapEx por ano de obra, em fração (vazio = cronograma sem custo)
  anoBase: number;           // ano-calendário da data de partida
  partida: string;           // data de partida (ISO), de onde se contam os anos de obra
  totalDias: number;
  fracaoTransicao: number;   // 0 = a operação começa no início de um ano; senão, a parte do último ano de obra que já está em operação
  calendario: Record<number, number>; // custo do cronograma por ano-calendário (R$, exato, dia a dia)
  custoTotal: number;        // soma dos custos das atividades (R$)
  tempos: (number | null)[]; // momento médio do gasto em cada ano de obra, em anos desde a partida (null = ano sem custo)
}

/** Parte do último ano de obra em que a operação já está rodando (0 se a obra termina em ano inteiro). */
export const fracaoTransicaoDe = (totalDias: number) => (totalDias <= 0 || totalDias % DIAS_ANO === 0 ? 0 : (DIAS_ANO - (totalDias % DIAS_ANO)) / DIAS_ANO);

/** Soma `valor` em `acc` por ano-calendário, espalhado linearmente nos dias [de, ate) contados da data de partida (ate ≤ de: cai no dia `de`). */
export function repartirNoCalendario(valor: number, de: number, ate: number, partida: string, acc: Record<number, number>) {
  if (!valor) return;
  if (ate <= de) { const y = anoDe(somarDias(partida, de)); acc[y] = (acc[y] ?? 0) + valor; return; }
  const total = ate - de;
  for (let y = anoDe(somarDias(partida, de)); y <= anoDe(somarDias(partida, ate - 1)); y++) {
    const a = Math.max(de, diasEntre(partida, `${y}-01-01`)), b = Math.min(ate, diasEntre(partida, `${y + 1}-01-01`));
    if (b > a) acc[y] = (acc[y] ?? 0) + valor * (b - a) / total;
  }
}

/** CapEx por ano-calendário a partir do desembolso por ano de obra (janelas de 365 dias da partida), proporcional aos dias. */
export function capexPorAnoCalendario(porAnoDeObra: number[], partida: string): Record<number, number> {
  const acc: Record<number, number> = {};
  porAnoDeObra.forEach((v, i) => repartirNoCalendario(v, DIAS_ANO * i, DIAS_ANO * (i + 1), partida, acc));
  return acc;
}

/** CapEx do cronograma por ano-calendário, atividade a atividade (exato). */
export function desembolsoPorAnoCalendario(itens: ItemCrono[], r: ResultadoCrono, areas: AreasDosMapas, partida: string): Record<number, number> {
  const acc: Record<number, number> = {};
  if (r.ciclo) return acc;
  for (const it of itens) {
    const l = r.linhas.get(it.id);
    if (l) repartirNoCalendario(custoDoItem(it, areas), l.es, l.ef, partida, acc);
  }
  return acc;
}
/** O que o estudo herda do cronograma; null se o cronograma está vazio ou em círculo. */
export function resumoParaEstudo(itens: ItemCrono[], deps: DepCrono[], areas: AreasDosMapas, partida: string): ResumoCrono | null {
  const r = calcularCronograma(itens, deps);
  if (r.ciclo || r.total <= 0) return null;
  const d = desembolsoPorAno(itens, r, areas);
  return {
    anosObra: d.anosObra, fracoes: d.fracoes, anoBase: anoDe(partida), partida, totalDias: r.total, fracaoTransicao: fracaoTransicaoDe(r.total),
    calendario: desembolsoPorAnoCalendario(itens, r, areas, partida), custoTotal: d.total, tempos: d.tempos,
  };
}
/** Dias corridos de `de` até `ate` (datas ISO). */
export const diasEntre = (de: string, ate: string) => Math.round((paraMs(ate) - paraMs(de)) / MS);

// ------------------------------------------------------------------ data do gasto por Área (Escalation)
/**
 * Data prevista do gasto de cada Área de um Mapa, lida do Cronograma: as atividades que apontam para a Área daquele Mapa
 * (custo vindo do Mapa) dão a data (início, meio ou término mais cedo). Se a Área está em várias atividades, vale a média
 * ponderada pela fração (%) de cada uma. Sem Área, sem atividade ligada ou com dependências em círculo, a Área fica de fora.
 * Dias contados a partir da data de partida do projeto.
 */
export function gastoPorArea(itens: ItemCrono[], deps: DepCrono[], mapaId: string, partida: string, ponto: 'inicio' | 'meio' | 'fim'): Record<string, string> {
  if (!mapaId || !/^\d{4}-\d{2}-\d{2}$/.test(partida)) return {};
  const r = calcularCronograma(itens, deps);
  if (r.ciclo) return {};
  const soma = new Map<string, { peso: number; dias: number; pesoIgual: number; diasIgual: number }>();
  for (const it of itens) {
    const area = it.area.trim();
    if (it.tipo === 'pacote' || it.custoModo !== 'mapa' || it.mapaId !== mapaId || !area) continue;
    const l = r.linhas.get(it.id);
    if (!l) continue;
    const dia = ponto === 'inicio' ? l.es : ponto === 'fim' ? l.ef : (l.es + l.ef) / 2;
    const a = soma.get(area) ?? { peso: 0, dias: 0, pesoIgual: 0, diasIgual: 0 };
    a.peso += it.pct; a.dias += it.pct * dia; a.pesoIgual += 1; a.diasIgual += dia;
    soma.set(area, a);
  }
  const saida: Record<string, string> = {};
  for (const [area, a] of soma) {
    const dia = a.peso > 0 ? a.dias / a.peso : a.diasIgual / a.pesoIgual;   // fração 0 em todas: média simples
    saida[area] = somarDias(partida, Math.round(dia));
  }
  return saida;
}
