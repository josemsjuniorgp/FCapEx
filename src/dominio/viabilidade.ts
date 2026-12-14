/**
 * Estudo de Viabilidade: CapEx + OpEx + Receitas (ou Economias) → fluxo de caixa anual, VPL, TIR, payback, custo do
 * ciclo de vida, sensibilidade (tornado) e cenários. Valores em termos reais (moeda de hoje), fim de ano.
 *
 * Anos do projeto: 1..anosObra = obra (CapEx); anosObra+1..anosObra+anosOperacao = operação.
 * Ano de transição (estudo ligado ao Cronograma): se a operação começa no meio do ano `anosObra`, esse ano recebe CapEx e já opera
 * `fracaoTransicao` do ano (receita e OpEx proporcionais, com a rampa de partida; depreciação do CapEx começa nele, proporcional).
 * Linha (OpEx/receita/economia): quantidade × preço × câmbio da moeda, por ano, entre ano_inicio e ano_fim,
 *   × rampa (só linhas variáveis, nos primeiros anos de operação) × (1 + reajuste real)^(anos desde o início);
 *   receita: menos a dedução sobre a venda (impostos sobre receita).
 * Caixa do ano = receita líquida + economia − OpEx − IR/CSLL − CapEx − reinvestimentos (+ valor residual no último ano).
 * IR/CSLL = alíquota × máx(0, EBITDA − depreciação); depreciação linear do CapEx (e de cada reinvestimento).
 */
export type TipoEstudo = 'receita' | 'economia';
export type Secao = 'opex' | 'receita' | 'economia';

export interface AjusteCenario { preco: number; volume: number; capex: number; opex: number }

/** Incentivo fiscal sobre o IR: reduz, por um período, a parte da alíquota que tem direito ao benefício (ex.: 75% do IRPJ, 25 p.p. dos 34%, por 10 anos). */
export interface IncentivoIR {
  ativo: boolean;
  reducao: number;                          // fração da parcela que deixa de ser paga (0,75 = 75%)
  parcela: number;                          // parte da alíquota de IR + CSLL que recebe a redução (0,25 = os 25 p.p. do IRPJ)
  anos: number;                             // duração do benefício
  inicio: 'operacao' | 'lucro' | 'ano';     // 1º ano de operação, 1º ano com lucro tributável, ou um ano do projeto
  anoInicio: number;                        // usado quando inicio = 'ano'
}
export const INCENTIVO_PADRAO: IncentivoIR = { ativo: true, reducao: 0.75, parcela: 0.25, anos: 10, inicio: 'operacao', anoInicio: 3 };
export function normalizarIncentivo(i: Partial<IncentivoIR> | null | undefined): IncentivoIR | undefined {
  if (!i || typeof i !== 'object') return undefined;
  const f = (v: unknown, pd: number, max: number) => Math.min(max, Math.max(0, typeof v === 'number' && Number.isFinite(v) ? v : pd));
  return {
    ativo: i.ativo === true, reducao: f(i.reducao, INCENTIVO_PADRAO.reducao, 1), parcela: f(i.parcela, INCENTIVO_PADRAO.parcela, 1),
    anos: Math.round(f(i.anos, INCENTIVO_PADRAO.anos, 100)), inicio: i.inicio === 'lucro' || i.inicio === 'ano' ? i.inicio : 'operacao',
    anoInicio: Math.max(1, Math.round(f(i.anoInicio, INCENTIVO_PADRAO.anoInicio, 100))),
  };
}

export interface Premissas {
  anosObra: number;
  anosOperacao: number;
  anoBase: number;           // ano-calendário do ano 1 (só para exibir)
  taxa: number;              // taxa de desconto real (0,10 = 10% a.a.)
  ir: number;                // IR + CSLL sobre o lucro (0,34)
  depreciacaoAnos: number;   // depreciação linear
  valorResidual: number;     // fração do CapEx recuperada no último ano
  rampa: number[];           // fração da capacidade nos primeiros anos de operação (ex.: [0,7; 0,9])
  incentivoIR?: IncentivoIR;  // incentivo fiscal sobre o IR (ausente = nenhum configurado)
  descontoNaData?: boolean;  // CapEx inicial descontado na data média do gasto (e não no fim do ano do projeto); ausente = fim do ano
  producaoRef?: number;      // produção anual de referência, para o custo por tonelada (0 = não informada)
  unidadeProducao?: string;  // unidade da produção de referência (padrão: t)
  cenarios: { pessimista: AjusteCenario; otimista: AjusteCenario };
}

export interface Reinvestimento { ano: number; descricao: string; valor: number }

/** Parada de manutenção recorrente: o mesmo valor repetido a cada `cada` anos, a partir de `primeiro`, até `ate` (0 = até o fim do horizonte). */
export interface ParadaRecorrente {
  id: string; descricao: string;
  valor: number;                              // por parada (R$, moeda de hoje)
  primeiro: number;                           // 1º ano da parada, contado a partir de `base`
  cada: number;                               // intervalo em anos (1 = anual)
  ate: number;                                // último ano do projeto com parada; 0 = até o fim
  base: 'projeto' | 'operacao';               // 'projeto': ano do projeto; 'operacao': 1 = primeiro ano de operação
  tratamento: 'capex' | 'despesa';            // CapEx de sustentação (deprecia) ou despesa do ano (deduz o IR no mesmo ano)
}
/** Anos do projeto (1…n) em que a parada acontece. */
export function anosDaParada(pa: ParadaRecorrente, anosObra: number, n: number): number[] {
  const ini = pa.base === 'operacao' ? anosObra + pa.primeiro : pa.primeiro;
  const fim = pa.ate > 0 ? Math.min(pa.ate, n) : n, passo = Math.max(1, Math.round(pa.cada));
  const anos: number[] = [];
  for (let t = Math.max(1, Math.round(ini)); t <= fim && anos.length < 200; t += passo) anos.push(t);
  return anos;
}
export interface CapexEstudo {
  mapas: string[];           // Mapas de Preços do projeto que compõem o CapEx
  adicional: number;         // CapEx fora dos Mapas (R$)
  adicionalDescricao: string;
  desembolso: number[];      // fração do CapEx em cada ano de obra (normalizada)
  reinvestimentos: Reinvestimento[];
  paradas?: ParadaRecorrente[];  // paradas de manutenção recorrentes
  vinculoCronograma?: boolean; // anos de obra, ano 1 e desembolso vêm do Cronograma do projeto
  semTransicao?: boolean;      // vinculado, mas sem ano de transição: a operação só começa no 1º ano inteiro depois da obra
  /**
   * Regime do CapEx dos Mapas. 'real' (padrão): Total geral, a preços da data-base de cada preço. 'nominal': soma também o escalation e o efeito
   * cambial de cada linha, no ano da data do gasto (a taxa de desconto do estudo deve ser nominal). O reajuste do OpEx segue o das linhas.
   */
  regime?: 'real' | 'nominal';
}

/** Orçamentos de OpEx do projeto que o estudo usa (o OpEx próprio do estudo fica em estudo_linhas). */
export interface OpexEstudo { orcamentos: string[] }
export function normalizarOpex(o: Partial<OpexEstudo> | null | undefined): OpexEstudo {
  return { orcamentos: Array.isArray(o?.orcamentos) ? o.orcamentos.filter(x => typeof x === 'string') : [] };
}

export interface LinhaEstudo {
  id: string;
  secao: Secao;
  posicao: number;
  titulo: boolean;
  item: string;
  descricao: string;
  comportamento: 'fixo' | 'variavel';
  unidade: string;
  quantidade: number | null;
  preco: number | null;
  moeda: string;
  anoInicio: number | null;  // vazio = primeiro ano de operação
  anoFim: number | null;     // vazio = último ano
  reajuste: number;          // real a.a.
  deducao: number;           // receitas: impostos sobre a venda (fração)
  origem: string;
  grupo?: string;            // OpEx: grupo de custo (combustíveis, mão de obra própria…)
  area?: string;             // OpEx: área do processo
  montador?: string;         // OpEx de orçamento: '' = digitada; 'mo_proprio' / 'mo_terceiro' = gerada pelo montador de mão de obra
}

export const AJUSTE_NEUTRO: AjusteCenario = { preco: 0, volume: 0, capex: 0, opex: 0 };
export const PREMISSAS_PADRAO: Premissas = {
  anosObra: 2, anosOperacao: 20, anoBase: new Date().getFullYear() + 1, taxa: 0.10, ir: 0.34, depreciacaoAnos: 10,
  valorResidual: 0, rampa: [], cenarios: {
    pessimista: { preco: -0.10, volume: -0.10, capex: 0.15, opex: 0.10 },
    otimista: { preco: 0.10, volume: 0.05, capex: -0.05, opex: -0.05 },
  },
};
export const CAPEX_PADRAO: CapexEstudo = { mapas: [], adicional: 0, adicionalDescricao: '', desembolso: [0.5, 0.5], reinvestimentos: [] };

const num = (v: unknown, padrao: number) => (typeof v === 'number' && Number.isFinite(v) ? v : padrao);
/** Completa premissas vindas do banco (campos ausentes = padrão). */
export function normalizarPremissas(p: Partial<Premissas> | null | undefined): Premissas {
  const q = p ?? {};
  const aj = (a: Partial<AjusteCenario> | undefined, b: AjusteCenario): AjusteCenario =>
    ({ preco: num(a?.preco, b.preco), volume: num(a?.volume, b.volume), capex: num(a?.capex, b.capex), opex: num(a?.opex, b.opex) });
  return {
    anosObra: Math.max(0, Math.round(num(q.anosObra, PREMISSAS_PADRAO.anosObra))),
    anosOperacao: Math.max(1, Math.round(num(q.anosOperacao, PREMISSAS_PADRAO.anosOperacao))),
    anoBase: Math.round(num(q.anoBase, PREMISSAS_PADRAO.anoBase)),
    taxa: num(q.taxa, PREMISSAS_PADRAO.taxa),
    ir: num(q.ir, PREMISSAS_PADRAO.ir),
    depreciacaoAnos: Math.max(1, Math.round(num(q.depreciacaoAnos, PREMISSAS_PADRAO.depreciacaoAnos))),
    valorResidual: num(q.valorResidual, PREMISSAS_PADRAO.valorResidual),
    rampa: Array.isArray(q.rampa) ? q.rampa.map(x => num(x, 1)) : [],
    incentivoIR: normalizarIncentivo(q.incentivoIR),
    ...(q.descontoNaData === true ? { descontoNaData: true } : {}),
    producaoRef: Math.max(0, num(q.producaoRef, 0)),
    unidadeProducao: typeof q.unidadeProducao === 'string' && q.unidadeProducao.trim() ? q.unidadeProducao.trim().slice(0, 12) : 't',
    cenarios: {
      pessimista: aj(q.cenarios?.pessimista, PREMISSAS_PADRAO.cenarios.pessimista),
      otimista: aj(q.cenarios?.otimista, PREMISSAS_PADRAO.cenarios.otimista),
    },
  };
}
export function normalizarCapex(c: Partial<CapexEstudo> | null | undefined): CapexEstudo {
  const q = c ?? {};
  return {
    mapas: Array.isArray(q.mapas) ? q.mapas.filter(x => typeof x === 'string') : [],
    adicional: num(q.adicional, 0),
    adicionalDescricao: typeof q.adicionalDescricao === 'string' ? q.adicionalDescricao : '',
    desembolso: Array.isArray(q.desembolso) ? q.desembolso.map(x => num(x, 0)) : CAPEX_PADRAO.desembolso,
    vinculoCronograma: q.vinculoCronograma === true,
    semTransicao: q.semTransicao === true,
    regime: q.regime === 'nominal' ? 'nominal' as const : 'real' as const,
    reinvestimentos: Array.isArray(q.reinvestimentos)
      ? q.reinvestimentos.map(r => ({ ano: Math.round(num(r?.ano, 1)), descricao: String(r?.descricao ?? ''), valor: num(r?.valor, 0) })) : [],
    paradas: Array.isArray(q.paradas) ? q.paradas.filter(x => x && typeof x === 'object').map((x, i) => ({
      id: typeof x.id === 'string' && x.id ? x.id : `p${i}`, descricao: String(x.descricao ?? '').slice(0, 120), valor: Math.max(0, num(x.valor, 0)),
      primeiro: Math.max(1, Math.round(num(x.primeiro, 1))), cada: Math.max(1, Math.round(num(x.cada, 1))), ate: Math.max(0, Math.round(num(x.ate, 0))),
      base: x.base === 'operacao' ? 'operacao' as const : 'projeto' as const, tratamento: x.tratamento === 'despesa' ? 'despesa' as const : 'capex' as const,
    })) : [],
  };
}

/** Valor anual "base" de uma linha: quantidade × preço × câmbio (− dedução nas receitas), sem rampa nem reajuste. Nulo se faltar dado ou for título. */
export const valorBaseLinha = (l: LinhaEstudo, cambio: Record<string, number | null>) =>
  l.titulo || l.quantidade === null || l.preco === null ? null
    : l.quantidade * l.preco * (cambio[l.moeda] ?? (l.moeda === 'BRL' ? 1 : 0)) * (l.secao === 'receita' ? 1 - l.deducao : 1);

/** OpEx de um ano cheio de uma lista de linhas (sem rampa nem reajuste): quantidade × preço × câmbio. Linhas sem valor ou título não entram. */
export function opexAnualBase(linhas: LinhaEstudo[], cambio: Record<string, number | null>): { total: number; fixo: number; variavel: number } {
  let fixo = 0, variavel = 0;
  for (const l of linhas) {
    if (l.titulo || l.quantidade === null || l.preco === null) continue;
    const v = l.quantidade * l.preco * (cambio[l.moeda] ?? (l.moeda === 'BRL' ? 1 : 0));
    if (l.comportamento === 'variavel') variavel += v; else fixo += v;
  }
  return { total: fixo + variavel, fixo, variavel };
}

export interface AnoFluxo {
  ano: number; fase: 'obra' | 'transicao' | 'operacao';
  fracaoOperacao: number;             // parte do ano em operação: 0 na obra, a fração no ano de transição, 1 na operação
  receita: number; economia: number; opex: number; ebitda: number; depreciacao: number; ir: number;
  aliquotaIr: number;                 // alíquota de IR + CSLL aplicada no ano (menor nos anos do incentivo fiscal)
  paradaCapex: number;                // parada de manutenção recorrente do ano tratada como CapEx de sustentação (já dentro de `capex`)
  paradaDespesa: number;              // parada de manutenção recorrente do ano tratada como despesa (já dentro de `opex`)
  capex: number; caixa: number; acumulado: number; descontado: number; acumuladoDescontado: number;
}
export interface ResultadoEstudo {
  anos: AnoFluxo[];
  vpl: number;
  tir: number | null;
  payback: number | null;            // ano do projeto em que o acumulado fica ≥ 0
  paybackDescontado: number | null;
  capexTotal: number;                 // CapEx inicial (Mapas + adicional + escalation, no regime nominal), já com o ajuste do cenário
  escalacaoCapex: number;             // parte do CapEx que é escalation e efeito cambial dos Mapas (0 no regime real), com o ajuste do cenário
  vpCapex: number;                    // valor presente do CapEx inicial (sem reinvestimentos), à taxa do estudo
  tempoMedioCapex: number | null;     // com o desconto na data do gasto: momento médio do CapEx inicial, em anos desde o início do ano 1 (null = desconto no fim do ano)
  reinvestimentos: number;
  opexAnoCheio: number;               // OpEx de um ano com produção plena
  receitaAnoCheio: number;            // receita líquida (ou economia) de um ano pleno
  lcc: number;                        // custo do ciclo de vida: CapEx + reinvestimentos + Σ OpEx
  incentivo: { inicio: number; fim: number } | null;   // anos do projeto com o incentivo de IR (null = sem incentivo ativo ou sem ano que o use)
  economiaIr: number;                 // IR + CSLL que deixa de ser pago por causa do incentivo, no horizonte (R$, sem desconto)
}

export interface EntradaEstudo {
  tipo: TipoEstudo;
  premissas: Premissas;
  capexMapas: number;                 // soma do Total geral dos Mapas escolhidos (R$)
  capex: CapexEstudo;
  linhas: LinhaEstudo[];
  cambio: Record<string, number | null>;
  fracaoTransicao?: number;           // 0 < f < 1: o ano `anosObra` já opera essa fração do ano (partida no meio do ano)
  /** regime nominal: escalation + efeito cambial dos Mapas (R$) em cada ano do projeto (posição t − 1); ausente = regime real */
  escalacaoPorAno?: number[];
  /**
   * Momento do gasto (anos desde o início do ano 1) em cada ano do projeto (posição t − 1), usado só com `premissas.descontoNaData`:
   * `base` = CapEx dos Mapas e adicional (do Cronograma); `escalacao` = escalation e câmbio (média das datas dos gastos, ponderada pelo valor).
   * Posição ausente = meio do ano (t − 0,5).
   */
  tempoCapex?: { base?: (number | null)[]; escalacao?: (number | null)[] };
}

export interface Sensibilidade { preco?: number; volume?: number; capex?: number; opexFixo?: number; opexVariavel?: number; taxa?: number }

const comTransicao = (f: number | undefined, p: Premissas) => f !== undefined && f > 0 && f < 1 && p.anosObra >= 1;

/** Fração da capacidade no ano t (1 = plena). Obra = 0. Com transição, o ano de transição é o 1º ano de operação da rampa. */
function fatorRampa(t: number, p: Premissas, transicao = false) {
  const k = t - p.anosObra + (transicao ? 1 : 0);   // 1 = primeiro ano de operação
  if (k < 1) return 0;
  return k <= p.rampa.length ? p.rampa[k - 1] : 1;
}

/** Valor de uma linha no ano t (R$, termos reais), sem ajustes de sensibilidade. */
export function valorLinha(l: LinhaEstudo, t: number, p: Premissas, cambio: Record<string, number | null>, fracaoTransicao = 0): number {
  if (l.titulo || l.quantidade === null || l.preco === null) return 0;
  const n = p.anosObra + p.anosOperacao;
  const trans = comTransicao(fracaoTransicao, p);
  const ini = l.anoInicio ?? (trans ? p.anosObra : p.anosObra + 1), fim = l.anoFim ?? n;
  if (t < ini || t > fim || t < 1 || t > n) return 0;
  const fx = cambio[l.moeda] ?? (l.moeda === 'BRL' ? 1 : 0);
  let v = l.quantidade * l.preco * (fx ?? 0) * Math.pow(1 + (l.reajuste || 0), t - ini);
  if (l.comportamento === 'variavel') v *= fatorRampa(t, p, trans);
  if (trans && t === p.anosObra && ini >= p.anosObra) v *= fracaoTransicao;   // só parte do ano de transição está em operação
  if (l.secao === 'receita') v *= 1 - (l.deducao || 0);
  return v;
}

/** Linhas que têm algum problema para o cálculo (sem quantidade/preço, moeda sem câmbio, anos invertidos). */
export function problemaLinha(l: LinhaEstudo, cambio: Record<string, number | null>): string | null {
  if (l.titulo) return null;
  if (l.quantidade === null || l.preco === null) return 'Falta quantidade ou preço';
  if (l.moeda !== 'BRL' && !cambio[l.moeda]) return `Moeda ${l.moeda} sem câmbio`;
  if (l.anoInicio !== null && l.anoFim !== null && l.anoFim < l.anoInicio) return 'Ano final antes do inicial';
  return null;
}

/** Ano em que o acumulado volta a ficar ≥ 0 depois de ter ficado negativo (sem investimento a recuperar = null). */
function recupera(anos: AnoFluxo[], v: (a: AnoFluxo) => number): number | null {
  let negativo = false;
  for (const a of anos) {
    if (v(a) < -1e-6) negativo = true;
    else if (negativo && v(a) >= 0) return a.ano;
  }
  return null;
}

const vplDe = (caixas: number[], taxa: number) => caixas.reduce((s, c, i) => s + c / Math.pow(1 + taxa, i + 1), 0);

/** TIR por bisseção. Null quando o fluxo não muda de sinal (não há TIR). */
export function tirDe(caixas: number[]): number | null {
  if (!caixas.some(c => c < 0) || !caixas.some(c => c > 0)) return null;
  let lo = -0.99, hi = 10;
  const flo = vplDe(caixas, lo), fhi = vplDe(caixas, hi);
  if (Math.sign(flo) === Math.sign(fhi)) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2, f = vplDe(caixas, mid);
    if (Math.abs(f) < 1e-9) return mid;
    if (Math.sign(f) === Math.sign(flo)) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/** TIR de fluxos com data própria: pares [tempo em anos, valor]. Null quando o fluxo não muda de sinal. */
export function tirDeFluxos(fluxos: [number, number][]): number | null {
  if (!fluxos.some(([, v]) => v < 0) || !fluxos.some(([, v]) => v > 0)) return null;
  const vp = (taxa: number) => fluxos.reduce((s, [t, v]) => s + v / Math.pow(1 + taxa, t), 0);
  let lo = -0.99, hi = 10;
  const flo = vp(lo), fhi = vp(hi);
  if (Math.sign(flo) === Math.sign(fhi)) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2, f = vp(mid);
    if (Math.abs(f) < 1e-9) return mid;
    if (Math.sign(f) === Math.sign(flo)) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

export function calcularEstudo(e: EntradaEstudo, s: Sensibilidade = {}): ResultadoEstudo {
  const p = e.premissas;
  const n = p.anosObra + p.anosOperacao;
  const taxa = p.taxa + (s.taxa ?? 0);
  const fPreco = 1 + (s.preco ?? 0), fVol = 1 + (s.volume ?? 0), fCapex = 1 + (s.capex ?? 0);
  const fOpFixo = 1 + (s.opexFixo ?? 0), fOpVar = 1 + (s.opexVariavel ?? 0);
  const escAno = e.escalacaoPorAno ?? [];
  const escalacaoCapex = escAno.reduce((a, b) => a + b, 0) * fCapex;
  const capexBase = (e.capexMapas + e.capex.adicional) * fCapex;
  const capexTotal = capexBase + escalacaoCapex;
  // desembolso: frações normalizadas nos anos de obra (sem obra → tudo no ano 1)
  const fr = p.anosObra > 0 ? Array.from({ length: p.anosObra }, (_, i) => Math.max(0, e.capex.desembolso[i] ?? 0)) : [1];
  const somaFr = fr.reduce((a, b) => a + b, 0) || 1;
  // paradas recorrentes: como CapEx de sustentação viram reinvestimentos; como despesa entram no OpEx do ano
  const paradaCapexAno = new Map<number, number>(), paradaDespAno = new Map<number, number>();
  for (const pa of e.capex.paradas ?? []) for (const t of anosDaParada(pa, p.anosObra, n)) {
    const m = pa.tratamento === 'despesa' ? paradaDespAno : paradaCapexAno;
    m.set(t, (m.get(t) ?? 0) + pa.valor);
  }
  const reinv = [
    ...e.capex.reinvestimentos.filter(r => r.ano >= 1 && r.ano <= n),
    ...[...paradaCapexAno].map(([ano, valor]) => ({ ano, descricao: 'Parada de manutenção', valor })),
  ].map(r => ({ ...r, valor: r.valor * fCapex }));
  const inicioDep = p.anosObra + 1;
  const f = e.fracaoTransicao ?? 0, trans = comTransicao(f, p);
  const linhas = e.linhas.filter(l => !l.titulo);
  const anos: AnoFluxo[] = [];
  let acum = 0, acumDesc = 0, vpCapex = 0, depCapex = 0;
  const dn = p.descontoNaData === true;
  const fluxosData: [number, number][] = [];   // com o desconto na data: (tempo, valor) de cada pedaço do fluxo
  let somaCapexIni = 0, somaTempoCapex = 0;
  const inc = p.incentivoIR && p.incentivoIR.ativo && p.incentivoIR.anos > 0 && p.incentivoIR.reducao > 0 && p.incentivoIR.parcela > 0 ? p.incentivoIR : null;
  const primeiroAnoOp = trans ? p.anosObra : p.anosObra + 1;
  let inicioInc: number | null = null, usouInc = false, economiaIr = 0;
  for (let t = 1; t <= n; t++) {
    let receita = 0, economia = 0, opex = 0;
    for (const l of linhas) {
      const v = valorLinha(l, t, p, e.cambio, trans ? f : 0);
      if (!v) continue;
      if (l.secao === 'receita') receita += v * fPreco * (l.comportamento === 'variavel' ? fVol : 1);
      else if (l.secao === 'economia') economia += v * fPreco * (l.comportamento === 'variavel' ? fVol : 1);
      else opex += v * (l.comportamento === 'variavel' ? fOpVar * fVol : fOpFixo);
    }
    const paradaDespesa = (paradaDespAno.get(t) ?? 0) * fOpFixo;
    opex += paradaDespesa;
    if (e.tipo === 'economia') receita = 0; else economia = 0;
    const baseIni = t <= fr.length ? capexBase * fr[t - 1] / somaFr : 0, escIni = (escAno[t - 1] ?? 0) * fCapex;
    const capexIni = baseIni + escIni;
    // momento do gasto (anos desde o início do ano 1): do Cronograma (base) e das datas das linhas (escalation); senão, meio do ano
    const noAno = (x: number | null | undefined) => Math.min(n, Math.max(0, x ?? t - 0.5));
    const tauB = dn ? noAno(e.tempoCapex?.base?.[t - 1]) : t, tauE = dn ? noAno(e.tempoCapex?.escalacao?.[t - 1]) : t;
    const vpTempo = (v: number, tau: number) => v / Math.pow(1 + taxa, tau);
    vpCapex += vpTempo(baseIni, tauB) + vpTempo(escIni, tauE);
    if (dn) { somaCapexIni += baseIni + escIni; somaTempoCapex += baseIni * tauB + escIni * tauE; }
    const capexAno = capexIni + reinv.filter(r => r.ano === t).reduce((a, r) => a + r.valor, 0);
    const paradaCapex = (paradaCapexAno.get(t) ?? 0) * fCapex;
    let dep = 0;
    if (!trans) { if (t >= inicioDep && t < inicioDep + p.depreciacaoAnos) dep += capexTotal / p.depreciacaoAnos; }
    else if (t >= p.anosObra) {   // começa no ano de transição, proporcional à parte do ano em operação, e vai até depreciar tudo
      const d = Math.min(Math.max(0, capexTotal - depCapex), (capexTotal / p.depreciacaoAnos) * (t === p.anosObra ? f : 1));
      dep += d; depCapex += d;
    }
    for (const r of reinv) { const i0 = Math.max(r.ano + 1, inicioDep); if (t >= i0 && t < i0 + p.depreciacaoAnos) dep += r.valor / p.depreciacaoAnos; }
    const ebitda = receita + economia - opex;
    const baseIr = Math.max(0, ebitda - dep);
    let aliquotaIr = p.ir;
    if (inc) {
      if (inicioInc === null) {
        if (inc.inicio === 'operacao') inicioInc = primeiroAnoOp;
        else if (inc.inicio === 'ano') inicioInc = Math.max(1, inc.anoInicio);
        else if (t >= primeiroAnoOp && baseIr > 0) inicioInc = t;            // 1º ano com lucro tributável
      }
      if (inicioInc !== null && t >= inicioInc && t < inicioInc + inc.anos) {
        aliquotaIr = p.ir - Math.min(inc.parcela, p.ir) * inc.reducao;
        economiaIr += baseIr * (p.ir - aliquotaIr); usouInc = true;
      }
    }
    const ir = baseIr * aliquotaIr;
    const residual = t === n ? capexTotal * p.valorResidual : 0;
    const caixa = ebitda - ir - capexAno + residual;
    acum += caixa;
    // com o desconto na data, o CapEx inicial sai do fim do ano (que o caixa usa) e é descontado no momento médio do gasto
    const descontado = caixa / Math.pow(1 + taxa, t) + (dn ? vpTempo(baseIni, t) - vpTempo(baseIni, tauB) + vpTempo(escIni, t) - vpTempo(escIni, tauE) : 0);
    if (dn) { fluxosData.push([t, caixa + capexIni]); if (baseIni) fluxosData.push([tauB, -baseIni]); if (escIni) fluxosData.push([tauE, -escIni]); }
    acumDesc += descontado;
    const fase: AnoFluxo['fase'] = t < p.anosObra || (t === p.anosObra && !trans) ? 'obra' : t === p.anosObra ? 'transicao' : 'operacao';
    anos.push({ ano: t, fase, fracaoOperacao: fase === 'obra' ? 0 : fase === 'transicao' ? f : 1, receita, economia, opex, ebitda, depreciacao: dep, ir, aliquotaIr, paradaCapex, paradaDespesa,
      capex: capexAno, caixa, acumulado: acum, descontado, acumuladoDescontado: acumDesc });
  }
  const caixas = anos.map(a => a.caixa);
  const primeiroPleno = anos.find(a => a.fase === 'operacao' && fatorRampa(a.ano, p, trans) >= 1) ?? anos[anos.length - 1];
  return {
    anos,
    vpl: dn ? acumDesc : vplDe(caixas, taxa),
    tir: dn ? tirDeFluxos(fluxosData) : tirDe(caixas),
    payback: recupera(anos, x => x.acumulado),
    paybackDescontado: recupera(anos, x => x.acumuladoDescontado),
    capexTotal,
    escalacaoCapex,
    vpCapex,
    tempoMedioCapex: dn && somaCapexIni ? somaTempoCapex / somaCapexIni : null,
    reinvestimentos: reinv.reduce((a, r) => a + r.valor, 0),
    opexAnoCheio: (primeiroPleno?.opex ?? 0) - (primeiroPleno?.paradaDespesa ?? 0),
    receitaAnoCheio: (primeiroPleno?.receita ?? 0) + (primeiroPleno?.economia ?? 0),
    lcc: capexTotal + reinv.reduce((a, r) => a + r.valor, 0) + anos.reduce((a, x) => a + x.opex, 0),
    incentivo: usouInc && inicioInc !== null && inc ? { inicio: inicioInc, fim: Math.min(n, inicioInc + inc.anos - 1) } : null,
    economiaIr,
  };
}

/** Gráfico tornado: VPL com cada premissa variando sozinha (−/+), ordenado pela amplitude. */
export function tornado(e: EntradaEstudo, delta = 0.2, deltaTaxa = 0.02) {
  const precoNome = e.tipo === 'economia' ? 'Economia gerada' : 'Preço do produto';
  const casos: [string, Sensibilidade, Sensibilidade][] = [
    [`${precoNome} (±${delta * 100}%)`, { preco: -delta }, { preco: delta }],
    [`Volume (±${delta * 100}%)`, { volume: -delta }, { volume: delta }],
    [`CapEx (±${delta * 100}%)`, { capex: delta }, { capex: -delta }],
    [`OpEx fixo (±${delta * 100}%)`, { opexFixo: delta }, { opexFixo: -delta }],
    [`OpEx variável (±${delta * 100}%)`, { opexVariavel: delta }, { opexVariavel: -delta }],
    [`Taxa de desconto (±${deltaTaxa * 100} p.p.)`, { taxa: deltaTaxa }, { taxa: -deltaTaxa }],
  ];
  const base = calcularEstudo(e).vpl;
  return {
    base,
    itens: casos.map(([nome, ruim, bom]) => ({ nome, baixo: calcularEstudo(e, ruim).vpl, alto: calcularEstudo(e, bom).vpl }))
      .sort((a, b) => Math.abs(b.alto - b.baixo) - Math.abs(a.alto - a.baixo)),
  };
}

/** Resultado de um cenário (pessimista/otimista) aplicando os ajustes das premissas. */
export function cenario(e: EntradaEstudo, aj: AjusteCenario): ResultadoEstudo {
  return calcularEstudo(e, { preco: aj.preco, volume: aj.volume, capex: aj.capex, opexFixo: aj.opex, opexVariavel: aj.opex });
}

/** Índice de lucratividade: valor criado (VPL) por real de CapEx inicial, a valor presente (VPL ÷ VP do CapEx). Null sem CapEx. */
export function indiceLucratividade(r: Pick<ResultadoEstudo, 'vpl' | 'vpCapex'>): number | null {
  return r.vpCapex > 0 ? r.vpl / r.vpCapex : null;
}

/** CapEx inicial de cada ano de obra (R$): CapEx total × desembolso normalizado (sem reinvestimentos). */
export function capexIniPorAno(e: EntradaEstudo): number[] {
  const p = e.premissas, total = e.capexMapas + e.capex.adicional;
  const fr = p.anosObra > 0 ? Array.from({ length: p.anosObra }, (_, i) => Math.max(0, e.capex.desembolso[i] ?? 0)) : [1];
  const soma = fr.reduce((a, b) => a + b, 0) || 1;
  const porAno = fr.map(f => total * f / soma);
  // regime nominal: o escalation entra no ano do gasto (pode cair depois da obra)
  (e.escalacaoPorAno ?? []).forEach((v, i) => { if (v) { while (porAno.length <= i) porAno.push(0); porAno[i] += v; } });
  return porAno;
}
