import { describe, expect, it } from 'vitest';
import { calcularEnergia, fdDoTipo, linhasDaEnergia, MONTADOR_ENERGIA_PADRAO, normalizarMontadorEnergia, PARAMS_ENERGIA_PADRAO, type CargaEnergia, type MontadorEnergia } from './energia';

const C = (o: Partial<CargaEnergia>): CargaEnergia => ({ id: 'x', nome: 'Carga', area: 'Planta', quantidade: 1, kw: 0, tipo: 'motor', fd: 0.8, horasAno: null, ...o });
const M = (cargas: CargaEnergia[], params = {}): MontadorEnergia => ({ tipo: 'energia', params: { ...PARAMS_ENERGIA_PADRAO, ...params }, cargas });

describe('calcularEnergia', () => {
  it('bate com a planilha de referência: 707,6 kW instalados → 565,7 kW de demanda → 10,06 kWh/t a 56,25 t/h', () => {
    // a válvula desviadora (0,75 kW) usa o FD de válvula (0,3); as demais cargas, o de motor de uso geral (0,8)
    const cargas = [C({ kw: 0.75, tipo: 'valvula', fd: fdDoTipo('valvula') }), ...[92.4, 60, 300, 5.5, 0.75, 160, 1.5, 50, 36.7].map(k => C({ kw: k, fd: fdDoTipo('motor') }))];
    const r = calcularEnergia(M(cargas, { produtividade: 56.25, horasAno: 8000 }));
    expect(r.instaladaKw).toBeCloseTo(707.6, 2);
    expect(r.demandaKw).toBeCloseTo(565.7, 1);
    expect(r.kwhPorT).toBeCloseTo(10.06, 2);
  });
  it('consumo = demanda × horas ÷ 1000; custo = consumo × preço', () => {
    const r = calcularEnergia(M([C({ quantidade: 2, kw: 300, fd: 0.8 })], { horasAno: 8000, precoMWh: 340 }));
    expect(r.cargas[0].demandaKw).toBe(480);
    expect(r.mwhAno).toBe(3840);
    expect(r.custoAnual).toBe(3840 * 340);
  });
  it('horas próprias da carga valem no lugar das horas gerais', () => {
    const r = calcularEnergia(M([C({ kw: 50, fd: 1, horasAno: 4000 }), C({ kw: 50, fd: 1 })], { horasAno: 8000, precoMWh: 100 }));
    expect(r.cargas[0].mwhAno).toBe(200); expect(r.cargas[1].mwhAno).toBe(400);
    expect(r.custoAnual).toBe(60_000);
  });
  it('sem produtividade não há kWh/t; sem preço avisa', () => {
    const r = calcularEnergia(M([C({ kw: 100 })], { precoMWh: 0 }));
    expect(r.kwhPorT).toBeNull(); expect(r.semPreco).toBe(true);
    expect(calcularEnergia(M([C({ kw: 100 })], { precoMWh: 1 })).semPreco).toBe(false);
    expect(calcularEnergia(M([C({ kw: 0 })], { precoMWh: 0 })).semPreco).toBe(false);
  });
  it('totais por área', () => {
    const r = calcularEnergia(M([C({ area: 'A', kw: 100, fd: 1 }), C({ area: 'B', kw: 50, fd: 1 }), C({ area: 'A', kw: 10, fd: 1 })], { horasAno: 1000, precoMWh: 10 }));
    expect(r.porArea[0]).toMatchObject({ area: 'A', demandaKw: 110, mwhAno: 110, custoAnual: 1100 });
    expect(r.porArea.reduce((s, a) => s + a.custoAnual, 0)).toBeCloseTo(r.custoAnual, 6);
  });
  it('fator de demanda por tipo de carga (tabela da planilha)', () => {
    expect(fdDoTipo('motor')).toBe(0.8); expect(fdDoTipo('compressor')).toBe(0.7); expect(fdDoTipo('solda')).toBe(0.3); expect(fdDoTipo('ilumina')).toBe(1);
    expect(fdDoTipo('inexistente')).toBe(1);
  });
});

describe('linhasDaEnergia', () => {
  it('uma linha variável por área, em MWh, com grupo Energia elétrica', () => {
    const m = M([C({ area: 'Processo principal', kw: 100, fd: 1 }), C({ area: 'Utilidades e apoio', kw: 10, fd: 1 }), C({ area: 'Processo principal', kw: 100, fd: 1 })], { horasAno: 1000, precoMWh: 300 });
    const ls = linhasDaEnergia(m, calcularEnergia(m));
    expect(ls.map(l => l.descricao)).toEqual(['Energia elétrica · Processo principal', 'Energia elétrica · Utilidades e apoio']);
    expect(ls[0]).toMatchObject({ montador: 'energia', grupo: 'Energia elétrica', unidade: 'MWh', quantidade: 200, preco: 300 });
    expect(ls.reduce((s, l) => s + l.quantidade * l.preco, 0)).toBeCloseTo(calcularEnergia(m).custoAnual, 6);
  });
  it('sem preço não gera linhas', () => {
    const m = M([C({ kw: 100 })]);
    expect(linhasDaEnergia(m, calcularEnergia(m))).toEqual([]);
  });
});

describe('normalizarMontadorEnergia', () => {
  it('só aceita o tipo energia e completa o que faltar', () => {
    expect(normalizarMontadorEnergia(null)).toBeNull();
    expect(normalizarMontadorEnergia({ tipo: 'frota' })).toBeNull();
    const m = normalizarMontadorEnergia({ tipo: 'energia', cargas: [{ nome: 'Ventilador', tipo: 'xyz', kw: -5, fd: 7, horasAno: 99999 }] })!;
    expect(m.params).toEqual(PARAMS_ENERGIA_PADRAO);
    expect(m.cargas[0]).toMatchObject({ tipo: 'motor', kw: 0, fd: 1, horasAno: 8784, quantidade: 1 });
    expect(normalizarMontadorEnergia({ tipo: 'energia' })!.cargas).toEqual(MONTADOR_ENERGIA_PADRAO.cargas);
  });
});
