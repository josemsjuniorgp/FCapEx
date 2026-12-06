/**
 * Confere os números do módulo 11 do curso (estudo de caso integrado): Planta de Britagem, "Alternativa base",
 * do orçamento à decisão. Parte dos números já é conferida pelos testes dos capítulos 9 a 21 do manual e dos módulos 7 a 10;
 * aqui ficam os que o módulo calcula ou combina. Se o motor mudar e algum número mudar, o texto do módulo precisa ser revisto.
 */
import { describe, expect, it } from 'vitest';
import { entrada, T_ANO } from './fixturePlanta';
import { calcularEstudo, cenario, indiceLucratividade, tornado } from './viabilidade';

const mi = (x: number) => x / 1e6;
const r = calcularEstudo(entrada(20));

describe('curso módulo 11 — o estudo da Planta de Britagem', () => {
  it('indicadores: CapEx R$ 9,69 mi; VPL R$ 10,67 mi; TIR 23,5%; payback ano 6 (descontado, ano 8); IL 1,23; LCC R$ 374,1 mi', () => {
    expect(mi(r.capexTotal)).toBeCloseTo(9.693, 3); expect(mi(r.vpCapex)).toBeCloseTo(8.670, 3);
    expect(mi(r.vpl)).toBeCloseTo(10.669, 3); expect(r.tir!).toBeCloseTo(0.2346, 4);
    expect(r.payback).toBe(6); expect(r.paybackDescontado).toBe(8);
    expect(indiceLucratividade(r)!).toBeCloseTo(1.2304, 4); expect(mi(r.lcc)).toBeCloseTo(374.087, 3);
  });

  it('ano cheio: receita líquida R$ 21,78 mi − OpEx R$ 17,86 mi = EBITDA R$ 3,92 mi (margem 18,0%)', () => {
    const a = r.anos[3];                       // ano 4: operação plena
    expect(a.fase).toBe('operacao');
    expect(mi(a.receita)).toBeCloseTo(21.780, 3); expect(mi(a.opex)).toBeCloseTo(17.856, 3); expect(mi(a.ebitda)).toBeCloseTo(3.924, 3);
    expect(a.ebitda / a.receita).toBeCloseTo(0.1802, 4);
    expect(21.78 / 1.2).toBeCloseTo(18.15, 2);              // receita líquida por tonelada: 20 × (1 − 0,0925)
    expect(mi(a.opex) / 1.2).toBeCloseTo(14.88, 2);         // OpEx por tonelada, até o destino
    expect(T_ANO).toBe(1_200_000);
  });

  it('ano cheio: depreciação R$ 0,969 mi; IR de 34% sobre (3,924 − 0,969) = R$ 1,005 mi; caixa R$ 2,919 mi', () => {
    const a = r.anos[3];
    expect(mi(a.depreciacao)).toBeCloseTo(0.969, 3);
    expect(mi(a.ir)).toBeCloseTo(0.34 * (3.923768 - 0.969316), 3); expect(mi(a.ir)).toBeCloseTo(1.005, 3);
    expect(mi(a.caixa)).toBeCloseTo(2.919, 3);
  });

  it('anos 1 e 2: caixa −R$ 7,98 mi e −R$ 1,58 mi; o ano 2 é de transição (opera 54,8% do ano e ainda recebe CapEx de R$ 1,71 mi)', () => {
    expect(mi(r.anos[0].caixa)).toBeCloseTo(-7.981, 3); expect(mi(r.anos[0].capex)).toBeCloseTo(7.981, 3);
    expect(r.anos[1].fase).toBe('transicao'); expect(r.anos[1].fracaoOperacao).toBeCloseTo(0.5479, 4);
    expect(mi(r.anos[1].capex)).toBeCloseTo(1.712, 3); expect(mi(r.anos[1].caixa)).toBeCloseTo(-1.579, 3);
  });

  it('acumulado: −7,98 · −9,56 · −7,45 · −4,53 · −1,61 · +1,31 (payback no ano 6); o mínimo é −R$ 9,56 mi no ano 2', () => {
    const ac = r.anos.map(a => mi(a.acumulado));
    expect(ac.slice(0, 6).map(x => Math.round(x * 100) / 100)).toEqual([-7.98, -9.56, -7.45, -4.53, -1.61, 1.31]);
    expect(Math.min(...ac)).toBeCloseTo(-9.560, 3);
  });

  it('a depreciação (10 anos, a partir do ano de transição) acaba no ano 12, com um resto de R$ 0,44 mi; no ano 14 o IR sobe para R$ 1,33 mi e o caixa cai para R$ 2,59 mi', () => {
    expect(mi(r.anos[10].depreciacao)).toBeCloseTo(0.969, 3);
    expect(mi(r.anos[11].depreciacao)).toBeCloseTo(0.438, 3);
    expect(r.anos[12].depreciacao).toBeCloseTo(0, 6);
    expect(mi(r.anos.reduce((s, a) => s + a.depreciacao, 0))).toBeCloseTo(9.693, 3);
    expect(mi(r.anos[13].ir)).toBeCloseTo(1.334, 3); expect(mi(r.anos[13].caixa)).toBeCloseTo(2.590, 3);
  });
});

describe('curso módulo 11 — risco', () => {
  it('tornado: amplitude do preço R$ 45,3 mi, volume 24,1 e CapEx 2,8 (a menor)', () => {
    const t = tornado(entrada(20));
    const amp = (n: RegExp) => { const i = t.itens.find(x => n.test(x.nome))!; return mi(i.alto - i.baixo); };
    expect(amp(/^Preço/)).toBeCloseTo(45.281, 2); expect(amp(/^Volume/)).toBeCloseTo(24.07, 2); expect(amp(/^CapEx/)).toBeCloseTo(2.82, 2);
    expect(t.itens[0].nome).toMatch(/^Preço/); expect(t.itens[t.itens.length - 1].nome).toMatch(/^CapEx/);
  });

  it('preço de equilíbrio R$ 18,02/t (−9,9%): R$ 19/t dá VPL de R$ 5,32 mi; R$ 18,5/t, R$ 2,65 mi; R$ 17/t, −R$ 6,11 mi', () => {
    const vpl = (p: number) => mi(calcularEstudo(entrada(p)).vpl);
    expect(vpl(19)).toBeCloseTo(5.320, 3); expect(vpl(18.5)).toBeCloseTo(2.646, 3); expect(vpl(17)).toBeCloseTo(-6.112, 3);
    let lo = 15, hi = 20;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (vpl(m) > 0) hi = m; else lo = m; }
    expect(lo).toBeCloseTo(18.0, 1); expect(lo).toBeCloseTo(18.0156, 3);
    expect((20 - lo) / 20).toBeCloseTo(0.0991, 3);
  });

  it('cenários: pessimista −R$ 18,85 mi (sem TIR e payback), base R$ 10,67 mi, otimista R$ 29,52 mi', () => {
    const e = entrada(20);
    const ps = cenario(e, { preco: -0.1, volume: -0.1, capex: 0.15, opex: 0.1 });
    const ot = cenario(e, { preco: 0.1, volume: 0.05, capex: -0.05, opex: -0.05 });
    expect(mi(ps.vpl)).toBeCloseTo(-18.849, 3); expect(ps.tir).toBeNull(); expect(ps.payback).toBeNull();
    expect(mi(ot.vpl)).toBeCloseTo(29.52, 2);
  });
});
