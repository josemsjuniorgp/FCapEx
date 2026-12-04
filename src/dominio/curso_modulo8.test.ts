/**
 * Confere os números do Módulo 8 do curso (docs/curso/08-fluxo-de-caixa.md).
 * Projeto Alfa (R$ mil): CapEx 6.000 no ano 1 (obra), 5 anos de operação, receita variável de 4.800 por ano, OpEx fixo de 1.000 e variável de 1.000,
 * rampa de 50% no 1º ano de operação, depreciação linear em 5 anos, IR + CSLL de 34%, taxa de 10%.
 * A Planta de Britagem (ano de transição) usa as fixtures do manual.
 */
import { describe, expect, it } from 'vitest';
import { anosDaParada, calcularEstudo, CAPEX_PADRAO, indiceLucratividade, opexAnualBase, PREMISSAS_PADRAO, type EntradaEstudo, type LinhaEstudo, type Premissas } from './viabilidade';
import { CAMBIO, entrada, opexLinhas } from './fixturePlanta';

const LO = (o: Partial<LinhaEstudo>): LinhaEstudo => ({
  id: 'x', secao: 'opex', posicao: 1, titulo: false, item: '', descricao: '', comportamento: 'fixo', unidade: 'ano', quantidade: 1, preco: 0, moeda: 'BRL',
  anoInicio: null, anoFim: null, reajuste: 0, deducao: 0, origem: '', grupo: '', area: '', montador: '', ...o,
});
const alfa = (p: Partial<Premissas> = {}, c: Partial<typeof CAPEX_PADRAO> = {}): EntradaEstudo => ({
  tipo: 'receita', premissas: { ...PREMISSAS_PADRAO, anosObra: 1, anosOperacao: 5, depreciacaoAnos: 5, rampa: [0.5], taxa: 0.1, ...p }, capexMapas: 0,
  capex: { ...CAPEX_PADRAO, adicional: 6000, desembolso: [1], ...c },
  linhas: [LO({ secao: 'receita', descricao: 'Venda', comportamento: 'variavel', preco: 4800 }), LO({ descricao: 'OpEx fixo', preco: 1000 }), LO({ descricao: 'OpEx variável', comportamento: 'variavel', preco: 1000 })],
  cambio: { BRL: 1 },
});
const vpl = (e: EntradaEstudo) => calcularEstudo(e).vpl;
const base = vpl(alfa());

describe('módulo 8 — o fluxo do Projeto Alfa, ano a ano (exercício 1)', () => {
  const r = calcularEstudo(alfa());
  it('tabela do fluxo', () => {
    const lin = r.anos.map(a => [a.receita, a.opex, a.ebitda, a.depreciacao, a.ir, a.capex, a.caixa].map(x => +x.toFixed(2)));
    expect(lin).toEqual([
      [0, 0, 0, 0, 0, 6000, -6000],
      [2400, 1500, 900, 1200, 0, 0, 900],
      [4800, 2000, 2800, 1200, 544, 0, 2256],
      [4800, 2000, 2800, 1200, 544, 0, 2256],
      [4800, 2000, 2800, 1200, 544, 0, 2256],
      [4800, 2000, 2800, 1200, 544, 0, 2256],
    ]);
  });
  it('contas à mão: IR = 34% × (EBITDA − depreciação); ano 2 sem IR (lucro tributável negativo)', () => {
    expect(0.34 * (2800 - 1200)).toBeCloseTo(544, 10);
    expect(900 - 1200).toBe(-300);
    expect(6000 / 5).toBe(1200);
    expect(2800 - 544).toBe(2256);
    expect(4800 * 0.5).toBe(2400); expect(1000 + 1000 * 0.5).toBe(1500);
  });
  it('indicadores: VPL 1.199,35; TIR 17,4%; payback 5; descontado 6; IL 0,22 (VP do CapEx 5.454,55)', () => {
    expect(r.vpl).toBeCloseTo(1199.35, 2); expect(r.tir!).toBeCloseTo(0.1738, 4); expect(r.payback).toBe(5); expect(r.paybackDescontado).toBe(6);
    expect(r.vpCapex).toBeCloseTo(5454.55, 2); expect(indiceLucratividade(r)!).toBeCloseTo(0.22, 2);
    expect(r.anos.map(a => +a.acumulado.toFixed(0))).toEqual([-6000, -5100, -2844, -588, 1668, 3924]);
    expect(r.anos.map(a => +a.descontado.toFixed(2))).toEqual([-5454.55, 743.8, 1694.97, 1540.88, 1400.8, 1273.45]);
  });
});

describe('módulo 8 — efeito de cada premissa no VPL do Projeto Alfa (exercícios 2 a 7)', () => {
  it('sem rampa', () => { expect(vpl(alfa({ rampa: [] }))).toBeCloseTo(2320.01, 2); expect(vpl(alfa({ rampa: [] })) - base).toBeCloseTo(1120.66, 2); });
  it('sem IR: o imposto custa R$ 1.425,13 mil de VPL', () => { expect(vpl(alfa({ ir: 0 }))).toBeCloseTo(2624.48, 2); expect(vpl(alfa({ ir: 0 })) - base).toBeCloseTo(1425.13, 2); });
  it('depreciação em 10 anos em vez de 5: o mesmo caixa de imposto, mais tarde', () => {
    expect(vpl(alfa({ depreciacaoAnos: 10 }))).toBeCloseTo(580.63, 2); expect(vpl(alfa({ depreciacaoAnos: 10 })) - base).toBeCloseTo(-618.72, 2);
  });
  it('valor residual de 10% do CapEx (R$ 600 mil no último ano)', () => {
    expect(vpl(alfa({ valorResidual: 0.1 }))).toBeCloseTo(1538.04, 2); expect(vpl(alfa({ valorResidual: 0.1 })) - base).toBeCloseTo(338.68, 2);
    expect(600 / 1.1 ** 6).toBeCloseTo(338.68, 2);
  });
  it('taxa de 14%: VPL 487,33 (−712,02)', () => { expect(vpl(alfa({ taxa: 0.14 }))).toBeCloseTo(487.33, 2); expect(vpl(alfa({ taxa: 0.14 })) - base).toBeCloseTo(-712.02, 2); });
  it('reinvestimento de R$ 500 mil no ano 4', () => {
    const e = alfa({}, { reinvestimentos: [{ ano: 4, descricao: 'Troca', valor: 500 }] });
    expect(vpl(e)).toBeCloseTo(898.15, 2); expect(vpl(e) - base).toBeCloseTo(-301.2, 1);
  });
  it('parada de R$ 250 mil a cada 2 anos (anos 3 e 5): como CapEx, VPL 897,65; como despesa, 972,93', () => {
    const p = (tratamento: 'capex' | 'despesa') => alfa({}, { paradas: [{ id: 'p', descricao: 'Parada', valor: 250, primeiro: 2, cada: 2, ate: 0, base: 'operacao', tratamento }] });
    expect(anosDaParada(p('capex').capex.paradas![0], 1, 6)).toEqual([3, 5]);
    expect(vpl(p('capex'))).toBeCloseTo(897.65, 2); expect(vpl(p('despesa'))).toBeCloseTo(972.93, 2);
    expect(vpl(p('despesa')) - vpl(p('capex'))).toBeCloseTo(75.28, 2);
  });
  it('incentivo de 75% sobre 25 p.p. por 3 anos (anos 2 a 4): VPL 1.629,65', () => {
    const e = alfa({ incentivoIR: { ativo: true, reducao: 0.75, parcela: 0.25, anos: 3, inicio: 'operacao', anoInicio: 3 } });
    expect(vpl(e)).toBeCloseTo(1629.65, 2); expect(vpl(e) - base).toBeCloseTo(430.3, 1);
    expect(calcularEstudo(e).anos[2].aliquotaIr).toBeCloseTo(0.1525, 10);
  });
  it('tipo economia com os mesmos números dá o mesmo caixa (sem dedução sobre a venda)', () => {
    const e = alfa(); const ec: EntradaEstudo = { ...e, tipo: 'economia', linhas: [LO({ secao: 'economia', descricao: 'Economia', comportamento: 'variavel', preco: 4800 }), ...e.linhas.slice(1)] };
    expect(vpl(ec)).toBeCloseTo(base, 6);
  });
});

describe('módulo 8 — o ano de transição da Planta de Britagem (exercício 8)', () => {
  it('OpEx fixo e variável do ano cheio e o ano 2 proporcional à fração de 54,8% (rampa de 70%)', () => {
    const o = opexAnualBase(opexLinhas(), CAMBIO);
    expect(o.fixo).toBeCloseTo(8_344_352, 0); expect(o.variavel).toBeCloseTo(9_511_880, 0); expect(o.total).toBeCloseTo(17_856_232, 0);
    const f = 0.547945205479452;
    expect((o.fixo + o.variavel * 0.7) * f).toBeCloseTo(8_220_640, 0);
    expect(21_780_000 * 0.7 * f).toBeCloseTo(8_353_973, 0);
    expect(9_693_162.87 / 10 * f).toBeCloseTo(531_132, 0);
    const a = calcularEstudo(entrada(20)).anos[1];
    expect(a.receita).toBeCloseTo(8_353_973, 0); expect(a.opex).toBeCloseTo(8_220_640, 0); expect(a.depreciacao).toBeCloseTo(531_132, 0);
    expect(a.ebitda).toBeCloseTo(133_333, 0);
    // fim do ano 3: 90% do variável + todo o fixo
    expect(calcularEstudo(entrada(20)).anos[2].opex).toBeCloseTo(o.fixo + o.variavel * 0.9, 0);
  });
});
