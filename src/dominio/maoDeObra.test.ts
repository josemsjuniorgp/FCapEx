import { describe, expect, it } from 'vitest';
import { calcularMaoDeObra, linhasDoMontador, normalizarMontador, PARAMS_MO_PADRAO, type CargoMO, type MontadorMO } from './maoDeObra';

const C = (o: Partial<CargoMO>): CargoMO => ({ id: 'x', funcao: 'Cargo', vinculo: 'proprio', area: 'Planta', regime: 'turno', posicoes: 1, turnos: 4, salario: 1000, ...o });
const M = (cargos: CargoMO[]): MontadorMO => ({ tipo: 'mao_de_obra', params: PARAMS_MO_PADRAO, cargos });

describe('calcularMaoDeObra', () => {
  it('turno: efetivo = base × (1 + férias + reserva), arredondado para cima', () => {
    // 3 posições × 4 turnos = 12; × (1 + 1/12 + 0,05) = 13,6 → 14
    const r = calcularMaoDeObra(M([C({ posicoes: 3 })]));
    expect(r.cargos[0]).toMatchObject({ base: 12, efetivo: 14 });
    // custo mensal = 14 × 1000 × 2,4; anual = × 12
    expect(r.cargos[0].mensal).toBeCloseTo(33600, 6);
    expect(r.cargos[0].anual).toBeCloseTo(403200, 6);
  });
  it('administrativo não recebe cobertura e ignora turnos', () => {
    const r = calcularMaoDeObra(M([C({ regime: 'adm', posicoes: 8, turnos: 4, salario: 3410 })]));
    expect(r.cargos[0]).toMatchObject({ base: 8, efetivo: 8 });
    expect(r.cargos[0].anual).toBeCloseTo(8 * 3410 * 2.4 * 12, 6);
  });
  it('terceiro usa o fator de terceiro', () => {
    const r = calcularMaoDeObra(M([C({ vinculo: 'terceiro', regime: 'adm', posicoes: 12, salario: 2308 })]));
    expect(r.cargos[0].anual).toBeCloseTo(12 * 2308 * 3.2 * 12, 6);
  });
  it('divisão exata não ganha uma pessoa a mais por erro de ponto flutuante', () => {
    const m = { ...M([C({ posicoes: 12 })]), params: { ...PARAMS_MO_PADRAO, ferias: 0.25, reserva: 0 } };
    expect(calcularMaoDeObra(m).cargos[0]).toMatchObject({ base: 48, efetivo: 60 });
  });
  it('totais por vínculo e por área', () => {
    const r = calcularMaoDeObra(M([
      C({ vinculo: 'proprio', regime: 'adm', area: 'Planta', posicoes: 2, salario: 1000 }),
      C({ vinculo: 'terceiro', regime: 'turno', area: 'Mina', posicoes: 10, turnos: 4, salario: 2000 }),
      C({ vinculo: 'terceiro', regime: 'adm', area: 'Planta', posicoes: 3, salario: 1000 }),
    ]));
    expect(r.proprio.efetivo).toBe(2); expect(r.terceiro.efetivo).toBe(46 + 3);   // 40 × 1,1333 = 45,33 → 46
    expect(r.efetivo).toBe(51);
    expect(r.anual).toBeCloseTo(r.proprio.anual + r.terceiro.anual, 6);
    const planta = r.porArea.find(a => a.area === 'Planta')!;
    expect(planta).toMatchObject({ turno: 0, adm: 5, total: 5 });
    expect(r.porArea.find(a => a.area === 'Mina')).toMatchObject({ turno: 46, adm: 0 });
  });
  it('sem cargos: tudo zero', () => {
    const r = calcularMaoDeObra(M([]));
    expect(r.efetivo).toBe(0); expect(r.anual).toBe(0); expect(r.porArea).toEqual([]);
  });
});

describe('linhasDoMontador', () => {
  it('uma linha por vínculo e área, com o grupo certo, somando os cargos', () => {
    const r = calcularMaoDeObra(M([
      C({ vinculo: 'proprio', regime: 'adm', area: 'Planta', posicoes: 1, salario: 1000 }),
      C({ vinculo: 'proprio', regime: 'adm', area: 'Planta', posicoes: 1, salario: 2000 }),
      C({ vinculo: 'proprio', regime: 'adm', area: 'Mina', posicoes: 1, salario: 1000 }),
      C({ vinculo: 'terceiro', regime: 'adm', area: 'Planta', posicoes: 1, salario: 1000 }),
      C({ vinculo: 'terceiro', regime: 'adm', area: 'Planta', posicoes: 1, salario: 0 }),     // sem custo: não gera linha
    ]));
    const ls = linhasDoMontador(r);
    expect(ls.map(l => l.descricao)).toEqual(['Mão de obra própria · Mina', 'Mão de obra própria · Planta', 'Mão de obra terceirizada · Planta']);
    expect(ls[1].valor).toBeCloseTo((1000 + 2000) * 2.4 * 12, 6);
    expect(ls[0]).toMatchObject({ montador: 'mo_proprio', grupo: 'Mão de obra própria', area: 'Mina' });
    expect(ls[2]).toMatchObject({ montador: 'mo_terceiro', grupo: 'Mão de obra terceirizada' });
    expect(ls.reduce((s, l) => s + l.valor, 0)).toBeCloseTo(r.anual, 6);
  });
});

describe('normalizarMontador', () => {
  it('só aceita o tipo mão de obra e completa o que faltar', () => {
    expect(normalizarMontador(null)).toBeNull();
    expect(normalizarMontador({ tipo: 'outro' })).toBeNull();
    const m = normalizarMontador({ tipo: 'mao_de_obra', cargos: [{ funcao: 'Op', regime: 'adm', turnos: 4, posicoes: -3, salario: 'x' }] })!;
    expect(m.params).toEqual(PARAMS_MO_PADRAO);
    expect(m.cargos[0]).toMatchObject({ regime: 'adm', turnos: 1, posicoes: 0, salario: 0, vinculo: 'proprio' });
  });
});
