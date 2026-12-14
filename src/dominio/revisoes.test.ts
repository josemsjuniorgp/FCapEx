import { describe, expect, it } from 'vitest';
import { datasDaRevisao, moedasDaRevisao, parametrosDaRevisao, revisaoDaUrl, totalDivergente, type FotoParametros } from './revisoes';
import type { Bdi, Parametros } from './tipos';

const bdi = (id: string, nome: string): Bdi => ({ id, nome } as unknown as Bdi);
const base = { bdis: [bdi('a', 'Atual A'), bdi('b', 'Atual B')], cambio: { USD: 5 } } as unknown as Parametros;

describe('consulta de revisões emitidas', () => {
  it('lê a revisão com a foto dos BDIs da emissão, sem perder os BDIs que não estavam na foto', () => {
    const foto = [bdi('a', 'Antigo A')];
    const p = parametrosDaRevisao(base, foto);
    expect(p.bdis.map(b => b.nome)).toEqual(['Antigo A', 'Atual B']);
    expect(p.cambio).toBe(base.cambio);                 // sem a foto dos parâmetros (revisão anterior a ela): câmbio do cadastro de hoje
    expect(parametrosDaRevisao(base, null)).toBe(base);
    expect(parametrosDaRevisao(base, [])).toBe(base);
  });
  it('o câmbio por ano vem da foto da emissão: o que existe hoje não vale, e foto sem projeção não tem efeito cambial', () => {
    const foto: FotoParametros = {
      cambio: { USD: 5 }, moedas: [{ codigo: 'USD', nome: 'Dólar', simbolo: 'US$', cambio_brl: 5, cambio_por_ano: { '2028': 6 } }, { codigo: 'EUR', nome: 'Euro', simbolo: '€', cambio_brl: 6 }],
      tributos: [], fretes: [], escalations: [], datas: { base: null, gasto: null },
    };
    const hoje = { ...base, cambioPorAno: { USD: { '2028': 9 }, EUR: { '2028': 9 } } } as unknown as Parametros;
    expect(parametrosDaRevisao(hoje, null, foto).cambioPorAno).toEqual({ USD: { '2028': 6 } });
    expect(parametrosDaRevisao(hoje, null, { ...foto, moedas: [] }).cambioPorAno).toEqual({});
  });
  it('com a foto dos parâmetros, câmbio, tributos, fretes e escalation são os da emissão e o cadastro de hoje não interfere', () => {
    const foto: FotoParametros = {
      cambio: { USD: 4.8, BRL: 1 }, moedas: [{ codigo: 'USD', nome: 'Dólar', simbolo: 'US$', cambio_brl: 4.8 }],
      tributos: [{ id: 't1', nome: 'ISS', aliquota: 0.03, fornecimento: false, servico: true, nacional: true, importado: false }],
      fretes: [], escalations: [{ id: 'e1', nome: 'MO', taxa: 0.05, observacao: '' }], datas: { base: '2026-01-01', gasto: '2027-01-01' },
    };
    const hoje = { ...base, cambio: { USD: 6 }, tributos: [{ id: 't1', nome: 'ISS', aliquota: 0.05 }], escalations: [] } as unknown as Parametros;
    const p = parametrosDaRevisao(hoje, [bdi('a', 'Antigo A')], foto);
    expect(p.cambio).toEqual({ USD: 4.8, BRL: 1 });
    expect(p.tributos[0].aliquota).toBe(0.03);
    expect(p.escalations?.[0].taxa).toBe(0.05);
    expect(p.bdis.map(b => b.nome)).toEqual(['Antigo A', 'Atual B']);   // BDIs continuam vindo da foto dos BDIs (mesmo id: a foto vale)
    expect(parametrosDaRevisao(hoje, null, null)).toBe(hoje);
  });
  it('moedas e datas do Mapa também vêm da emissão quando há foto; sem foto, valem as de hoje', () => {
    const foto = { cambio: { USD: 4.8 }, moedas: [], tributos: [], fretes: [], escalations: [], datas: { base: '2026-01-01', gasto: '2027-01-01' } } as FotoParametros;
    const moedas = [{ codigo: 'BRL', cambio_brl: 1 }, { codigo: 'USD', cambio_brl: 6 }];
    expect(moedasDaRevisao(moedas, foto)).toEqual([{ codigo: 'BRL', cambio_brl: 1 }, { codigo: 'USD', cambio_brl: 4.8 }]);
    expect(moedasDaRevisao(moedas, null)).toBe(moedas);
    expect(datasDaRevisao({ base: '2026-06-01', gasto: null }, foto)).toEqual({ base: '2026-01-01', gasto: '2027-01-01' });
    expect(datasDaRevisao({ base: '2026-06-01', gasto: null }, null)).toEqual({ base: '2026-06-01', gasto: null });
  });
  it('avisa só quando o total recalculado difere do emitido (tolerância de 1 centavo)', () => {
    expect(totalDivergente(8_193_162.87, 8_193_162.87)).toBe(false);
    expect(totalDivergente(8_193_162.87, 8_193_162.8704)).toBe(false);   // o emitido é gravado com 2 casas
    expect(totalDivergente(8_193_162.87, 8_000_000)).toBe(true);
    expect(totalDivergente(null, 123)).toBe(false);                      // revisão sem total gravado: nada a comparar
  });
  it('?rev= só aceita número inteiro', () => {
    expect(revisaoDaUrl('0')).toBe(0);
    expect(revisaoDaUrl('12')).toBe(12);
    expect(revisaoDaUrl(null)).toBeNull();
    expect(revisaoDaUrl('x')).toBeNull();
    expect(revisaoDaUrl('-1')).toBeNull();
    expect(revisaoDaUrl('1.5')).toBeNull();
  });
});
