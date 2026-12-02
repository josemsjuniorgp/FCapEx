import { describe, expect, it } from 'vitest';
import { calcularFrota, linhasDaFrota, normalizarMontadorFrota, parcelaAnual, PARAMS_FROTA_PADRAO, type EquipFrota, type MontadorFrota } from './frota';

const E = (o: Partial<EquipFrota>): EquipFrota => ({ id: 'x', nome: 'Equip', area: 'Mina', quantidade: 1, modo: 'compra', valor: 0, horasAno: 0, dieselLh: 0, manutHora: 0, ...o });
const M = (equipamentos: EquipFrota[], params = {}): MontadorFrota => ({ tipo: 'frota', params: { ...PARAMS_FROTA_PADRAO, precoDiesel: 5, ...params }, equipamentos });

describe('parcelaAnual', () => {
  it('bate com a planilha de referência: R$ 3.102.000 a 9% a.a. em 5 anos = R$ 797.500,80 por ano', () => {
    expect(parcelaAnual(3_102_000, 0.09, 5)).toBeCloseTo(797_500.80, 1);
    expect(2 * parcelaAnual(3_102_000, 0.09, 5)).toBeCloseTo(1_595_001.60, 1);
  });
  it('sem juros divide o valor pelo prazo; prazo zero conta como 1 ano', () => {
    expect(parcelaAnual(1000, 0, 5)).toBe(200);
    expect(parcelaAnual(1000, 0, 0)).toBe(1000);
  });
});

describe('calcularFrota', () => {
  it('compra: (parcela + manutenção) × (1 + margem); diesel à parte', () => {
    const r = calcularFrota(M([E({ quantidade: 2, modo: 'compra', valor: 3_102_000, horasAno: 1000, dieselLh: 30, manutHora: 40 })]));
    const e = r.equipamentos[0];
    expect(e.capitalAnual).toBeCloseTo(1_595_001.6, 1);
    expect(e.manutAnual).toBe(80_000);
    expect(e.locacaoAnual).toBeCloseTo((1_595_001.6 + 80_000) * 1.25, 1);
    expect(e.litros).toBe(60_000);
    expect(e.dieselAnual).toBe(300_000);
    expect(r.total).toBeCloseTo(e.locacaoAnual + 300_000, 6);
  });
  it('locação: valor mensal × 12 × unidades', () => {
    const r = calcularFrota(M([E({ quantidade: 3, modo: 'locacao', valor: 12_000, horasAno: 2000, dieselLh: 6, manutHora: 10 })]));
    expect(r.equipamentos[0].capitalAnual).toBe(432_000);
    expect(r.equipamentos[0].locacaoAnual).toBe((432_000 + 60_000) * 1.25);
    expect(r.diesel).toBe(36_000 * 5);
  });
  it('margem zero e totais por área', () => {
    const r = calcularFrota(M([
      E({ area: 'Mina', modo: 'locacao', valor: 1000, horasAno: 100, dieselLh: 10, manutHora: 1 }),
      E({ area: 'Planta', modo: 'locacao', valor: 500, horasAno: 100, dieselLh: 10 }),
      E({ area: 'Mina', modo: 'locacao', valor: 1000 }),
    ], { margem: 0 }));
    expect(r.unidades).toBe(3);
    expect(r.porArea.find(a => a.area === 'Mina')!.locacao).toBe(12_000 + 100 + 12_000);
    expect(r.porArea.find(a => a.area === 'Planta')!.total).toBe(6000 + 5000);
    expect(r.porArea.reduce((s, a) => s + a.total, 0)).toBeCloseTo(r.total, 6);
  });
  it('avisa quando há consumo de diesel e o preço do litro está zerado', () => {
    const e = E({ horasAno: 100, dieselLh: 10 });
    expect(calcularFrota(M([e], { precoDiesel: 0 })).semPrecoDiesel).toBe(true);
    expect(calcularFrota(M([e])).semPrecoDiesel).toBe(false);
    expect(calcularFrota(M([E({})], { precoDiesel: 0 })).semPrecoDiesel).toBe(false);
  });
  it('sem equipamentos: tudo zero', () => {
    const r = calcularFrota(M([]));
    expect(r.total).toBe(0); expect(r.porArea).toEqual([]);
  });
});

describe('linhasDaFrota', () => {
  const m = M([
    E({ area: 'Mina', modo: 'locacao', valor: 1000, horasAno: 100, dieselLh: 10 }),
    E({ area: 'Mina', modo: 'locacao', valor: 1000, horasAno: 50, dieselLh: 20 }),
    E({ area: 'Planta', modo: 'locacao', valor: 500 }),
  ]);
  it('uma linha de locação (fixa) e uma de diesel (variável, em litros) por área', () => {
    const ls = linhasDaFrota(m, calcularFrota(m));
    expect(ls.map(l => l.descricao)).toEqual(['Locação de equipamentos · Mina', 'Diesel dos equipamentos · Mina', 'Locação de equipamentos · Planta']);
    const dm = ls[1];
    expect(dm).toMatchObject({ montador: 'frota_diesel', grupo: 'Diesel (equipamentos móveis)', comportamento: 'variavel', unidade: 'l', quantidade: 2000, preco: 5 });
    expect(ls[0]).toMatchObject({ montador: 'frota_locacao', grupo: 'Locação de equipamentos', comportamento: 'fixo', quantidade: 1 });
    const total = ls.reduce((s, l) => s + l.quantidade * l.preco, 0);
    expect(total).toBeCloseTo(calcularFrota(m).total, 6);
  });
  it('sem preço do diesel não gera a linha de diesel', () => {
    const m2 = M(m.equipamentos, { precoDiesel: 0 });
    expect(linhasDaFrota(m2, calcularFrota(m2)).some(l => l.montador === 'frota_diesel')).toBe(false);
  });
});

describe('normalizarMontadorFrota', () => {
  it('só aceita o tipo frota e completa o que faltar', () => {
    expect(normalizarMontadorFrota(null)).toBeNull();
    expect(normalizarMontadorFrota({ tipo: 'mao_de_obra' })).toBeNull();
    const m = normalizarMontadorFrota({ tipo: 'frota', equipamentos: [{ nome: 'Caminhão', quantidade: -2, modo: 'x', valor: 'abc' }] })!;
    expect(m.params).toEqual(PARAMS_FROTA_PADRAO);
    expect(m.equipamentos[0]).toMatchObject({ quantidade: 0, modo: 'compra', valor: 0, horasAno: 0 });
  });
});
