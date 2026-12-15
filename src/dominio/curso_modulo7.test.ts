/**
 * Confere os números do Módulo 7 do curso (docs/curso/07-matematica-financeira.md).
 * As fórmulas são escritas aqui, à parte do motor; o caso da Planta de Britagem usa o motor (calcularEstudo) com as fixtures do manual.
 * O projeto de exemplo, em R$ mil: −1.000 no ano 1 e +350 nos anos 2 a 6, taxa de 10%.
 */
import { describe, expect, it } from 'vitest';
import { calcularEstudo, indiceLucratividade, tirDe } from './viabilidade';
import { entrada } from './fixturePlanta';

const vp = (vf: number, i: number, n: number) => vf / (1 + i) ** n;
const vplDe = (c: number[], i: number) => c.reduce((s, x, k) => s + x / (1 + i) ** (k + 1), 0);
const anuidade = (i: number, n: number) => (1 - (1 + i) ** -n) / i;
const FLUXO = [-1000, 350, 350, 350, 350, 350];

describe('módulo 7 — valor presente, futuro, taxa real, WACC', () => {
  it('seção 2: valor presente e futuro', () => {
    expect(vp(1000, 0.1, 3)).toBeCloseTo(751.31, 2);
    expect(1.1 ** 3).toBeCloseTo(1.331, 10);
    expect(vp(50000, 0.12, 4)).toBeCloseTo(31775.9, 1);
    expect(1.12 ** 4).toBeCloseTo(1.5735, 4);
    expect(1 / 1.1 ** 20).toBeCloseTo(0.149, 3);
    expect(20000 * 1.08 ** 5).toBeCloseTo(29386.56, 2);
    expect(1.08 ** 5).toBeCloseTo(1.4693, 4);
    expect(vp(1000, 0.14, 3)).toBeCloseTo(674.97, 2);
    expect(1.14 ** 3).toBeCloseTo(1.4815, 4);
  });
  it('seção 3: taxa real e nominal (Fisher)', () => {
    expect(1.125 / 1.045 - 1).toBeCloseTo(0.0766, 4);
    expect(0.125 - 0.045).toBeCloseTo(0.08, 10);                    // subtrair dá 8%: um pouco acima da real
    expect(1.08 * 1.05 - 1).toBeCloseTo(0.134, 10);
  });
  it('seção 4: WACC de 60% a 14% e 40% a 8% com IR de 34%', () => {
    const kd = 0.08 * (1 - 0.34);
    expect(kd).toBeCloseTo(0.0528, 10);
    expect(0.6 * 0.14).toBeCloseTo(0.084, 10);
    expect(0.4 * kd).toBeCloseTo(0.02112, 10);
    expect(0.6 * 0.14 + 0.4 * kd).toBeCloseTo(0.10512, 10);
  });
});

describe('módulo 7 — VPL, TIR, payback e IL do projeto de exemplo', () => {
  it('seção 5.1: tabela ano a ano e VPL de R$ 297,07 mil', () => {
    const fatores = FLUXO.map((_, k) => 1 / 1.1 ** (k + 1));
    expect(fatores.map(f => +f.toFixed(4))).toEqual([0.9091, 0.8264, 0.7513, 0.683, 0.6209, 0.5645]);
    const desc = FLUXO.map((x, k) => x * fatores[k]);
    expect(desc.map(x => +x.toFixed(2))).toEqual([-909.09, 289.26, 262.96, 239.05, 217.32, 197.57]);
    expect(desc.reduce((a, b) => a + b, 0)).toBeCloseTo(297.07, 2);
    expect(vplDe(FLUXO, 0.1)).toBeCloseTo(297.07, 2);
  });
  it('seção 5.2: o VPL cai com a taxa', () => {
    expect([0, 0.06, 0.1, 0.14, 0.2].map(i => +vplDe(FLUXO, i).toFixed(2))).toEqual([750, 447.48, 297.07, 176.82, 38.93]);
  });
  it('seção 6: TIR de 22,11% (a 25% o VPL é negativo)', () => {
    expect(tirDe(FLUXO)!).toBeCloseTo(0.2211, 4);
    expect(vplDe(FLUXO, tirDe(FLUXO)!)).toBeCloseTo(0, 6);
    expect(vplDe(FLUXO, 0.25)).toBeLessThan(0);
  });
  it('seção 7: payback simples no ano 4 e descontado no ano 5', () => {
    let a = 0, ad = 0; const acum: number[] = [], acumD: number[] = [];
    FLUXO.forEach((x, k) => { a += x; ad += x / 1.1 ** (k + 1); acum.push(a); acumD.push(ad); });
    expect(acum).toEqual([-1000, -650, -300, 50, 400, 750]);
    expect(acumD.map(x => +x.toFixed(2))).toEqual([-909.09, -619.83, -356.87, -117.82, 99.5, 297.07]);
    expect(acum.findIndex(x => x >= 0) + 1).toBe(4);
    expect(acumD.findIndex(x => x >= 0) + 1).toBe(5);
  });
  it('seção 8 e exercício 5: IL = VPL ÷ VP do CapEx', () => {
    expect([[3, 5], [4, 10], [8, 40]].map(([v, c]) => v / c)).toEqual([0.6, 0.4, 0.2]);
  });
});

describe('módulo 7 — custo do ciclo de vida (seção 9 e exercício 6)', () => {
  it('somando sem descontar A é a mais barata; em valor presente é B', () => {
    expect(1000 + 200 * 10).toBe(3000); expect(600 + 250 * 10).toBe(3100);
    expect(anuidade(0.1, 10)).toBeCloseTo(6.1446, 4);
    expect(1000 + 200 * anuidade(0.1, 10)).toBeCloseTo(2228.91, 2);
    expect(600 + 250 * anuidade(0.1, 10)).toBeCloseTo(2136.14, 2);
  });
  it('equilíbrio: OpEx de B de R$ 265,1 mil por ano', () => {
    expect((1000 + 200 * anuidade(0.1, 10) - 600) / anuidade(0.1, 10)).toBeCloseTo(265.1, 1);
  });
});

describe('módulo 7 — exercício 7 e fluxo com mais de uma troca de sinal', () => {
  it('fator de desconto do ano 4 e VP do caixa de R$ 2.919.254', () => {
    expect(1 / 1.1 ** 4).toBeCloseTo(0.683, 3);
    expect(2_919_254 / 1.1 ** 4).toBeCloseTo(1_993_890, -1);
  });
  it('a Alternativa base da Planta: payback 6, payback descontado 8, acumulado descontado −22.917 (ano 7) e +1.338.937 (ano 8)', () => {
    const r = calcularEstudo(entrada(20));
    expect(r.anos[3].caixa).toBeCloseTo(2_919_254, 0);
    expect(r.anos[3].descontado).toBeCloseTo(1_993_890, 0);
    expect(r.anos[6].acumuladoDescontado).toBeCloseTo(-22_917, 0);
    expect(r.anos[7].acumuladoDescontado).toBeCloseTo(1_338_937, 0);
    expect(r.payback).toBe(6); expect(r.paybackDescontado).toBe(8);
    expect(r.vpl).toBeCloseTo(10_668_504, 0);
    expect(indiceLucratividade(r)!).toBeGreaterThan(1);
  });
  it('um fluxo que troca de sinal duas vezes tem duas taxas que zeram o VPL (10% e 20%)', () => {
    const f = [-100, 230, -132];
    expect(vplDe(f, 0.1)).toBeCloseTo(0, 8); expect(vplDe(f, 0.2)).toBeCloseTo(0, 8);
    expect(-100 / 1.1 + 230 / 1.21 - 132 / 1.331).toBeCloseTo(0, 8); expect([-100 / 1.1, 230 / 1.21, -132 / 1.331].map(x => +x.toFixed(2))).toEqual([-90.91, 190.08, -99.17]);
    expect([-100 / 1.2, 230 / 1.44, -132 / 1.728].map(x => +x.toFixed(2))).toEqual([-83.33, 159.72, -76.39]);
    expect(vplDe(f, 0.15)).toBeCloseTo(0.16, 2); expect(vplDe(f, 0.05)).toBeLessThan(0); expect(vplDe(f, 0.25)).toBeLessThan(0);
    expect(tirDe(f)).toBeNull();            // o FCapEx não mostra TIR nesse caso (aparece "—"): use o VPL
  });
});

describe('módulo 7 — desconto do CapEx na data média do gasto (convenção do FCapEx)', () => {
  it('R$ 1.000 gastos no ano 1 a 10% a.a.: fim do ano = 909,09; meio do ano (t = 0,5) = 953,46', () => {
    expect(1000 / 1.1).toBeCloseTo(909.09, 2);
    expect(1000 / Math.sqrt(1.1)).toBeCloseTo(953.46, 2);
    expect(1000 / Math.sqrt(1.1)).toBeGreaterThan(1000 / 1.1);   // gasto mais cedo → pesa mais no VPL
  });
});
