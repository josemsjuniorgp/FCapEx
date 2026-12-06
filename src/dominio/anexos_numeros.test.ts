/**
 * Confere os números dos anexos do manual (Anexo B, fórmulas) e do curso (anexo de fórmulas e módulo 11).
 * Exemplo do Anexo B: "projeto mini" (R$ mil) de 1 ano de obra e 3 de operação, que se confere à mão.
 * Se o motor mudar e algum número mudar, o texto do anexo precisa ser revisto.
 */
import { describe, expect, it } from 'vitest';
import { CAMBIO, LO } from './fixturePlanta';
import { calcular } from './calculo';
import { itemVazio } from './pq';
import type { Item, Parametros, Tributo } from './tipos';
import { calcularEstudo, CAPEX_PADRAO, cenario, indiceLucratividade, PREMISSAS_PADRAO, tirDe, tornado, type EntradaEstudo } from './viabilidade';

const mini = (extra: Partial<EntradaEstudo['premissas']> = {}, linhas = [
  LO({ secao: 'receita', descricao: 'Venda', quantidade: 1, preco: 700 }),
  LO({ descricao: 'Operação', quantidade: 1, preco: 200 }),
]): EntradaEstudo => ({
  tipo: 'receita', capexMapas: 1000, cambio: CAMBIO, linhas,
  premissas: { ...PREMISSAS_PADRAO, anosObra: 1, anosOperacao: 3, anoBase: 2027, taxa: 0.10, ir: 0.34, depreciacaoAnos: 3, valorResidual: 0, rampa: [], ...extra },
  capex: { ...CAPEX_PADRAO, desembolso: [1] },
});

describe('Anexo B — fluxo de caixa do projeto mini (R$ mil)', () => {
  const r = calcularEstudo(mini());

  it('4 anos: obra no ano 1 e operação nos anos 2 a 4', () => {
    expect(r.anos.map(a => a.fase)).toEqual(['obra', 'operacao', 'operacao', 'operacao']);
    expect(r.anos[0].capex).toBe(1000);
    expect(r.anos[0].caixa).toBe(-1000);
  });

  it('operação: EBITDA 500 − IR 56,67 = caixa 443,33 (depreciação 1.000 ÷ 3 = 333,33)', () => {
    const a = r.anos[1];
    expect(a.receita).toBe(700); expect(a.opex).toBe(200); expect(a.ebitda).toBe(500);
    expect(a.depreciacao).toBeCloseTo(333.3333, 4);
    expect(a.ir).toBeCloseTo(0.34 * (500 - 1000 / 3), 6);          // 56,6667
    expect(a.ir).toBeCloseTo(56.6667, 4);
    expect(a.caixa).toBeCloseTo(443.3333, 4);
  });

  it('VPL = Σ caixa_t ÷ 1,10^t, com t começando em 1', () => {
    const c = 500 - 0.34 * (500 - 1000 / 3);
    const vpl = -1000 / 1.1 + c / 1.1 ** 2 + c / 1.1 ** 3 + c / 1.1 ** 4;
    expect(r.vpl).toBeCloseTo(vpl, 6);
    expect(r.vpl).toBeCloseTo(-909.0909 + 366.3912 + 333.0829 + 302.8026, 3);
    expect(r.vpl).toBeCloseTo(93.1858, 3);
  });

  it('VP do CapEx 909,09; IL = VPL ÷ VP do CapEx = 0,1025', () => {
    expect(r.vpCapex).toBeCloseTo(1000 / 1.1, 6);
    expect(indiceLucratividade(r)!).toBeCloseTo(0.10250, 4);
  });

  it('acumulado: −1.000, −556,67, −113,33, +330; payback no ano 4', () => {
    expect(r.anos.map(a => Math.round(a.acumulado * 100) / 100)).toEqual([-1000, -556.67, -113.33, 330]);
    expect(r.payback).toBe(4);
  });

  it('TIR zera o VPL (≈ 15,7% a.a.)', () => {
    expect(r.tir!).toBeCloseTo(0.15736, 4);
    const t = r.tir!;
    const caixas = r.anos.map(a => a.caixa);
    expect(caixas.reduce((s, c, i) => s + c / (1 + t) ** (i + 1), 0)).toBeCloseTo(0, 6);
    expect(tirDe(caixas)!).toBeCloseTo(t, 10);
  });

  it('LCC = CapEx 1.000 + OpEx 3 × 200 = 1.600 (sem desconto)', () => {
    expect(r.lcc).toBe(1600);
  });

  it('valor residual de 10% entra no último ano, sem imposto: +100', () => {
    const x = calcularEstudo(mini({ valorResidual: 0.1 }));
    expect(x.anos[3].caixa - r.anos[3].caixa).toBeCloseTo(100, 6);
  });

  it('o IR não é negativo: com prejuízo no ano, IR = 0 e não há compensação nos anos seguintes', () => {
    const prej = calcularEstudo(mini({}, [
      LO({ secao: 'receita', descricao: 'Venda', quantidade: 1, preco: 700, anoInicio: 3 }),
      LO({ descricao: 'Operação', quantidade: 1, preco: 200 }),
    ]));
    expect(prej.anos[1].ebitda).toBe(-200);
    expect(prej.anos[1].ir).toBe(0);
    expect(prej.anos[2].ir).toBeCloseTo(0.34 * (500 - 1000 / 3), 6);   // igual ao caso sem prejuízo: o prejuízo do ano 2 não abate
  });

  it('incentivo: alíquota = IR − parcela × redução (34% − 25% × 75% = 15,25%)', () => {
    const x = calcularEstudo({ ...mini(), premissas: { ...mini().premissas, incentivoIR: { ativo: true, inicio: 'operacao', anoInicio: 1, anos: 10, parcela: 0.25, reducao: 0.75 } } });
    expect(x.anos[1].aliquotaIr).toBeCloseTo(0.1525, 10);
  });

  it('tornado: o preço é a premissa de maior amplitude no projeto mini', () => {
    const t = tornado(mini());
    expect(t.itens[0].nome).toMatch(/^Preço/);
  });

  it('cenário com preço −10% reduz a receita para 630', () => {
    const x = cenario(mini(), { preco: -0.1, volume: 0, capex: 0, opex: 0 });
    expect(x.anos[1].receita).toBeCloseTo(630, 6);
  });
});

describe('Banco de exercícios do curso — projeto mini (R$ mil)', () => {
  const base = calcularEstudo(mini());

  it('preço −10% (receita 630): caixa 397,13 por ano de operação e VPL ≈ −11,26', () => {
    const x = cenario(mini(), { preco: -0.1, volume: 0, capex: 0, opex: 0 });
    expect(x.anos[1].caixa).toBeCloseTo(430 - 0.34 * (430 - 1000 / 3), 6);
    expect(x.anos[1].caixa).toBeCloseTo(397.1333, 3);
    expect(x.vpl).toBeCloseTo(-1000 / 1.1 + 397.1333 * (1 / 1.21 + 1 / 1.331 + 1 / 1.4641), 2);
    expect(x.vpl).toBeCloseTo(-11.2620, 3);
  });

  it('valor residual de 10% acrescenta 100 ÷ 1,1⁴ = 68,30 ao VPL', () => {
    const x = calcularEstudo(mini({ valorResidual: 0.1 }));
    expect(x.vpl - base.vpl).toBeCloseTo(100 / 1.1 ** 4, 6);
    expect(100 / 1.1 ** 4).toBeCloseTo(68.3013, 4);
  });

  it('taxa de 20%: VPL negativo (−55,1), porque a TIR (15,74%) fica abaixo da taxa', () => {
    const x = calcularEstudo(mini({ taxa: 0.20 }));
    expect(x.vpl).toBeCloseTo(-55.1, 1);
    expect(x.vpl).toBeLessThan(0);
    expect(x.tir!).toBeLessThan(0.20);
  });

  it('taxa de 15%: VPL ≈ +10,63 (perto da TIR de 15,74%)', () => {
    const x = calcularEstudo(mini({ taxa: 0.15 }));
    expect(x.vpl).toBeCloseTo(-1000 / 1.15 + 443.3333 * (1 / 1.15 ** 2 + 1 / 1.15 ** 3 + 1 / 1.15 ** 4), 2);
    expect(x.vpl).toBeCloseTo(10.6346, 3);
  });

  it('depreciação em 4 anos em vez de 3 (só 3 anos de operação): 250 do CapEx nunca são deduzidos e o VPL cai', () => {
    const x = calcularEstudo(mini({ depreciacaoAnos: 4 }));
    // só 3 anos de operação: depreciam-se 3/4 do CapEx (750), e 250 nunca são deduzidos
    expect(x.anos.reduce((s, a) => s + a.depreciacao, 0)).toBeCloseTo(750, 6);
    expect(x.vpl).toBeCloseTo(29.1305, 3);
    expect(x.vpl).toBeLessThan(base.vpl);
  });

  it('receita de 700 só a partir do ano 3: o ano 2 tem EBITDA −200 e IR 0, e o VPL cai', () => {
    const x = calcularEstudo(mini({}, [
      LO({ secao: 'receita', descricao: 'Venda', quantidade: 1, preco: 700, anoInicio: 3 }),
      LO({ descricao: 'Operação', quantidade: 1, preco: 200 }),
    ]));
    expect(x.anos[1].ebitda).toBe(-200); expect(x.anos[1].ir).toBe(0);
    expect(x.vpl).toBeCloseTo(-438.4946, 3);
    expect(x.vpl).toBeLessThan(base.vpl);
  });
});

describe('Banco de exercícios do curso — linha do orçamento', () => {
  it('base de R$ 250.000 com PIS 1,65% + COFINS 7,60% + ISS 5,00% (14,25%): parcial R$ 291.545,19; tributos R$ 41.545,19; com provisão de 4% R$ 303.207,00', () => {
    const t = (id: string, aliquota: number): Tributo => ({ id, nome: id, aliquota, fornecimento: true, servico: true, nacional: true, importado: true });
    const P: Parametros = { cambio: { BRL: 1 }, tributos: [t('pis', 0.0165), t('cof', 0.076), t('iss', 0.05)], fretes: [], bdis: [] };
    const it: Item = { ...itemVazio('x', 0), desc: 'x', qtd: 1, preco: 250000, tipo: 'C', orig: 'N', moeda: 'BRL', prov: 0.04 };
    const r = calcular(it, P);
    expect(r.aliquota).toBeCloseTo(0.1425, 10);
    expect(r.parc).toBeCloseTo(291545.19, 2); expect(r.trib).toBeCloseTo(41545.19, 2);
    expect(r.ger).toBeCloseTo(303207.0, 0);
    expect(250000 * 1.1425).toBeCloseTo(285625, 2);          // "por fora" daria menos
  });
});
