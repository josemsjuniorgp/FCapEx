import { describe, expect, it } from 'vitest';
import { calcular, totais } from './calculo';
import type { Cpu } from './cpu';
import { anosEntre, cambioDoAno, dataMs, erroDasCurvas, fatorCambial, lerCambioPorAno, textoDoCambioPorAno, escalationDaLinha, fatorDaTaxa, fatorEscalation, lerSerieMensal, rotuloTaxa, textoDaSerie, type Escalation } from './escalation';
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

describe('taxa por ano (E4)', () => {
  const t = (porAno?: Record<string, number>): Escalation => ({ id: 'x', nome: 'Civil', taxa: 0.05, observacao: '', porAno });
  it('sem valores por ano o resultado é o de sempre: (1 + taxa)^anos', () => {
    expect(fatorDaTaxa(t(), '2026-01-01', '2030-01-01')).toBeCloseTo(Math.pow(1.05, 1461 / 365.25), 12);
    expect(fatorDaTaxa(t({}), '2026-01-01', '2030-01-01')).toBeCloseTo(Math.pow(1.05, 1461 / 365.25), 12);
  });
  it('cada ano civil usa a sua taxa; anos fora da lista usam a taxa base', () => {
    // 2027 inteiro a 6%, 2028 inteiro (bissexto, 366 dias) a 4%
    const f = fatorDaTaxa(t({ '2027': 0.06, '2028': 0.04 }), '2027-01-01', '2029-01-01')!;
    expect(f).toBeCloseTo(Math.pow(1.06, 365 / 365.25) * Math.pow(1.04, 366 / 365.25), 12);
    // 2026 sem valor próprio: usa 5%
    const g = fatorDaTaxa(t({ '2027': 0.06 }), '2026-01-01', '2028-01-01')!;
    expect(g).toBeCloseTo(Math.pow(1.05, 365 / 365.25) * Math.pow(1.06, 365 / 365.25), 12);
  });
  it('período que começa no meio do ano divide nos anos civis', () => {
    const f = fatorDaTaxa(t({ '2027': 0.10 }), '2026-07-01', '2027-07-01')!;
    const dias2026 = (Date.UTC(2027, 0, 1) - Date.UTC(2026, 6, 1)) / 86400000, dias2027 = (Date.UTC(2027, 6, 1) - Date.UTC(2027, 0, 1)) / 86400000;
    expect(f).toBeCloseTo(Math.pow(1.05, dias2026 / 365.25) * Math.pow(1.10, dias2027 / 365.25), 12);
  });
  it('gasto no dia da data-base ou antes: fator 1; data inválida: null', () => {
    expect(fatorDaTaxa(t({ '2027': 0.5 }), '2027-05-01', '2027-05-01')).toBe(1);
    expect(fatorDaTaxa(t({ '2027': 0.5 }), '2028-01-01', '2027-01-01')).toBe(1);
    expect(fatorDaTaxa(t(), '2027-02-30', '2028-01-01')).toBeNull();
    expect(fatorDaTaxa(t(), null, '2028-01-01')).toBeNull();
  });
  it('taxa por ano entra no cálculo da linha', () => {
    const esc = [t({ '2027': 0.06, '2028': 0.04 })];
    const e = escalationDaLinha({ esc: 'x', dbase: '2027-01-01', dgasto: '2029-01-01' }, esc);
    expect(e.situacao).toBe('ok');
    expect(e.fator).toBeCloseTo(Math.pow(1.06, 365 / 365.25) * Math.pow(1.04, 366 / 365.25), 12);
  });
});

describe('série mensal de índice (E1)', () => {
  const t = (serie: Record<string, number>, taxa = 0.06): Escalation => ({ id: 'i', nome: 'INCC', taxa, observacao: '', serie });
  it('produto das variações dos meses depois da data-base até o mês do gasto (o dia não conta)', () => {
    const s = { '2026-02': 0.01, '2026-03': 0.02, '2026-04': 0.03 };
    expect(fatorDaTaxa(t(s), '2026-01-15', '2026-04-02')).toBeCloseTo(1.01 * 1.02 * 1.03, 12);
    expect(fatorDaTaxa(t(s), '2026-01-31', '2026-02-01')).toBeCloseTo(1.01, 12);
    // mesmo mês: nada acumula
    expect(fatorDaTaxa(t(s), '2026-02-01', '2026-02-28')).toBe(1);
  });
  it('mês sem dado usa a taxa ao ano em base mensal (projeção)', () => {
    const f = fatorDaTaxa(t({ '2026-02': 0.01 }, 0.12), '2026-01-01', '2026-04-01')!;
    expect(f).toBeCloseTo(1.01 * Math.pow(1.12, 2 / 12), 12);
  });
  it('a projeção respeita a taxa por ano', () => {
    const e: Escalation = { id: 'i', nome: 'x', taxa: 0.05, observacao: '', serie: { '2026-12': 0.01 }, porAno: { '2027': 0.12 } };
    expect(fatorDaTaxa(e, '2026-11-01', '2027-02-01')).toBeCloseTo(1.01 * Math.pow(1.12, 2 / 12), 12);
  });
  it('variação negativa reduz; série entra no cálculo da linha', () => {
    const e = escalationDaLinha({ esc: 'i', dbase: '2026-01-10', dgasto: '2026-03-10' }, [t({ '2026-02': -0.01, '2026-03': 0.02 })]);
    expect(e.fator).toBeCloseTo(0.99 * 1.02, 12);
  });
});

describe('leitura e validação das curvas', () => {
  it('lê a série colada em vários formatos', () => {
    const { serie, erros } = lerSerieMensal('2026-01  0,45\n02/2026\t0.5%\n2026-03;-0,10\n\n3-2027: 1,2');
    expect(erros).toEqual([]);
    expect(serie['2026-01']).toBeCloseTo(0.0045, 12);
    expect(serie['2026-02']).toBeCloseTo(0.005, 12);
    expect(serie['2026-03']).toBeCloseTo(-0.001, 12);
    expect(serie['2027-03']).toBeCloseTo(0.012, 12);
  });
  it('devolve as linhas que não entendeu', () => {
    const { serie, erros } = lerSerieMensal('2026-13 1\nabc\n2026-01 1,0');
    expect(Object.keys(serie)).toEqual(['2026-01']);
    expect(erros).toEqual(['2026-13 1', 'abc']);
  });
  it('texto da série volta igual ao lido', () => {
    const { serie } = lerSerieMensal('2026-02 0,5\n2026-01 0,45');
    expect(textoDaSerie(serie)).toBe('2026-01  0,45\n2026-02  0,5');
    expect(lerSerieMensal(textoDaSerie(serie)).serie).toEqual(serie);
  });
  it('valida limites', () => {
    expect(erroDasCurvas({ porAno: { '2027': 0.06 }, serie: { '2026-01': 0.01 } })).toBeNull();
    expect(erroDasCurvas({ porAno: { '27': 0.06 } })).toMatch(/Ano inválido/);
    expect(erroDasCurvas({ porAno: { '2027': 6 } })).toMatch(/2027/);
    expect(erroDasCurvas({ serie: { '2026-13': 0.01 } })).toMatch(/Mês inválido/);
    expect(erroDasCurvas({ serie: { '2026-01': 0.9 } })).toMatch(/2026-01/);
  });
});

describe('rótulo da taxa', () => {
  it('mostra a taxa simples e indica quando há curvas', () => {
    expect(rotuloTaxa({ id: 'a', nome: 'Civil', taxa: 0.05, observacao: '' })).toBe('Civil (5,00% a.a.)');
    expect(rotuloTaxa({ id: 'a', nome: 'Civil', taxa: 0.05, observacao: '', porAno: { '2027': 0.06 } })).toBe('Civil (taxa por ano)');
    expect(rotuloTaxa({ id: 'a', nome: 'INCC', taxa: 0.05, observacao: '', serie: { '2026-01': 0.01 } })).toBe('INCC (índice mensal)');
    expect(rotuloTaxa({ id: 'a', nome: 'Vazia', taxa: 0.05, observacao: '', porAno: {}, serie: {} })).toBe('Vazia (5,00% a.a.)');
  });
});

describe('escalation por insumo da CPU (E7)', () => {
  const civil: Escalation = { id: 'civil', nome: 'Civil', taxa: 0.05, observacao: '' };
  const equip: Escalation = { id: 'equip', nome: 'Equip.', taxa: 0.10, observacao: '' };
  const taxas = [civil, equip];
  const cpu = (esc1: string | null, esc2: string | null): Cpu => ({
    id: 'c1', nome: 'Laje', unidade: 'm²', observacao: '',
    insumos: [
      { id: 'i1', ordem: 0, tipo: 'material', descricao: 'Cimento', unidade: 'sc', coef: 1, preco: 300, moeda: 'BRL', perda: 0, fonte: '', esc: esc1 },
      { id: 'i2', ordem: 1, tipo: 'mao_de_obra', descricao: 'Pedreiro', unidade: 'h', coef: 1, preco: 100, moeda: 'BRL', perda: 0, fonte: '', esc: esc2 },
    ],
  });
  const ctx = (c: Cpu) => ({ cpus: [c], cambio: { BRL: 1 } });
  const linha = { esc: null as string | null, dbase: '2026-01-01', dgasto: '2028-01-01', cpu: 'c1' };

  it('o fator da linha é a média dos fatores dos insumos, ponderada pelo custo (75% / 25%)', () => {
    const e = escalationDaLinha(linha, taxas, null, ctx(cpu('equip', 'civil')));
    const f = (t: Escalation) => fatorDaTaxa(t, '2026-01-01', '2028-01-01')!;
    expect(e.situacao).toBe('ok');
    expect(e.porInsumo).toBe(true);
    expect(e.fator).toBeCloseTo(0.75 * f(equip) + 0.25 * f(civil), 12);
  });
  it('insumo sem taxa usa a taxa da linha; sem taxa na linha, fica sem escalation', () => {
    const f = (t: Escalation) => fatorDaTaxa(t, '2026-01-01', '2028-01-01')!;
    const comLinha = escalationDaLinha({ ...linha, esc: 'civil' }, taxas, null, ctx(cpu('equip', null)));
    expect(comLinha.fator).toBeCloseTo(0.75 * f(equip) + 0.25 * f(civil), 12);
    const semLinha = escalationDaLinha(linha, taxas, null, ctx(cpu('equip', null)));
    expect(semLinha.fator).toBeCloseTo(0.75 * f(equip) + 0.25 * 1, 12);
  });
  it('sem nenhuma taxa nos insumos vale a taxa da linha para a linha toda (como antes)', () => {
    const e = escalationDaLinha({ ...linha, esc: 'civil' }, taxas, null, ctx(cpu(null, null)));
    expect(e.porInsumo).toBe(false);
    expect(e.fator).toBeCloseTo(fatorDaTaxa(civil, '2026-01-01', '2028-01-01')!, 12);
    expect(escalationDaLinha(linha, taxas, null, ctx(cpu(null, null))).situacao).toBe('sem');
  });
  it('taxa do insumo excluída: o insumo cai na taxa da linha', () => {
    const e = escalationDaLinha({ ...linha, esc: 'civil' }, taxas, null, ctx(cpu('excluida', 'equip')));
    expect(e.porInsumo).toBe(true);
    const f = (t: Escalation) => fatorDaTaxa(t, '2026-01-01', '2028-01-01')!;
    expect(e.fator).toBeCloseTo(0.75 * f(civil) + 0.25 * f(equip), 12);
  });
  it('CPU incompleta ou fora do contexto: vale a taxa da linha', () => {
    const incompleta = cpu('equip', 'civil'); incompleta.insumos[0].preco = null;
    expect(escalationDaLinha({ ...linha, esc: 'civil' }, taxas, null, ctx(incompleta)).porInsumo).toBe(false);
    expect(escalationDaLinha({ ...linha, esc: 'civil' }, taxas, null, null).porInsumo).toBe(false);
    expect(escalationDaLinha({ ...linha, esc: 'civil', cpu: 'outra' }, taxas, null, ctx(cpu('equip', null))).porInsumo).toBe(false);
  });
  it('exige as datas como sempre', () => {
    expect(escalationDaLinha({ ...linha, dbase: null }, taxas, null, ctx(cpu('equip', null))).situacao).toBe('falta-data-base');
    expect(escalationDaLinha({ ...linha, dgasto: null }, taxas, null, ctx(cpu('equip', null))).situacao).toBe('falta-data-gasto');
  });
  it('entra no cálculo da linha: escalation = total geral × (fator − 1)', () => {
    const c = cpu('equip', 'civil');
    const P2: Parametros = { cambio: { BRL: 1 }, tributos: [], fretes: [], bdis: [], escalations: taxas, cpus: [c] };
    const r = calcular(item({ cpu: 'c1', esc: null, dbase: '2026-01-01', dgasto: '2028-01-01', tipo: 'F', orig: 'N', preco: 400, qtd: 1 }), P2);
    const f = 0.75 * fatorDaTaxa(equip, '2026-01-01', '2028-01-01')! + 0.25 * fatorDaTaxa(civil, '2026-01-01', '2028-01-01')!;
    expect(r.escv).toBeCloseTo(r.ger! * (f - 1), 6);
  });
});

describe('câmbio projetado por ano (E6)', () => {
  const PU: Parametros = { ...P, cambio: { BRL: 1, USD: 5, EUR: 6 }, cambioPorAno: { USD: { '2027': 5.5, '2029': 6.5 } } };
  const usd = (o: Partial<Item> = {}) => item({ moeda: 'USD', ...o });

  it('ano com previsão usa a dele; sem previsão usa o último ano anterior; antes do primeiro vale o câmbio atual', () => {
    const porAno = { '2027': 5.5, '2029': 6.5 };
    expect(cambioDoAno(5, porAno, 2026)).toBe(5);
    expect(cambioDoAno(5, porAno, 2027)).toBe(5.5);
    expect(cambioDoAno(5, porAno, 2028)).toBe(5.5);
    expect(cambioDoAno(5, porAno, 2031)).toBe(6.5);
    expect(cambioDoAno(5, undefined, 2030)).toBe(5);
    expect(cambioDoAno(null, porAno, 2030)).toBeNull();
  });
  it('fator cambial = câmbio previsto no ano do gasto ÷ câmbio atual; R$, moeda sem projeção ou sem data = nulo', () => {
    expect(fatorCambial('USD', '2029-06-15', PU)).toBeCloseTo(1.3, 12);
    expect(fatorCambial('usd', '2028-01-01', PU)).toBeCloseTo(1.1, 12);
    expect(fatorCambial('BRL', '2029-06-15', PU)).toBeNull();
    expect(fatorCambial('EUR', '2029-06-15', PU)).toBeNull();
    expect(fatorCambial('USD', null, PU)).toBeNull();
    expect(fatorCambial('USD', '2029-02-30', PU)).toBeNull();
    expect(fatorCambial('USD', '2029-06-15', { cambio: { USD: null }, cambioPorAno: PU.cambioPorAno })).toBeNull();
  });
  it('a linha em dólar ganha o efeito cambial, à parte do escalation, e o total soma os dois', () => {
    const it = usd({ esc: 't5', dbase: '2026-01-01', dgasto: '2029-01-01' });
    const r = calcular(it, PU);
    const ger = 10 * 100 * 5;
    const f = fatorDaTaxa(T5, '2026-01-01', '2029-01-01')!;
    expect(r.ger).toBeCloseTo(ger, 9);
    expect(r.escv).toBeCloseTo(ger * (f - 1), 9);
    expect(r.fcamb).toBeCloseTo(1.3, 12);
    expect(r.camv).toBeCloseTo(ger * f * 0.3, 9);               // câmbio entra sobre o valor já reajustado
    expect(r.totesc).toBeCloseTo(ger * f * 1.3, 9);
  });
  it('sem taxa de escalation o efeito cambial segue valendo; sem data do gasto não há efeito', () => {
    const r = calcular(usd({ dgasto: '2027-03-01' }), PU);
    expect(r.escv).toBeNull();
    expect(r.camv).toBeCloseTo(5000 * 0.1, 9);
    expect(r.totesc).toBeCloseTo(5500, 9);
    const sem = calcular(usd(), PU);
    expect(sem.camv).toBeNull(); expect(sem.fcamb).toBeNull(); expect(sem.totesc).toBeCloseTo(5000, 9);
  });
  it('linha em R$ e moeda sem projeção não têm efeito; os totais somam o efeito', () => {
    expect(calcular(item({ dgasto: '2029-01-01' }), PU).camv).toBeNull();
    expect(calcular(item({ moeda: 'EUR', dgasto: '2029-01-01' }), PU).camv).toBeNull();
    const t = totais([usd({ dgasto: '2029-01-01' }), item({ dgasto: '2029-01-01' })], PU);
    expect(t.camv).toBeCloseTo(1500, 9);
    expect(t.totesc).toBeCloseTo(5000 + 1000 + 1500, 9);
  });
  it('lê e escreve o câmbio por ano (vírgula ou ponto, R$ opcional); aponta as linhas inválidas', () => {
    const { porAno, erros } = lerCambioPorAno('2027  5,90\n2028;6.2\n2029: R$ 6,5\n\n');
    expect(porAno).toEqual({ '2027': 5.9, '2028': 6.2, '2029': 6.5 });
    expect(erros).toEqual([]);
    expect(lerCambioPorAno('2027 0\n27 5\n2027 5\n2027 6\nabc\n2200 5').erros).toEqual(['2027 0', '27 5', '2027 6', 'abc', '2200 5']);
    expect(textoDoCambioPorAno(porAno)).toBe('2027  5,9\n2028  6,2\n2029  6,5');
    expect(lerCambioPorAno(textoDoCambioPorAno(porAno)).porAno).toEqual(porAno);
    expect(textoDoCambioPorAno(null)).toBe('');
  });
});
