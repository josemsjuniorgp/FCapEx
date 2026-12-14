import { describe, expect, it } from 'vitest';
import { calcular, totais } from './calculo';
import { anosEntre, dataMs, escalationDaLinha, fatorEscalation, type Escalation } from './escalation';
import { itemVazio } from './pq';
import type { Item, Parametros } from './tipos';

const T5: Escalation = { id: 't5', nome: 'Civil 5%', taxa: 0.05, observacao: '' };
const T10: Escalation = { id: 't10', nome: 'Equip. 10%', taxa: 0.1, observacao: '' };
const P: Parametros = { cambio: { BRL: 1 }, tributos: [], fretes: [], bdis: [], escalations: [T5, T10] };
const item = (o: Partial<Item> = {}): Item => ({ ...itemVazio('i1', 1), qtd: 10, preco: 100, moeda: 'BRL', tipo: 'F', orig: 'N', prov: 0, ...o });

describe('datas e anos', () => {
  it('aceita só data de calendário real', () => {
    expect(dataMs('2026-02-30')).toBeNull();
    expect(dataMs('26-01-01')).toBeNull();
    expect(dataMs('')).toBeNull();
    expect(dataMs(null)).toBeNull();
    expect(dataMs('2026-12-31')).not.toBeNull();
  });
  it('anos = dias ÷ 365,25 (4 anos corridos = 4 anos exatos)', () => {
    expect(anosEntre('2026-01-01', '2030-01-01')).toBeCloseTo(4, 9);
    expect(anosEntre('2026-01-01', '2027-01-01')).toBeCloseTo(365 / 365.25, 9);
  });
  it('gasto antes da data-base vale 0 ano (sem deflação); data faltando = nulo', () => {
    expect(anosEntre('2027-01-01', '2026-01-01')).toBe(0);
    expect(anosEntre('2026-01-01', null)).toBeNull();
    expect(anosEntre(null, '2026-01-01')).toBeNull();
  });
  it('fator = (1 + taxa)^anos', () => {
    expect(fatorEscalation(0.05, 2)).toBeCloseTo(1.1025, 9);
    expect(fatorEscalation(0, 10)).toBe(1);
    expect(fatorEscalation(-0.1, 1)).toBeCloseTo(0.9, 9);
  });
});

describe('situação do escalation de uma linha', () => {
  const taxas = [T5];
  it('sem taxa escolhida = sem escalation', () => expect(escalationDaLinha({ esc: null, dbase: '2026-01-01', dgasto: '2028-01-01' }, taxas).situacao).toBe('sem'));
  it('taxa excluída (id que não existe mais)', () => expect(escalationDaLinha({ esc: 'x', dbase: '2026-01-01', dgasto: '2028-01-01' }, taxas).situacao).toBe('taxa-excluida'));
  it('usa as datas do Mapa quando a linha não tem as suas', () => {
    const e = escalationDaLinha({ esc: 't5', dbase: null, dgasto: null }, taxas, { base: '2026-01-01', gasto: '2028-01-01' });
    expect(e.situacao).toBe('ok');
    expect(e.fator).toBeCloseTo(Math.pow(1.05, 730 / 365.25), 6);
  });
  it('a data da linha vale mais que a do Mapa', () => {
    const e = escalationDaLinha({ esc: 't5', dbase: '2026-01-01', dgasto: '2030-01-01' }, taxas, { base: '2020-01-01', gasto: '2021-01-01' });
    expect(e.fator).toBeCloseTo(Math.pow(1.05, 4), 6);
  });
  it('falta de data aponta qual', () => {
    expect(escalationDaLinha({ esc: 't5', dbase: null, dgasto: '2028-01-01' }, taxas).situacao).toBe('falta-data-base');
    expect(escalationDaLinha({ esc: 't5', dbase: '2026-01-01', dgasto: null }, taxas).situacao).toBe('falta-data-gasto');
  });
  it('gasto antes da base: fator 1', () => {
    const e = escalationDaLinha({ esc: 't5', dbase: '2028-01-01', dgasto: '2026-01-01' }, taxas);
    expect(e.situacao).toBe('gasto-antes-da-base');
    expect(e.fator).toBe(1);
  });
});

describe('escalation no cálculo da linha', () => {
  it('sem taxa: total com escalation = total geral e escalation nulo', () => {
    const r = calcular(item(), P);
    expect(r.ger).toBe(1000);
    expect(r.escv).toBeNull();
    expect(r.totesc).toBe(1000);
  });
  it('5% a.a. por 4 anos sobre R$ 1.000', () => {
    const r = calcular(item({ esc: 't5', dbase: '2026-01-01', dgasto: '2030-01-01' }), P);
    expect(r.fesc).toBeCloseTo(1.21550625, 8);
    expect(r.escv).toBeCloseTo(215.50625, 5);
    expect(r.totesc).toBeCloseTo(1215.50625, 5);
    expect(r.ger).toBe(1000);   // o total geral continua sendo o custo-base
  });
  it('incide sobre o total geral (já com provisão)', () => {
    const r = calcular(item({ prov: 0.1, esc: 't10', dbase: '2026-01-01', dgasto: '2027-01-01' }), P);
    const f = Math.pow(1.1, 365 / 365.25);
    expect(r.ger).toBeCloseTo(1100, 9);
    expect(r.escv).toBeCloseTo(1100 * (f - 1), 6);
  });
  it('datas padrão do Mapa entram pelo 4º parâmetro', () => {
    const r = calcular(item({ esc: 't5' }), P, null, { base: '2026-01-01', gasto: '2030-01-01' });
    expect(r.totesc).toBeCloseTo(1215.50625, 5);
  });
  it('taxa escolhida sem datas: não muda o total nem o Check', () => {
    const r = calcular(item({ esc: 't5' }), P);
    expect(r.chk).toBe('OK');
    expect(r.escv).toBeNull();
    expect(r.totesc).toBe(1000);
  });
  it('linha de título e linha incompleta não têm escalation', () => {
    expect(calcular({ ...item(), titulo: true }, P).totesc).toBeNull();
    const r = calcular(item({ preco: null, esc: 't5', dbase: '2026-01-01', dgasto: '2030-01-01' }), P);
    expect(r.totesc).toBeNull();
  });
  it('taxa negativa reduz o valor', () => {
    const P2 = { ...P, escalations: [{ id: 'n', nome: 'Queda', taxa: -0.1, observacao: '' }] };
    const r = calcular(item({ esc: 'n', dbase: '2026-01-01', dgasto: '2027-01-01' }), P2);
    expect(r.escv!).toBeLessThan(0);
  });
});

describe('escalation nos totais', () => {
  it('soma escalation e total com escalation; linhas sem escalation entram pelo total geral', () => {
    const itens = [
      item({ id: 'a', esc: 't5', dbase: '2026-01-01', dgasto: '2030-01-01' }),
      item({ id: 'b', seq: 2 }),
      { ...item({ id: 'c', seq: 3 }), titulo: true },
    ];
    const t = totais(itens, P);
    expect(t.ger).toBe(2000);
    expect(t.escv).toBeCloseTo(215.50625, 5);
    expect(t.totesc).toBeCloseTo(2215.50625, 5);
  });
});

describe('data do gasto: linha > Cronograma > padrão do Mapa', () => {
  const datas = { base: '2026-01-01', gasto: '2030-01-01', cronograma: 'meio' as const, gastoPorArea: { '10': '2028-01-01' } };
  it('sem data na linha, a Área ligada ao Cronograma manda mais que o padrão do Mapa', () => {
    const e = escalationDaLinha({ esc: 't5', dbase: null, dgasto: null, area: '10' }, [T5], datas);
    expect(e.gasto).toBe('2028-01-01');
    expect(e.origemGasto).toBe('cronograma');
    expect(e.anos!).toBeCloseTo(2, 1);
  });
  it('a data digitada na linha manda mais que a do Cronograma', () => {
    const e = escalationDaLinha({ esc: 't5', dbase: null, dgasto: '2027-01-01', area: '10' }, [T5], datas);
    expect(e.gasto).toBe('2027-01-01');
    expect(e.origemGasto).toBe('linha');
  });
  it('Área sem data no Cronograma (ou sem Área) cai no padrão do Mapa', () => {
    expect(escalationDaLinha({ esc: 't5', dbase: null, dgasto: null, area: '99' }, [T5], datas).origemGasto).toBe('mapa');
    expect(escalationDaLinha({ esc: 't5', dbase: null, dgasto: null, area: '' }, [T5], datas).gasto).toBe('2030-01-01');
    expect(escalationDaLinha({ esc: 't5', dbase: null, dgasto: null }, [T5], datas).gasto).toBe('2030-01-01');
  });
  it('Cronograma desligado (sem gastoPorArea): tudo como antes', () => {
    const e = escalationDaLinha({ esc: 't5', dbase: null, dgasto: null, area: '10' }, [T5], { base: '2026-01-01', gasto: '2030-01-01' });
    expect(e.gasto).toBe('2030-01-01');
    expect(e.origemGasto).toBe('mapa');
  });
  it('sem data nenhuma: falta a data do gasto', () => {
    const e = escalationDaLinha({ esc: 't5', dbase: null, dgasto: null, area: '10' }, [T5], { base: '2026-01-01', gasto: null });
    expect(e.situacao).toBe('falta-data-gasto');
    expect(e.origemGasto).toBeNull();
  });
  it('o cálculo da linha usa a data do Cronograma pela Área do item', () => {
    const r = calcular(item({ esc: 't5', area: '10' }), P, null, datas);
    // 1000 de total geral; 2 anos a 5% a.a.
    expect(r.escv!).toBeCloseTo(1000 * (Math.pow(1.05, 730 / 365.25) - 1), 4);
  });
});
