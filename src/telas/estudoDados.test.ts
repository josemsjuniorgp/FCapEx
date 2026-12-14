import { describe, expect, it, vi } from 'vitest';

vi.mock('../dados/api', () => ({}));   // só o cálculo é testado, sem o cliente do banco

import { anosDesdeInicio, entradaDoEstudo, type EscalacaoMapas } from './estudoDados';
import type { Estudo } from '../dados/api';
import type { ResumoCrono } from '../dominio/cronograma';
import type { Parametros } from '../dominio/tipos';

const par = { cambio: {} } as unknown as Parametros;
const estudo = (premissas: object, capex: object): Estudo => ({
  id: 'e', nome: 'E', tipo: 'receita', premissas, capex, opex: {},
} as unknown as Estudo);
const crono: ResumoCrono = { anosObra: 2, fracoes: [0.6, 0.4], anoBase: 2027, partida: '2027-07-01', totalDias: 600, fracaoTransicao: 0, calendario: {}, custoTotal: 100, tempos: [0.4, 1.3] };
const escalacao: EscalacaoMapas = {
  m1: { porAno: { 2027: 300, 2028: 700 }, porData: { '2027-12-31': 100, '2028-01-01': 200, '2028-09-01': 700 }, areas: {} },
};
const capex = { mapas: ['m1'], regime: 'nominal', desembolso: [0.5, 0.5] };

describe('anos desde o início do ano 1', () => {
  it('sem Cronograma: anos-calendário a partir de 1º de janeiro do ano-base', () => {
    expect(anosDesdeInicio('2028-01-01', 2028, null)).toBe(0);
    expect(anosDesdeInicio('2028-07-02', 2028, null)).toBeCloseTo(183 / 366, 9);   // 2028 é bissexto
    expect(anosDesdeInicio('2029-01-01', 2028, null)).toBe(1);
  });
  it('com Cronograma: anos de 365 dias contados da partida', () => {
    expect(anosDesdeInicio('2027-07-01', 2027, '2027-07-01')).toBe(0);
    expect(anosDesdeInicio('2028-07-01', 2027, '2027-07-01')).toBeCloseTo(366 / 365, 9);   // 2028 bissexto
  });
});

describe('entrada do estudo com desconto na data do gasto', () => {
  it('desligado, o escalation vai para o ano-calendário do gasto (como antes) e não há tempos', () => {
    const x = entradaDoEstudo(estudo({ anoBase: 2027, anosObra: 2, anosOperacao: 5 }, capex), [], {}, par, [], null, escalacao);
    expect(x.escalacaoPorAno!.slice(0, 2)).toEqual([300, 700]);
    expect(x.tempoCapex).toBeUndefined();
  });
  it('ligado, sem Cronograma: cada data cai no ano do projeto e dá o momento médio (anos-calendário)', () => {
    const x = entradaDoEstudo(estudo({ anoBase: 2028, anosObra: 2, anosOperacao: 5, descontoNaData: true }, capex), [], {}, par, [], null, escalacao);
    // 2027-12-31 fica antes do ano 1 (vai para o ano 1, momento negativo); 2028-01-01 e 2028-09-01 caem no ano 1
    expect(x.escalacaoPorAno![0]).toBe(1000);
    const t = x.tempoCapex!;
    expect(t.base).toBeUndefined();
    expect(t.escalacao![0]).toBeCloseTo((100 * (-1 / 365) + 700 * (244 / 366)) / 1000, 9);
  });
  it('ligado, vinculado ao Cronograma: o ano do projeto conta da partida e a base usa os tempos do Cronograma', () => {
    const x = entradaDoEstudo(estudo({ anoBase: 2020, anosObra: 9, anosOperacao: 5, descontoNaData: true }, { ...capex, vinculoCronograma: true }), [], {}, par, [], crono, escalacao);
    // partida 01/07/2027: 31/12/2027 e 01/01/2028 estão no ano 1; 01/09/2028 (428 dias) está no ano 2
    expect(x.escalacaoPorAno!.slice(0, 2)).toEqual([300, 700]);
    expect(x.tempoCapex!.base).toEqual([0.4, 1.3]);
    expect(x.tempoCapex!.escalacao![1]).toBeCloseTo(428 / 365, 9);
    expect(x.tempoCapex!.escalacao![0]).toBeCloseTo((100 * (183 / 365) + 200 * (184 / 365)) / 300, 9);
  });
  it('regime real: só os tempos do Cronograma entram', () => {
    const x = entradaDoEstudo(estudo({ anoBase: 2027, anosObra: 2, anosOperacao: 5, descontoNaData: true }, { mapas: ['m1'], desembolso: [0.5, 0.5], vinculoCronograma: true }), [], {}, par, [], crono, escalacao);
    expect(x.escalacaoPorAno).toBeUndefined();
    expect(x.tempoCapex).toEqual({ base: [0.4, 1.3] });
  });
});
