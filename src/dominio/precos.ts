/**
 * Preço de uma cobrança (valores em centavos). O operador vê o valor sugerido, pode ajustar (desconto negociado) e o banco guarda o valor final.
 * Plano Empresa: preço por usuário/mês, diferente para usuário padrão e premium; o administrador não é cobrado (o contrato exige no mínimo
 * 10 usuários padrão + premium). Pagando o ano de uma vez, são 10 meses pelo preço de 12. Individual (só pessoa física): R$ 1.990 por projeto, 12 meses.
 */
import type { Ciclo } from './planos';

export const PRECO_EMPRESA_PADRAO_MES = 35000;
export const PRECO_EMPRESA_PREMIUM_MES = 65000;
export const PRECO_INDIVIDUAL = 199000;
export const PRECO_INDIVIDUAL_MES = 16990;   // renovação mensal do Individual
export const MESES_PAGOS_NO_ANO = 10;
export const PARCELAS_MAXIMAS = 12;

export type PlanoCobranca = 'individual' | 'empresa';
export interface ItemCobranca { plano: PlanoCobranca; ciclo: Ciclo | null; padrao: number; premium: number }

/** Valor sugerido, em centavos. */
export function valorDaCobranca(c: ItemCobranca): number {
  if (c.plano === 'individual') return PRECO_INDIVIDUAL;
  const mensal = Math.max(0, c.padrao) * PRECO_EMPRESA_PADRAO_MES + Math.max(0, c.premium) * PRECO_EMPRESA_PREMIUM_MES;
  return c.ciclo === 'anual' ? mensal * MESES_PAGOS_NO_ANO : mensal;
}

/** Valor sugerido da renovação no cartão, em centavos: mensal (Individual R$ 169,90; Empresa por vaga) ou automática anual (R$ 1.990; Empresa 10 meses). */
export function valorDaRenovacao(c: { plano: PlanoCobranca; meses: 1 | 12; padrao: number; premium: number }): number {
  if (c.plano === 'individual') return c.meses === 1 ? PRECO_INDIVIDUAL_MES : PRECO_INDIVIDUAL;
  return valorDaCobranca({ plano: 'empresa', ciclo: c.meses === 12 ? 'anual' : 'mensal', padrao: c.padrao, premium: c.premium });
}

/** Parcelamento só no pagamento de 12 meses (Individual e Empresa anual). */
export const parcelasMaximas = (c: Pick<ItemCobranca, 'plano' | 'ciclo'>) => (c.plano === 'individual' || c.ciclo === 'anual' ? PARCELAS_MAXIMAS : 1);

/** Meses cobertos pelo pagamento. */
export const mesesDaCobranca = (c: Pick<ItemCobranca, 'plano' | 'ciclo'>) => (c.plano === 'empresa' && c.ciclo === 'mensal' ? 1 : 12);

/** "R$ 1.490,00" a partir de centavos. */
export const emReais = (centavos: number) =>
  (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ');

/** Reais digitados ("1.490,50", "1490.5", "1490") → centavos; nulo se não for um valor. */
export function reaisParaCentavos(texto: string): number | null {
  const t = texto.trim().replace(/^R\$\s*/i, '');
  if (!t) return null;
  const n = /,/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t;
  if (!/^\d+(\.\d{1,2})?$/.test(n)) return null;
  const v = Math.round(Number(n) * 100);
  return v > 0 ? v : null;
}

/** Texto da cobrança, o que o cliente lê na página de pagamento. */
export function descricaoDaCobranca(c: ItemCobranca): string {
  if (c.plano === 'individual') return 'FCapEx Individual · 12 meses';
  const q = `${c.padrao} padrão + ${c.premium} premium`;
  return c.ciclo === 'mensal' ? `FCapEx Empresa · mensal · ${q}` : `FCapEx Empresa · 12 meses · ${q}`;
}
