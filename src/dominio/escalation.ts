/**
 * Escalation: reajuste de preços no tempo.
 * É a parcela que prevê o aumento dos preços entre a DATA-BASE do preço (quando foi cotado) e a DATA PREVISTA DO GASTO.
 *   fator = (1 + taxa ao ano) ^ anos          anos = dias entre as datas ÷ 365,25 (gasto antes da data-base = 0 ano, sem deflação)
 *   A taxa pode variar por ano civil (`porAno`) e pode ter uma série de variações mensais (`serie`, ex.: INCC): com série, o fator é
 *   o produto das variações dos meses depois da data-base até o mês do gasto (mês sem dado usa a taxa ao ano, em base mensal).
 *   escalation (R$) = Total geral da linha × (fator − 1)   (BDI, frete e tributos acompanham proporcionalmente)
 * Mostrado à parte do custo-base.
 *
 * Linha ligada a uma CPU: cada insumo pode ter a sua taxa (CpuInsumo.esc). O fator da linha é a média dos fatores dos insumos, ponderada
 * pelo custo de cada um na CPU; insumo sem taxa usa a taxa da linha (ou fica sem escalation, se a linha também não tem taxa).
 */
import { calcularCpu, type Cpu } from './cpu';

/** Taxa de escalation cadastrada (do projeto ou do padrão da empresa). */
export interface Escalation {
  id: string;
  nome: string;
  /** fração ao ano: 0,05 = 5% a.a. Vale para os anos sem valor próprio e, com série mensal, para os meses sem dado. */
  taxa: number;
  observacao: string;
  /** taxa ao ano própria de cada ano civil ("2027" → 0,06); anos fora da lista usam `taxa` */
  porAno?: Record<string, number>;
  /** variação mensal do índice ("2026-03" → 0,0045 = 0,45%); com série, o escalation segue o índice mês a mês */
  serie?: Record<string, number>;
}

/** Ponto da atividade do Cronograma que vira a data do gasto (o custo é distribuído linearmente do início ao término: o meio é a data média). */
export type PontoGasto = 'inicio' | 'meio' | 'fim';

/**
 * Datas padrão do Mapa (valem para as linhas sem data própria). Formato AAAA-MM-DD.
 * `cronograma` = ponto escolhido para ler a data do gasto no Cronograma (nulo = desligado).
 * `gastoPorArea` = datas já calculadas do Cronograma, por Área do Mapa (vazio se desligado). Mudar o Cronograma depois de emitir
 * uma revisão não a altera: o mapa Área → data entra na foto da emissão.
 */
export interface DatasPadrao { base: string | null; gasto: string | null; cronograma?: PontoGasto | null; gastoPorArea?: Record<string, string> }

export const DIAS_POR_ANO = 365.25;

/** AAAA-MM-DD válido (data de calendário real) → milissegundos UTC; senão null. */
export function dataMs(s: string | null | undefined): number | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(a, mes - 1, d);
  const x = new Date(t);
  return x.getUTCFullYear() === a && x.getUTCMonth() === mes - 1 && x.getUTCDate() === d ? t : null;
}

/** Anos (fração) entre a data-base e a data do gasto; nunca negativo. Null se alguma data faltar ou for inválida. */
export function anosEntre(base: string | null | undefined, gasto: string | null | undefined): number | null {
  const b = dataMs(base), g = dataMs(gasto);
  if (b === null || g === null) return null;
  return Math.max(0, (g - b) / 86_400_000 / DIAS_POR_ANO);
}

export const fatorEscalation = (taxa: number, anos: number) => Math.pow(1 + taxa, anos);

export const temSerie = (t: Pick<Escalation, 'serie'>) => !!t.serie && Object.keys(t.serie).length > 0;
export const temPorAno = (t: Pick<Escalation, 'porAno'>) => !!t.porAno && Object.keys(t.porAno).length > 0;

/** Taxa ao ano que vale em um ano civil: a própria do ano ou a taxa base. */
export const taxaDoAno = (t: Pick<Escalation, 'taxa' | 'porAno'>, ano: number): number => t.porAno?.[String(ano)] ?? t.taxa;

/**
 * Fator multiplicador de uma taxa entre duas datas (AAAA-MM-DD válidas). Gasto igual ou antes da data-base = 1.
 *  - taxa simples: (1 + taxa)^(dias ÷ 365,25);
 *  - taxa por ano: o período é dividido nos anos civis e cada pedaço usa a taxa do seu ano;
 *  - taxa com série mensal: produto das variações dos meses depois do mês da data-base até o mês do gasto (o dia não conta);
 *    mês sem dado na série usa a taxa do ano em base mensal ((1 + taxa)^(1/12)).
 * Devolve null se alguma data for inválida.
 */
export function fatorDaTaxa(t: Escalation, base: string | null | undefined, gasto: string | null | undefined): number | null {
  const b = dataMs(base), g = dataMs(gasto);
  if (b === null || g === null) return null;
  if (g <= b) return 1;
  if (temSerie(t)) {
    const db = new Date(b), dg = new Date(g);
    const mb = db.getUTCFullYear() * 12 + db.getUTCMonth(), mg = dg.getUTCFullYear() * 12 + dg.getUTCMonth();
    let f = 1;
    for (let k = mb + 1; k <= mg; k++) {
      const ano = Math.floor(k / 12), chave = `${ano}-${String((k % 12) + 1).padStart(2, '0')}`;
      const v = t.serie![chave];
      f *= v !== undefined ? 1 + v : Math.pow(1 + taxaDoAno(t, ano), 1 / 12);
    }
    return f;
  }
  if (!temPorAno(t)) return fatorEscalation(t.taxa, (g - b) / 86_400_000 / DIAS_POR_ANO);
  let f = 1, cursor = b;
  for (let ano = new Date(b).getUTCFullYear(); cursor < g; ano++) {
    const fim = Math.min(Date.UTC(ano + 1, 0, 1), g);
    f *= fatorEscalation(taxaDoAno(t, ano), (fim - cursor) / 86_400_000 / DIAS_POR_ANO);
    cursor = fim;
  }
  return f;
}

/** Texto da taxa nas listas: "Civil (5,00% a.a.)"; com curvas, "Civil (índice mensal)" ou "Civil (taxa por ano)". */
export function rotuloTaxa(t: Escalation): string {
  if (temSerie(t)) return `${t.nome} (índice mensal)`;
  if (temPorAno(t)) return `${t.nome} (taxa por ano)`;
  return `${t.nome} (${(t.taxa * 100).toFixed(2).replace('.', ',')}% a.a.)`;
}

const LIM_TAXA_ANO = { min: -0.5, max: 5 };   // fração ao ano (−50% a 499%), como a taxa base
const LIM_VAR_MES = { min: -0.5, max: 0.5 };  // variação em um mês (−50% a +50%)
export const MAX_MESES_SERIE = 600;

/** Mensagem do primeiro problema nas curvas da taxa (valores por ano e série mensal), ou null se estiver tudo certo. */
export function erroDasCurvas(t: Pick<Escalation, 'porAno' | 'serie'>): string | null {
  for (const [ano, v] of Object.entries(t.porAno ?? {})) {
    if (!/^\d{4}$/.test(ano) || Number(ano) < 1990 || Number(ano) > 2100) return `Ano inválido: ${ano}.`;
    if (!Number.isFinite(v) || v < LIM_TAXA_ANO.min || v >= LIM_TAXA_ANO.max) return `A taxa de ${ano} deve ficar entre −50% e 499% ao ano.`;
  }
  const meses = Object.entries(t.serie ?? {});
  if (meses.length > MAX_MESES_SERIE) return `A série aceita até ${MAX_MESES_SERIE} meses.`;
  for (const [mes, v] of meses) {
    const m = /^(\d{4})-(\d{2})$/.exec(mes);
    if (!m || Number(m[1]) < 1990 || Number(m[1]) > 2100 || Number(m[2]) < 1 || Number(m[2]) > 12) return `Mês inválido: ${mes}.`;
    if (!Number.isFinite(v) || v < LIM_VAR_MES.min || v > LIM_VAR_MES.max) return `A variação de ${mes} deve ficar entre −50% e 50% ao mês.`;
  }
  return null;
}

/**
 * Lê uma série mensal colada de uma planilha: uma linha por mês, "AAAA-MM  variação%" ou "MM/AAAA  variação%"
 * (separador: espaço, tab, ponto e vírgula ou dois-pontos; vírgula ou ponto decimal; "%" opcional). Linhas em branco são ignoradas.
 * Devolve a série (frações) e as linhas que não deu para entender.
 */
export function lerSerieMensal(texto: string): { serie: Record<string, number>; erros: string[] } {
  const serie: Record<string, number> = {}, erros: string[] = [];
  for (const bruta of texto.split(/\r?\n/)) {
    const linha = bruta.trim();
    if (!linha) continue;
    const m = /^(?:(\d{4})[-/](\d{1,2})|(\d{1,2})[-/](\d{4}))\s*[\s;:\t]\s*(-?\d+(?:[.,]\d+)?)\s*%?$/.exec(linha);
    if (!m) { erros.push(linha); continue; }
    const ano = Number(m[1] ?? m[4]), mes = Number(m[2] ?? m[3]);
    if (mes < 1 || mes > 12) { erros.push(linha); continue; }
    serie[`${ano}-${String(mes).padStart(2, '0')}`] = Number(m[5].replace(',', '.')) / 100;
  }
  return { serie, erros };
}

/** Série mensal como texto, uma linha por mês ("AAAA-MM  0,45"), em ordem de data, para editar e colar de volta. */
export function textoDaSerie(serie: Record<string, number> | undefined): string {
  return Object.entries(serie ?? {}).sort(([a], [b]) => a.localeCompare(b))
    .map(([mes, v]) => `${mes}  ${(Math.round(v * 1e8) / 1e6).toString().replace('.', ',')}`).join('\n');
}

export type SituacaoEscalation = 'sem' | 'ok' | 'taxa-excluida' | 'falta-data-base' | 'falta-data-gasto' | 'gasto-antes-da-base';

export interface EscalationDaLinha {
  situacao: SituacaoEscalation;
  taxa: Escalation | null;
  anos: number | null;
  /** fator multiplicador do Total geral; null quando não se aplica */
  fator: number | null;
  /** datas efetivas (da linha, do Cronograma ou o padrão do Mapa) */
  base: string | null;
  gasto: string | null;
  /** de onde veio a data do gasto: digitada na linha, do Cronograma (pela Área) ou o padrão do Mapa */
  origemGasto: 'linha' | 'cronograma' | 'mapa' | null;
  /** o fator vem dos insumos da CPU (cada insumo com a sua taxa) */
  porInsumo: boolean;
}

export interface LinhaEscalation { esc: string | null; dbase: string | null; dgasto: string | null; area?: string; cpu?: string | null }

/** CPUs e câmbio para o escalation por insumo (sem isso, a taxa da linha vale para a linha toda). */
export interface ContextoCpu { cpus?: Cpu[]; cambio: Record<string, number | null> }

/** Insumos com o peso (fração do custo da CPU) e a taxa de cada um; null se a linha não usa escalation por insumo. */
export function insumosComTaxa(it: Pick<LinhaEscalation, 'cpu'>, taxas: Escalation[], ctx?: ContextoCpu | null): { peso: number; taxa: Escalation | null }[] | null {
  if (!it.cpu || !ctx?.cpus) return null;
  const cpu = ctx.cpus.find(c => c.id === it.cpu);
  if (!cpu) return null;
  const res = calcularCpu(cpu, ctx.cambio);
  if (res.total === null || !(res.parcial > 0)) return null;   // CPU incompleta: não há como saber o peso de cada insumo
  const lista = cpu.insumos.filter(i => res.porInsumo[i.id] !== undefined)
    .map(i => ({ peso: res.porInsumo[i.id] / res.parcial, taxa: (i.esc ? taxas.find(t => t.id === i.esc) : null) ?? null }));
  return lista.some(x => x.taxa) ? lista : null;
}

/** Data do gasto de uma linha e de onde ela veio: a digitada na linha, depois a do Cronograma (pela Área), depois a padrão do Mapa. */
export function gastoDaLinha(it: Pick<LinhaEscalation, 'dgasto' | 'area'>, padrao?: DatasPadrao | null): { gasto: string | null; origem: 'linha' | 'cronograma' | 'mapa' | null } {
  if (it.dgasto) return { gasto: it.dgasto, origem: 'linha' };
  const area = it.area?.trim();
  const doCronograma = area ? padrao?.gastoPorArea?.[area] : undefined;
  if (doCronograma) return { gasto: doCronograma, origem: 'cronograma' };
  if (padrao?.gasto) return { gasto: padrao.gasto, origem: 'mapa' };
  return { gasto: null, origem: null };
}

/** Situação e fator de escalation de uma linha: taxa escolhida (ou taxas dos insumos da CPU) + datas (próprias, do Cronograma ou padrão do Mapa). */
export function escalationDaLinha(it: LinhaEscalation, taxas: Escalation[], padrao?: DatasPadrao | null, ctx?: ContextoCpu | null): EscalationDaLinha {
  const base = it.dbase || padrao?.base || null;
  const { gasto, origem: origemGasto } = gastoDaLinha(it, padrao);
  const insumos = insumosComTaxa(it, taxas, ctx);
  const sem = (situacao: SituacaoEscalation, taxa: Escalation | null = null): EscalationDaLinha =>
    ({ situacao, taxa, anos: null, fator: null, base, gasto, origemGasto, porInsumo: !!insumos });
  if (!it.esc && !insumos) return sem('sem');
  const taxa = it.esc ? taxas.find(t => t.id === it.esc) ?? null : null;
  if (it.esc && !taxa && !insumos) return sem('taxa-excluida');
  if (dataMs(base) === null) return sem('falta-data-base', taxa);
  if (dataMs(gasto) === null) return sem('falta-data-gasto', taxa);
  const bruto = (dataMs(gasto)! - dataMs(base)!) / 86_400_000 / DIAS_POR_ANO;
  const anos = Math.max(0, bruto);
  const fatorDe = (t: Escalation | null) => (t ? fatorDaTaxa(t, base, gasto) ?? 1 : 1);
  const fator = insumos ? insumos.reduce((soma, x) => soma + x.peso * fatorDe(x.taxa ?? taxa), 0) : fatorDe(taxa);
  return { situacao: bruto < 0 ? 'gasto-antes-da-base' : 'ok', taxa, anos, fator, base, gasto, origemGasto, porInsumo: !!insumos };
}

/**
 * Lê o câmbio previsto por ano, colado de uma planilha: uma linha por ano, "AAAA  valor" (separador: espaço, tab, ponto e vírgula ou
 * dois-pontos; vírgula ou ponto decimal; "R$" opcional). Linhas em branco são ignoradas. Devolve o mapa e as linhas que não deu para entender
 * (ano fora de 1990–2100, valor ≤ 0, repetido ou ilegível).
 */
export function lerCambioPorAno(texto: string): { porAno: Record<string, number>; erros: string[] } {
  const porAno: Record<string, number> = {}, erros: string[] = [];
  for (const bruta of texto.split(/\r?\n/)) {
    const linha = bruta.trim();
    if (!linha) continue;
    const m = /^(\d{4})\s*[\s;:\t]\s*(?:R\$\s*)?(\d+(?:[.,]\d+)?)$/.exec(linha);
    const ano = m ? Number(m[1]) : 0, v = m ? Number(m[2].replace(',', '.')) : 0;
    if (!m || ano < 1990 || ano > 2100 || !(v > 0) || v >= 1_000_000 || String(ano) in porAno) { erros.push(linha); continue; }
    porAno[String(ano)] = v;
  }
  return { porAno, erros };
}

/** Câmbio por ano como texto, uma linha por ano ("2027  5,9"), em ordem de ano, para editar e colar de volta. */
export function textoDoCambioPorAno(porAno: Record<string, number> | null | undefined): string {
  return Object.entries(porAno ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([ano, v]) => `${ano}  ${String(v).replace('.', ',')}`).join('\n');
}

/**
 * Câmbio previsto de uma moeda em um ano: o do próprio ano, ou o do último ano anterior que tem previsão; antes do primeiro ano
 * previsto (ou sem projeção) vale o câmbio atual. Null se a moeda não tem câmbio atual.
 */
export function cambioDoAno(atual: number | null | undefined, porAno: Record<string, number> | undefined, ano: number): number | null {
  if (atual === null || atual === undefined) return null;
  const anos = Object.keys(porAno ?? {}).map(Number).filter(a => a <= ano).sort((a, b) => b - a);
  return anos.length ? porAno![String(anos[0])] : atual;
}

/**
 * Fator cambial de uma linha: câmbio previsto para o ano do gasto ÷ câmbio atual da moeda da linha. Null quando a linha é em R$,
 * a moeda não tem projeção, falta a data do gasto ou a moeda não tem câmbio atual.
 */
export function fatorCambial(moeda: string | null | undefined, gasto: string | null | undefined, p: { cambio: Record<string, number | null>; cambioPorAno?: Record<string, Record<string, number>> }): number | null {
  const m = String(moeda ?? '').toUpperCase();
  const porAno = p.cambioPorAno?.[m];
  if (!m || m === 'BRL' || !porAno || Object.keys(porAno).length === 0 || dataMs(gasto) === null) return null;
  const atual = p.cambio[m];
  if (!atual) return null;
  const previsto = cambioDoAno(atual, porAno, Number(gasto!.slice(0, 4)));
  return previsto === null ? null : previsto / atual;
}

export const ROTULO_SITUACAO_ESCALATION: Record<SituacaoEscalation, string> = {
  sem: 'Sem escalation nesta linha',
  ok: 'Escalation calculado',
  'taxa-excluida': 'A taxa de escalation foi excluída: a linha ficou sem escalation',
  'falta-data-base': 'Falta a data-base do preço (na linha ou em Dados do Mapa)',
  'falta-data-gasto': 'Falta a data prevista do gasto (na linha, no Cronograma ou em Dados do Mapa)',
  'gasto-antes-da-base': 'A data do gasto é anterior à data-base: não há escalation (0 ano)',
};
