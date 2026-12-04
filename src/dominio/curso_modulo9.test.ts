/**
 * Confere os números do Módulo 9 do curso (docs/curso/09-incerteza-e-risco.md).
 * Projeto Alfa (R$ mil): CapEx 6.000 (1 ano de obra), 5 anos de operação, receita variável de 4.800, OpEx fixo de 1.000 e variável de 1.000, rampa de 50%,
 * depreciação em 5 anos, IR de 34%, taxa de 10% (o mesmo do módulo 8). A Planta de Britagem usa as fixtures do manual.
 */
import { describe, expect, it } from 'vitest';
import { calcularEstudo, cenario, CAPEX_PADRAO, PREMISSAS_PADRAO, tornado, type EntradaEstudo, type LinhaEstudo, type Sensibilidade } from './viabilidade';
import { entrada } from './fixturePlanta';

const LO = (o: Partial<LinhaEstudo>): LinhaEstudo => ({
  id: 'x', secao: 'opex', posicao: 1, titulo: false, item: '', descricao: '', comportamento: 'fixo', unidade: 'ano', quantidade: 1, preco: 0, moeda: 'BRL',
  anoInicio: null, anoFim: null, reajuste: 0, deducao: 0, origem: '', grupo: '', area: '', montador: '', ...o,
});
const alfa = (): EntradaEstudo => ({
  tipo: 'receita', premissas: { ...PREMISSAS_PADRAO, anosObra: 1, anosOperacao: 5, depreciacaoAnos: 5, rampa: [0.5], taxa: 0.1 }, capexMapas: 0,
  capex: { ...CAPEX_PADRAO, adicional: 6000, desembolso: [1] },
  linhas: [LO({ secao: 'receita', descricao: 'Venda', comportamento: 'variavel', preco: 4800 }), LO({ descricao: 'OpEx fixo', preco: 1000 }), LO({ descricao: 'OpEx variável', comportamento: 'variavel', preco: 1000 })],
  cambio: { BRL: 1 },
});
const v = (e: EntradaEstudo, s: Sensibilidade = {}) => calcularEstudo(e, s).vpl;
const mi = (x: number) => x / 1e6;
const zero = (e: EntradaEstudo, chave: 'preco' | 'volume') => { let lo = -0.9, hi = 0.5; for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (v(e, { [chave]: m }) > 0) hi = m; else lo = m; } return lo; };

describe('módulo 9 — sensibilidade e tornado do Projeto Alfa', () => {
  const a = alfa();
  it('VPL-base de 1.199,35 e variações isoladas', () => {
    expect(v(a)).toBeCloseTo(1199.35, 2);
    expect(v(a, { preco: -0.1 })).toBeCloseTo(171.08, 2); expect(v(a, { preco: 0.1 })).toBeCloseTo(2227.63, 2);
    expect(v(a, { volume: -0.1 })).toBeCloseTo(385.3, 2); expect(v(a, { volume: 0.1 })).toBeCloseTo(2013.4, 2);
    expect(v(a, { capex: 0.2 })).toBeCloseTo(322.21, 2); expect(v(a, { capex: -0.2 })).toBeCloseTo(2076.49, 2);
    expect(v(a, { opexFixo: 0.2 })).toBeCloseTo(688.26, 2); expect(v(a, { opexVariavel: 0.2 })).toBeCloseTo(770.9, 2);
    expect(v(a, { taxa: 0.02 })).toBeCloseTo(822.91, 2); expect(v(a, { taxa: -0.02 })).toBeCloseTo(1622.22, 2);
  });
  it('tornado: preço › volume › CapEx › OpEx fixo › OpEx variável › taxa', () => {
    const t = tornado(a);
    expect(t.itens.map(i => i.nome)).toEqual(['Preço do produto (±20%)', 'Volume (±20%)', 'CapEx (±20%)', 'OpEx fixo (±20%)', 'OpEx variável (±20%)', 'Taxa de desconto (±2 p.p.)']);
    const amp = t.itens.map(i => +Math.abs(i.alto - i.baixo).toFixed(2));
    expect(amp).toEqual([4062.52, 3233.73, 1754.28, 1022.19, 856.9, 799.31]);
    expect(+t.itens[0].baixo.toFixed(2)).toBe(-857.2); expect(+t.itens[0].alto.toFixed(2)).toBe(3205.32);
  });
  it('variações em % do VPL-base: preço −10% tira 85,7% do VPL', () => {
    expect((v(a, { preco: -0.1 }) - v(a)) / v(a)).toBeCloseTo(-0.8574, 4);
    expect((v(a, { volume: -0.1 }) - v(a)) / v(a)).toBeCloseTo(-0.6787, 4);
  });
});

describe('módulo 9 — ponto de equilíbrio e margem de segurança', () => {
  it('Alfa: o preço de equilíbrio é 11,66% abaixo do previsto (R$ 4.240,14 mil de receita)', () => {
    const f = zero(alfa(), 'preco');
    expect(f).toBeCloseTo(-0.1166, 4); expect(4800 * (1 + f)).toBeCloseTo(4240.14, 2);
  });
  it('Planta: equilíbrio a R$ 18,02/t (−9,9%) no preço, −17,6% no volume e +151% no CapEx', () => {
    const e = entrada(20);
    const f = zero(e, 'preco'); expect(f).toBeCloseTo(-0.0992, 4); expect(20 * (1 + f)).toBeCloseTo(18.016, 3);
    expect(zero(e, 'volume')).toBeCloseTo(-0.1761, 4);
    let lo = -0.5, hi = 3; for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (v(e, { capex: m }) > 0) lo = m; else hi = m; }
    expect(lo).toBeCloseTo(1.5123, 3);
  });
  it('Planta: VPL em função do preço (R$ 17, 18, 19, 20 e 21/t)', () => {
    expect([17, 18, 19].map(p => +mi(v(entrada(p))).toFixed(3))).toEqual([-6.112, -0.087, 5.32]);
    expect(+mi(v(entrada(20))).toFixed(3)).toBe(10.669);
    expect(calcularEstudo(entrada(20), { preco: -0.1 }).tir!).toBeCloseTo(0.0987, 4);
    expect(calcularEstudo(entrada(20), { preco: -0.05 }).tir!).toBeCloseTo(0.1709, 4);
  });
  it('CapEx +50%: Alfa fica negativo (−993,50); a Planta continua positiva (R$ 7,14 mi)', () => {
    expect(v(alfa(), { capex: 0.5 })).toBeCloseTo(-993.5, 2); expect(mi(v(entrada(20), { capex: 0.5 }))).toBeCloseTo(7.141, 3);
  });
});

describe('módulo 9 — cenários', () => {
  it('Alfa: pessimista −1.646,35 (CapEx 6.900), otimista 3.094,10 (CapEx 5.700)', () => {
    const a = alfa(), pe = cenario(a, a.premissas.cenarios.pessimista), ot = cenario(a, a.premissas.cenarios.otimista);
    expect(pe.vpl).toBeCloseTo(-1646.35, 2); expect(pe.capexTotal).toBeCloseTo(6900, 6); expect(pe.tir!).toBeCloseTo(0.0031, 4); expect(pe.payback).toBe(6);
    expect(ot.vpl).toBeCloseTo(3094.1, 2); expect(ot.capexTotal).toBeCloseTo(5700, 6); expect(ot.tir!).toBeCloseTo(0.2895, 4); expect(ot.payback).toBe(4);
  });
  it('Planta: a soma dos efeitos isolados (−26,76) é menor que o efeito combinado (−29,52); no otimista, +18,40 contra +18,85', () => {
    const e = entrada(20), b = v(e), pess = e.premissas.cenarios;
    const ind: Sensibilidade[] = [{ preco: -0.1 }, { volume: -0.1 }, { capex: 0.15 }, { opexFixo: 0.1, opexVariavel: 0.1 }];
    const efeitos = ind.map(s => v(e, s) - b);
    expect(efeitos.map(x => +mi(x).toFixed(3))).toEqual([-10.756, -6.025, -1.058, -8.924]);
    expect(mi(efeitos.reduce((s, x) => s + x, 0))).toBeCloseTo(-26.763, 3);
    expect(mi(cenario(e, pess.pessimista).vpl - b)).toBeCloseTo(-29.517, 3);
    const ind2: Sensibilidade[] = [{ preco: 0.1 }, { volume: 0.05 }, { capex: -0.05 }, { opexFixo: -0.05, opexVariavel: -0.05 }];
    expect(mi(ind2.reduce((s, x) => s + v(e, x) - b, 0))).toBeCloseTo(18.397, 3);
    expect(mi(cenario(e, pess.otimista).vpl - b)).toBeCloseTo(18.849, 3);
  });
});
