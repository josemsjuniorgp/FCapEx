/**
 * Escalation: reajuste de preços no tempo.
 * É a parcela que prevê o aumento dos preços entre a DATA-BASE do preço (quando foi cotado) e a DATA PREVISTA DO GASTO.
 *   fator = (1 + taxa ao ano) ^ anos          anos = dias entre as datas ÷ 365,25 (gasto antes da data-base = 0 ano, sem deflação)
 *   escalation (R$) = Total geral da linha × (fator − 1)   (BDI, frete e tributos acompanham proporcionalmente)
 * Mostrado à parte do custo-base.
 */

/** Taxa de escalation cadastrada (do projeto ou do padrão da empresa). */
export interface Escalation {
  id: string;
  nome: string;
  /** fração ao ano: 0,05 = 5% a.a. */
  taxa: number;
  observacao: string;
}

/** Datas padrão do Mapa (valem para as linhas sem data própria). Formato AAAA-MM-DD. */
export interface DatasPadrao { base: string | null; gasto: string | null }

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

export type SituacaoEscalation = 'sem' | 'ok' | 'taxa-excluida' | 'falta-data-base' | 'falta-data-gasto' | 'gasto-antes-da-base';

export interface EscalationDaLinha {
  situacao: SituacaoEscalation;
  taxa: Escalation | null;
  anos: number | null;
  /** fator multiplicador do Total geral; null quando não se aplica */
  fator: number | null;
  /** datas efetivas (da linha, ou o padrão do Mapa) */
  base: string | null;
  gasto: string | null;
}

export interface LinhaEscalation { esc: string | null; dbase: string | null; dgasto: string | null }

/** Situação e fator de escalation de uma linha: taxa escolhida + datas (próprias ou padrão do Mapa). */
export function escalationDaLinha(it: LinhaEscalation, taxas: Escalation[], padrao?: DatasPadrao | null): EscalationDaLinha {
  const base = it.dbase || padrao?.base || null, gasto = it.dgasto || padrao?.gasto || null;
  const sem = (situacao: SituacaoEscalation, taxa: Escalation | null = null): EscalationDaLinha => ({ situacao, taxa, anos: null, fator: null, base, gasto });
  if (!it.esc) return sem('sem');
  const taxa = taxas.find(t => t.id === it.esc) ?? null;
  if (!taxa) return sem('taxa-excluida');
  if (dataMs(base) === null) return sem('falta-data-base', taxa);
  if (dataMs(gasto) === null) return sem('falta-data-gasto', taxa);
  const bruto = (dataMs(gasto)! - dataMs(base)!) / 86_400_000 / DIAS_POR_ANO;
  const anos = Math.max(0, bruto);
  return { situacao: bruto < 0 ? 'gasto-antes-da-base' : 'ok', taxa, anos, fator: fatorEscalation(taxa.taxa, anos), base, gasto };
}

export const ROTULO_SITUACAO_ESCALATION: Record<SituacaoEscalation, string> = {
  sem: 'Sem escalation nesta linha',
  ok: 'Escalation calculado',
  'taxa-excluida': 'A taxa de escalation foi excluída: a linha ficou sem escalation',
  'falta-data-base': 'Falta a data-base do preço (na linha ou em Dados do Mapa)',
  'falta-data-gasto': 'Falta a data prevista do gasto (na linha ou em Dados do Mapa)',
  'gasto-antes-da-base': 'A data do gasto é anterior à data-base: não há escalation (0 ano)',
};
