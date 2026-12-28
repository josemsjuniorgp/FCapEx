import { describe, expect, it } from 'vitest';
import { descricaoDaCobranca, emReais, mesesDaCobranca, MESES_PAGOS_NO_ANO, parcelasMaximas, reaisParaCentavos, valorDaCobranca, valorDaRenovacao } from './precos';
import { PLANOS, textoDoItem } from '../landing/planos';

describe('preço da cobrança', () => {
  it('Individual: R$ 1.990 por projeto', () => { expect(valorDaCobranca({ plano: 'individual', ciclo: null, padrao: 0, premium: 0 })).toBe(199000); });
  it('Empresa mensal: padrão R$ 350 e premium R$ 650 por usuário', () => {
    expect(valorDaCobranca({ plano: 'empresa', ciclo: 'mensal', padrao: 6, premium: 4 })).toBe(6 * 35000 + 4 * 65000);
  });
  it('Empresa anual: 10 meses pelo preço de 12', () => {
    expect(valorDaCobranca({ plano: 'empresa', ciclo: 'anual', padrao: 5, premium: 5 })).toBe((5 * 35000 + 5 * 65000) * 10);
  });
  it('parcelas: só no pagamento de 12 meses', () => {
    expect(parcelasMaximas({ plano: 'individual', ciclo: null })).toBe(12);
    expect(parcelasMaximas({ plano: 'empresa', ciclo: 'anual' })).toBe(12);
    expect(parcelasMaximas({ plano: 'empresa', ciclo: 'mensal' })).toBe(1);
  });
  it('meses cobertos', () => {
    expect(mesesDaCobranca({ plano: 'empresa', ciclo: 'mensal' })).toBe(1);
    expect(mesesDaCobranca({ plano: 'empresa', ciclo: 'anual' })).toBe(12);
    expect(mesesDaCobranca({ plano: 'individual', ciclo: null })).toBe(12);
  });
  it('formata em reais', () => { expect(emReais(149000)).toBe('R$ 1.490,00'); expect(emReais(35050)).toBe('R$ 350,50'); });
  it('lê o valor digitado', () => {
    expect(reaisParaCentavos('1.490,50')).toBe(149050);
    expect(reaisParaCentavos('R$ 1490')).toBe(149000);
    expect(reaisParaCentavos('1490.5')).toBe(149050);
    expect(reaisParaCentavos('')).toBeNull();
    expect(reaisParaCentavos('abc')).toBeNull();
    expect(reaisParaCentavos('0')).toBeNull();
    expect(reaisParaCentavos('-5')).toBeNull();
    expect(reaisParaCentavos('1,234,5')).toBeNull();
  });
  it('descrição da cobrança', () => {
    expect(descricaoDaCobranca({ plano: 'individual', ciclo: null, padrao: 0, premium: 0 })).toBe('FCapEx Individual · 12 meses');
    expect(descricaoDaCobranca({ plano: 'empresa', ciclo: 'mensal', padrao: 6, premium: 4 })).toBe('FCapEx Empresa · mensal · 6 padrão + 4 premium');
    expect(descricaoDaCobranca({ plano: 'empresa', ciclo: 'anual', padrao: 6, premium: 4 })).toBe('FCapEx Empresa · 12 meses · 6 padrão + 4 premium');
  });
});

describe('desconto do Empresa anual (10 meses pelo preço de 12)', () => {
  const combos: [number, number][] = [[10, 0], [6, 4], [0, 10], [10, 5], [25, 10]];
  it('o anual custa exatamente 10 mensalidades e dá 16,67% de desconto em qualquer combinação de vagas', () => {
    for (const [padrao, premium] of combos) {
      const mensal = valorDaCobranca({ plano: 'empresa', ciclo: 'mensal', padrao, premium });
      const anual = valorDaCobranca({ plano: 'empresa', ciclo: 'anual', padrao, premium });
      expect(anual).toBe(mensal * MESES_PAGOS_NO_ANO);
      expect(Math.round((1 - anual / (mensal * 12)) * 10000) / 100).toBe(16.67);
    }
  });
  it('a renovação automática anual do Empresa usa o mesmo preço com desconto; a mensal não tem desconto', () => {
    const base = { plano: 'empresa' as const, padrao: 6, premium: 4 };
    expect(valorDaRenovacao({ ...base, meses: 12 })).toBe(valorDaCobranca({ ...base, ciclo: 'anual' }));
    expect(valorDaRenovacao({ ...base, meses: 1 })).toBe(valorDaCobranca({ ...base, ciclo: 'mensal' }));
  });
  it('o site promete "cerca de 17%" e isso é verdade: arredondando, o desconto real é 17%', () => {
    const texto = textoDoItem(PLANOS.find(pl => pl.id === 'empresa')!.itens.find(i => /cerca de \d+% de desconto/.test(textoDoItem(i)))!);
    const prometido = Number(/cerca de (\d+)% de desconto/.exec(texto)![1]);
    expect(prometido).toBe(Math.round((1 - MESES_PAGOS_NO_ANO / 12) * 100));
    expect(texto).toContain(`${MESES_PAGOS_NO_ANO} meses pelo preço de 12`);
  });
});
