/**
 * Confere os números dos exemplos do manual (docs/manual). Se o motor mudar e algum número mudar,
 * o texto do capítulo correspondente precisa ser revisto. Um bloco por capítulo.
 */
import { describe, expect, it } from 'vitest';
import { bdiFinal, calcular, detalheCheck, gruposPorTitulo, totais } from './calculo';
import { aplicarFiltros } from './filtros';
import ExcelJS from 'exceljs';
import pqBritagem from '../../e2e/dados/pq-britagem.json';
import { COLUNAS, OBRIGATORIAS } from './colunas';
import { aderencia, calcularMaturidade, CLASSES, faixaTxt, ORIGENS, pctTxt } from './maturidade';
import { lerExcel } from './excel';
import { avaliar, contarZerados, destinosIniciais, itemVazio, linhasDaExclusaoDePq, paraItens } from './pq';
import { parametrosDaRevisao, type FotoParametros } from './revisoes';
import type { Bdi, Item, Parametros, Tributo } from './tipos';
import { calcularMaoDeObra, linhasDoMontador, PARAMS_MO_PADRAO, type MontadorMO } from './maoDeObra';
import { calcularFrota, linhasDaFrota, parcelaAnual, PARAMS_FROTA_PADRAO, type MontadorFrota } from './frota';
import { calcularEnergia, fdDoTipo, linhasDaEnergia, type MontadorEnergia } from './energia';
import { quadroCusto, valorAnoCheio } from './opexCusto';
import { opexAnualBase, PREMISSAS_PADRAO, problemaLinha, valorLinha, type LinhaEstudo } from './viabilidade';
import {
  calcularCronograma, criaCiclo, custoDoItem, desembolsoPorAno, emMeses, estrutura, fracaoTransicaoDe, resumoParaEstudo, somarDias,
  type AreasDosMapas, type DepCrono, type ItemCrono,
} from './cronograma';

describe('manual — capítulo 5 (padrões e parâmetros)', () => {
  const bdi: Bdi = { id: 'b', nome: 'BDI Obras Civis', administracao: 0.03, seguros: 0.008, garantias: 0.005, riscos: 0.01, financeiras: 0.012, lucro: 0.074, extras: [] };

  it('BDI de exemplo: AC 3 + S 0,8 + G 0,5 + R 1 + DF 1,2 + L 7,4 = 14,45%', () => {
    expect(bdiFinal(bdi)).toBeCloseTo(0.144493, 6);
    expect(100000 * (1 + bdiFinal(bdi))).toBeCloseTo(114449.31, 2);
  });

  it('BDI: uma parcela personalizada soma-se a AC + S + G + R', () => {
    const com = { ...bdi, extras: [{ nome: 'Mobilização', pct: 0.01 }] };
    // (1 + 0,03 + 0,008 + 0,005 + 0,01 + 0,01) × 1,012 × 1,074 − 1
    expect(bdiFinal(com)).toBeCloseTo(1.063 * 1.012 * 1.074 - 1, 10);
  });

  it('tributos "por dentro": PIS 1,65% + COFINS 7,6% sobre uma base de R$ 100.000', () => {
    const t = (id: string, nome: string, aliquota: number): Tributo => ({ id, nome, aliquota, fornecimento: true, servico: true, nacional: true, importado: true });
    const P: Parametros = { cambio: { BRL: 1 }, tributos: [t('pis', 'PIS', 0.0165), t('cof', 'COFINS', 0.076)], fretes: [], bdis: [] };
    const it: Item = { ...itemVazio('x', 0), desc: 'x', qtd: 1, preco: 100000, tipo: 'F', orig: 'N', moeda: 'BRL' };
    const r = calcular(it, P);
    expect(r.base).toBe(100000);
    expect(r.aliquota).toBeCloseTo(0.0925, 10);
    expect(r.parc).toBeCloseTo(110192.84, 2);          // 100.000 ÷ (1 − 0,0925)
    expect(r.tribs['pis']).toBeCloseTo(1818.18, 2);    // parcial × 1,65%
    expect(r.tribs['cof']).toBeCloseTo(8374.66, 2);    // parcial × 7,6%
    expect(r.trib).toBeCloseTo(10192.84, 2);
  });

  it('moeda sem câmbio deixa a linha com erro', () => {
    const P: Parametros = { cambio: { BRL: 1 }, tributos: [], fretes: [], bdis: [] };
    const it: Item = { ...itemVazio('x', 0), desc: 'x', qtd: 1, preco: 10, tipo: 'F', orig: 'I', moeda: 'GBP' };
    expect(calcular(it, P).chk).toBe('ERRO');
  });
});


describe('manual — capítulo 6 (biblioteca e importação da PQ)', () => {
  // a mesma planilha que o roteiro de capturas envia para a Biblioteca (e2e/dados/pq-britagem.json)
  async function ler() {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(pqBritagem.aba);
    pqBritagem.linhas.forEach(l => ws.addRow(l));
    const buf = await wb.xlsx.writeBuffer();
    return (await lerExcel(buf as ArrayBuffer))[0].planilha;
  }
  const modelo = new Set(COLUNAS.map(c => c.k));      // Mapa Padrão: todas as colunas
  const opcoes = { numeroPq: 'PQ-Britagem_Rev0', seqInicial: 1, novoId: () => 'id', bdis: [] };

  it('lê o cabeçalho na linha 2, 3 títulos e 7 itens (um deles com quantidade zero)', async () => {
    const p = await ler();
    expect(p.linhaCabecalho).toBe(2);
    expect(p.linhas.filter(l => l.titulo)).toHaveLength(3);
    expect(p.linhas.filter(l => !l.titulo)).toHaveLength(7);
  });

  it('colunas: 5 pertinentes, "Observação" sem correspondência, compatibilidade de 22%', async () => {
    const p = await ler();
    const d = destinosIniciais(p);
    const av = avaliar(p, d, modelo);
    expect(p.colunas.map(c => c.h)).toEqual(['ITEM', 'ÁREA', 'DESCRIÇÃO', 'UNID', 'QUANTIDADE', 'OBSERVAÇÃO']);
    expect(av.situacao).toEqual(['pertinente', 'pertinente', 'pertinente', 'pertinente', 'pertinente', 'sem_correspondencia']);
    expect(av.compatibilidade).toBe(22);                  // 5 de 23 colunas de entrada do modelo
    expect(av.faltandoObrigatorias).toEqual(['tipo', 'orig', 'moeda', 'preco']);   // a PQ traz descrição e quantidade, mas não a parte comercial
    expect(av.bloqueios).toEqual([]);
  });

  it('padrão: não importa o item com quantidade zero (9 linhas); marcando a opção, importa as 10', async () => {
    const p = await ler();
    const d = destinosIniciais(p), av = avaliar(p, d, modelo);
    expect(contarZerados(p, d, av)).toBe(1);
    expect(paraItens(p, d, av, { ...opcoes, incluirTitulos: true, incluirZerados: false })).toHaveLength(9);
    expect(paraItens(p, d, av, { ...opcoes, incluirTitulos: true, incluirZerados: true })).toHaveLength(10);
    // sem títulos: 6 itens (ou 7 com o zerado)
    expect(paraItens(p, d, av, { ...opcoes, incluirTitulos: false, incluirZerados: false })).toHaveLength(6);
  });

  it('o Documento de Origem vai para todas as linhas e a numeração Nº segue a ordem da PQ', async () => {
    const p = await ler();
    const d = destinosIniciais(p), av = avaliar(p, d, modelo);
    const itens = paraItens(p, d, av, { ...opcoes, incluirTitulos: true, incluirZerados: false, seqInicial: 1 });
    expect(itens.every(i => i.pqdoc === 'PQ-Britagem_Rev0')).toBe(true);
    expect(itens.map(i => i.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(itens.map(i => i.item)).toEqual(['1.1', '1.1.1', '1.1.2', '1.2', '1.2.1', '1.2.2', '1.3', '1.3.1', '1.3.2']);
    expect(itens[1]).toMatchObject({ item: '1.1.1', desc: 'Escavação mecanizada de solo', un: 'm3', qtd: 4800, area: '10' });
    expect(itens[0]).toMatchObject({ titulo: true, desc: 'TERRAPLENAGEM', qtd: null });
  });

  it('Excluir PQ: tirar a PQ importada remove os itens e os títulos que ficam vazios', async () => {
    const p = await ler();
    const d = destinosIniciais(p), av = avaliar(p, d, modelo);
    const itens = paraItens(p, d, av, { ...opcoes, incluirTitulos: true, incluirZerados: false });
    expect(linhasDaExclusaoDePq(itens, new Set(['PQ-Britagem_Rev0']))).toHaveLength(9);
  });
});

describe('manual — capítulo 7 (criar um Mapa de Preços)', () => {
  it('Mapa Padrão: 35 colunas = Nº + 23 de entrada + 11 calculadas; 6 são obrigatórias', () => {
    expect(COLUNAS).toHaveLength(35);
    expect(COLUNAS.filter(c => c.t === 'seq')).toHaveLength(1);
    expect(COLUNAS.filter(c => c.t === 'in')).toHaveLength(23);
    expect(COLUNAS.filter(c => c.t === 'calc')).toHaveLength(11);
    expect(OBRIGATORIAS).toEqual(['seq', 'desc', 'qtd', 'preco', 'ger', 'chk']);
  });

  it('colunas calculadas do Mapa (não se digita): frete (R$), BDI (R$), base, tributos, parcial, geral e Check', () => {
    expect(COLUNAS.filter(c => c.t === 'calc').map(c => c.k)).toEqual(['fnacv', 'fintv', 'bdiv', 'base', 'trib', 'parc', 'ger', 'chk', 'escv', 'camv', 'totesc']);
  });
});

// Parâmetros de uma empresa nova (câmbio e tributos que vêm prontos) e o Mapa da Planta de Britagem dos capítulos 8 e 9
const TRIB_PADRAO: Tributo[] = [
  { id: 'ii', nome: 'II', aliquota: 0, fornecimento: true, servico: false, nacional: false, importado: true },
  { id: 'ipi', nome: 'IPI', aliquota: 0, fornecimento: true, servico: false, nacional: true, importado: true },
  { id: 'pis', nome: 'PIS', aliquota: 0.0165, fornecimento: true, servico: true, nacional: true, importado: true },
  { id: 'cofins', nome: 'COFINS', aliquota: 0.076, fornecimento: true, servico: true, nacional: true, importado: true },
  { id: 'icms', nome: 'ICMS', aliquota: 0, fornecimento: true, servico: false, nacional: true, importado: true },
  { id: 'iss', nome: 'ISS', aliquota: 0.05, fornecimento: false, servico: true, nacional: true, importado: true },
  { id: 'irrf', nome: 'IRRF', aliquota: 0.15, fornecimento: false, servico: true, nacional: false, importado: true },
];
const PARAMS_NOVA: Parametros = { cambio: { BRL: 1, USD: 5.2, EUR: 6 }, tributos: TRIB_PADRAO, fretes: [], bdis: [] };
const britagem = (): Item[] => {
  const t = (id: string, item: string, desc: string): Item => ({ ...itemVazio(id, 0), titulo: true, item, desc });
  const i = (id: string, item: string, desc: string, un: string, qtd: number, tipo: string, orig: string, moeda: string, preco: number): Item =>
    ({ ...itemVazio(id, 0), item, desc, un, qtd, tipo, orig, moeda, preco });
  return [
    t('t1', '1.1', 'TERRAPLENAGEM'),
    i('a', '1.1.1', 'Escavação mecanizada de solo', 'm3', 4800, 'C', 'N', 'BRL', 18.5),
    i('b', '1.1.2', 'Aterro compactado', 'm3', 3200, 'C', 'N', 'BRL', 32),
    t('t2', '1.2', 'OBRAS CIVIS'),
    i('c', '1.2.1', 'Concreto estrutural fck 30 MPa', 'm3', 620.5, 'C', 'N', 'BRL', 1150),
    i('d', '1.2.2', 'Aço CA-50 (armadura)', 'kg', 58000, 'F', 'N', 'BRL', 9.8),
    t('t3', '1.3', 'EQUIPAMENTOS'),
    i('e', '1.3.1', 'Britador de mandíbulas', 'un', 1, 'F', 'I', 'USD', 850000),
    i('f', '1.3.2', 'Correia transportadora', 'm', 240, 'F', 'N', 'BRL', 4200),
  ];
};

describe('manual — capítulo 8 (a grade de trabalho): Mapa da Planta de Britagem sem BDI e sem frete', () => {
  it('total geral de cada linha = valor líquido ÷ (1 − tributos ligados)', () => {
    const r = (id: string) => calcular(britagem().find(x => x.id === id)!, PARAMS_NOVA);
    expect(r('a').aliquota).toBeCloseTo(0.1425, 10);      // construção nacional: PIS + COFINS + ISS
    expect(r('d').aliquota).toBeCloseTo(0.0925, 10);      // fornecimento: PIS + COFINS
    expect(r('e').aliquota).toBeCloseTo(0.0925, 10);      // fornecimento importado: PIS + COFINS (IRRF é só de serviço; II = 0)
    expect(r('a').ger).toBeCloseTo(103556.85, 2);
    expect(r('b').ger).toBeCloseTo(119416.91, 2);
    expect(r('c').ger).toBeCloseTo(832157.43, 2);
    expect(r('d').ger).toBeCloseTo(626336.09, 2);
    expect(r('e').liq).toBeCloseTo(4420000, 2);           // 1 × US$ 850.000 × 5,20
    expect(r('e').ger).toBeCloseTo(4870523.42, 2);
    expect(r('f').ger).toBeCloseTo(1110743.8, 2);
  });

  it('indicadores: Total Geral Líquido R$ 6.901.175,00 e Bruto R$ 7.662.734,50; 6 itens OK, 3 títulos', () => {
    const t = totais(britagem(), PARAMS_NOVA);
    expect(t.liq).toBeCloseTo(6901175, 2);
    expect(t.ger).toBeCloseTo(7662734.5, 2);
    expect(t.trib).toBeCloseTo(761559.5, 2);
    expect([t.ok, t.inc, t.err, t.tit]).toEqual([6, 0, 0, 3]);
  });

  it('subtotal de cada título = soma dos itens do grupo', () => {
    const itens = britagem(), grupos = gruposPorTitulo(itens);
    const sub = (id: string) => itens.filter(i => !i.titulo && grupos.get(i.id) === id).reduce((s, i) => s + (calcular(i, PARAMS_NOVA).ger ?? 0), 0);
    expect(sub('t1')).toBeCloseTo(222973.76, 2);
    expect(sub('t2')).toBeCloseTo(1458493.52, 2);
    expect(sub('t3')).toBeCloseTo(5981267.22, 2);
  });

  it('filtro "Item PQ começa com 1.2": 2 itens (1,46 mi = 19,0% do projeto) e o título 1.2 aparece', () => {
    const itens = britagem();
    const cols = [{ k: 'item', h: 'Item PQ', g: 'Identificação', t: 'in' as const }];
    const res = new Map(itens.map(i => [i.id, calcular(i, PARAMS_NOVA)]));
    const vis = aplicarFiltros(itens, { item: { tipo: 'texto', op: 'comeca', valor: '1.2' } }, cols, { res, moedas: [], fretes: [], bdis: [] })!;
    expect([...vis].sort()).toEqual(['c', 'd', 't2']);
    const t = totais(itens.filter(i => vis.has(i.id)), PARAMS_NOVA);
    expect(t.ger).toBeCloseTo(1458493.52, 2);
    expect(t.ger / 7662734.5).toBeCloseTo(0.1903, 4);
    expect(t.liq / 6901175).toBeCloseTo(0.1858, 4);
  });
});

describe('manual — capítulo 9 (do preço unitário ao total geral): Planta de Britagem com BDI, fretes e provisão', () => {
  const bdiObras: Bdi = { id: 'bdi', nome: 'BDI Obras Civis', administracao: 0.03, seguros: 0.008, garantias: 0.005, riscos: 0.01, financeiras: 0.012, lucro: 0.074, extras: [] };
  const P: Parametros = {
    ...PARAMS_NOVA, bdis: [bdiObras],
    fretes: [
      { id: 'fr3', tipo: 'nacional', nome: 'Rodoviário (3% do líquido)', local: 'SP', criterio: 'percentual', valor: 0.03, moeda: 'BRL' },
      { id: 'frs', tipo: 'nacional', nome: 'Santos → obra', local: 'SP', criterio: 'valor', valor: 18500, moeda: 'BRL' },
      { id: 'fmc', tipo: 'internacional', nome: 'Marítimo China → Santos', local: 'China', criterio: 'valor', valor: 45000, moeda: 'USD' },
    ],
  };
  const com = (): Item[] => britagem().map(i => {
    if (['a', 'b', 'c'].includes(i.id)) i = { ...i, bdi: 'bdi' };
    if (['d', 'f'].includes(i.id)) i = { ...i, fnac: 'fr3' };
    if (i.id === 'e') i = { ...i, fnac: 'frs', fint: 'fmc' };
    if (i.id === 'c') i = { ...i, prov: 0.05 };
    return i;
  });
  const linha = (id: string) => calcular(com().find(x => x.id === id)!, P);

  it('BDI de 14,4493% sobre o valor líquido (não sobre o frete)', () => {
    expect(bdiFinal(bdiObras)).toBeCloseTo(0.144493064, 9);
    expect(linha('a').bdiv).toBeCloseTo(12830.98, 2);       // 88.800 × 14,4493%
    expect(linha('a').base).toBeCloseTo(101630.98, 2);
  });

  it('frete em % do líquido, frete de valor fixo e frete internacional em dólar convertido pelo câmbio', () => {
    expect(linha('d').fnacv).toBeCloseTo(17052, 2);          // 3% × 568.400
    expect(linha('e').fnacv).toBeCloseTo(18500, 2);
    expect(linha('e').fintv).toBeCloseTo(234000, 2);         // US$ 45.000 × 5,20
    expect(linha('e').base).toBeCloseTo(4672500, 2);         // 4.420.000 + 18.500 + 234.000
  });

  it('total geral de cada linha, com a provisão de 5% do concreto', () => {
    expect(linha('a').ger).toBeCloseTo(118520.1, 2);
    expect(linha('b').ger).toBeCloseTo(136671.82, 2);
    expect(linha('c').base).toBeCloseTo(816681.64, 2);
    expect(linha('c').parc).toBeCloseTo(952398.41, 2);       // 816.681,64 ÷ (1 − 14,25%)
    expect(linha('c').ger).toBeCloseTo(1000018.33, 2);       // parcial × 1,05
    expect(linha('d').ger).toBeCloseTo(645126.17, 2);
    expect(linha('e').ger).toBeCloseTo(5148760.33, 2);
    expect(linha('f').ger).toBeCloseTo(1144066.12, 2);
  });

  it('totais do Mapa: líquido, BDI, fretes, base, tributos e geral', () => {
    const t = totais(com(), P);
    expect(t.liq).toBeCloseTo(6901175, 2);
    expect(t.bdiv).toBeCloseTo(130733.71, 2);
    expect(t.trib).toBeCloseTo(813842.24, 2);
    expect(t.ger).toBeCloseTo(8193162.87, 2);               // inclui R$ 47.619,92 de provisão (5% de 952.398,41)
    expect(t.ger).toBeCloseTo(t.liq + t.bdiv + 299792 + t.trib + 47619.92, 1);
    expect([t.ok, t.inc, t.err]).toEqual([6, 0, 0]);
  });

  it('desligar o ISS numa linha de serviço tira 5% da alíquota: 14,25% → 9,25%', () => {
    const a = { ...com().find(x => x.id === 'a')!, tribLigados: { iss: false } };
    const r = calcular(a, P);
    expect(r.aliquota).toBeCloseTo(0.0925, 10);
    expect(r.ger).toBeCloseTo(111990.07, 2);                // 101.630,98 ÷ (1 − 9,25%)
    expect(r.tribs['iss']).toBeUndefined();
  });

  it('Check: moeda sem câmbio = erro; campo faltando = incompleto; tributos ≥ 100% = erro', () => {
    const base = com().find(x => x.id === 'e')!;
    const gbp = { ...base, moeda: 'GBP' };
    expect(calcular(gbp, P).chk).toBe('ERRO');
    expect(detalheCheck(gbp, calcular(gbp, P), P)).toContain('Moeda "GBP" não tem câmbio cadastrado');
    const semPreco = { ...base, preco: null };
    expect(calcular(semPreco, P).chk).toBe('INCOMPLETO');
    expect(detalheCheck(semPreco, calcular(semPreco, P), P)).toContain('Preço unit.');
    const pesado: Parametros = { ...P, tributos: [...TRIB_PADRAO, { id: 'x', nome: 'X', aliquota: 0.95, fornecimento: true, servico: true, nacional: true, importado: true }] };
    expect(calcular(base, pesado).chk).toBe('ERRO');
  });

  it('serviço (C, S, T, M) paga ISS; fornecimento (F) não; IRRF só em serviço importado', () => {
    const base = { ...itemVazio('x', 0), qtd: 1, preco: 1000, moeda: 'BRL' };
    const aliq = (tipo: string, orig: string) => calcular({ ...base, tipo, orig }, PARAMS_NOVA).aliquota;
    expect(aliq('F', 'N')).toBeCloseTo(0.0925, 10);
    expect(aliq('M', 'N')).toBeCloseTo(0.1425, 10);
    expect(aliq('S', 'I')).toBeCloseTo(0.2925, 10);         // PIS + COFINS + ISS + IRRF 15%
    expect(aliq('T', 'N')).toBeCloseTo(0.1425, 10);
  });
});

describe('manual — capítulo 9, seção 7: escalation (reajuste até a data do gasto)', () => {
  const P: Parametros = { ...PARAMS_NOVA, escalations: [{ id: 'civ', nome: 'Obras civis', taxa: 0.05, observacao: '' }] };
  const linha: Item = { ...itemVazio('x', 1), desc: 'Fornecimento', qtd: 1, preco: 1000, moeda: 'BRL', tipo: 'F', orig: 'N', esc: 'civ', dbase: '2026-01-01', dgasto: '2030-01-01' };
  it('R$ 1.000,00 de líquido, tributos 9,25%: total geral 1.101,93; 5% a.a. por 4 anos = escalation 237,47 e total 1.339,40', () => {
    const r = calcular(linha, P);
    expect(r.ger).toBeCloseTo(1101.93, 2);
    expect(r.fesc).toBeCloseTo(1.2155, 4);               // 1,05⁴
    expect(r.escv).toBeCloseTo(237.47, 2);
    expect(r.totesc).toBeCloseTo(1339.40, 2);
  });
});

describe('manual — capítulo 10 (maturidade e classe AACE): Planta de Britagem, Classe 4', () => {
  const bdiObras: Bdi = { id: 'bdi', nome: 'BDI Obras Civis', administracao: 0.03, seguros: 0.008, garantias: 0.005, riscos: 0.01, financeiras: 0.012, lucro: 0.074, extras: [] };
  const P: Parametros = {
    ...PARAMS_NOVA, bdis: [bdiObras],
    fretes: [
      { id: 'fr3', tipo: 'nacional', nome: 'Rodoviário (3% do líquido)', local: 'SP', criterio: 'percentual', valor: 0.03, moeda: 'BRL' },
      { id: 'frs', tipo: 'nacional', nome: 'Santos → obra', local: 'SP', criterio: 'valor', valor: 18500, moeda: 'BRL' },
      { id: 'fmc', tipo: 'internacional', nome: 'Marítimo China → Santos', local: 'China', criterio: 'valor', valor: 45000, moeda: 'USD' },
    ],
  };
  const mapa = (origens: Record<string, string>): Item[] => britagem().map(i => {
    if (['a', 'b', 'c'].includes(i.id)) i = { ...i, bdi: 'bdi' };
    if (['d', 'f'].includes(i.id)) i = { ...i, fnac: 'fr3' };
    if (i.id === 'e') i = { ...i, fnac: 'frs', fint: 'fmc' };
    if (i.id === 'c') i = { ...i, prov: 0.05 };
    return { ...i, origem: origens[i.id] ?? '' };
  });
  const mat = (itens: Item[]) => calcularMaturidade(itens, new Map(itens.map(i => [i.id, calcular(i, P)])));
  const OR = { a: 'cpu', b: 'cpu', c: 'cpu', d: 'orcamentaria', e: 'orcamentaria', f: 'firme' };

  it('sem nenhuma origem informada: 0% firme e a linha aparece como "Dentro da meta" da Classe 4', () => {
    const m = mat(mapa({}));
    expect(m.total).toBeCloseTo(8193162.87, 2);
    expect(m.firme).toBe(0);
    expect(m.pct).toBe(0);
    expect(m.semOrigem).toBe(6);
    expect(m.porOrigem['']).toBeCloseTo(8193162.87, 2);
    expect(aderencia(m.pct, 4)).toBe('dentro');           // 0% está na faixa 0% a 20%: o indicador "não reclama"
  });

  it('só a correia em cotação firme: 14,0% firme, dentro da meta da Classe 4 (0% a 20%)', () => {
    const m = mat(mapa(OR));
    expect(m.firme).toBeCloseTo(1144066.12, 2);
    expect(m.porOrigem['orcamentaria']).toBeCloseTo(5793886.5, 2);   // aço + britador
    expect(m.porOrigem['cpu']).toBeCloseTo(1255210.26, 0);           // escavação + aterro + concreto
    expect(m.pct! * 100).toBeCloseTo(13.964, 2);
    expect(pctTxt(m.pct!, 1)).toBe('14,0%');
    expect(m.semOrigem).toBe(0);
    expect(m.linhas).toBe(6);
    expect(aderencia(m.pct, 4)).toBe('dentro');
  });

  it('britador também em cotação firme: 76,8% firme, acima da meta da Classe 4', () => {
    const m = mat(mapa({ ...OR, e: 'firme' }));
    expect(m.firme).toBeCloseTo(6292826.45, 2);                      // 5.148.760,33 + 1.144.066,12
    expect(pctTxt(m.pct!, 1)).toBe('76,8%');
    expect(pctTxt(m.pct!)).toBe('77%');
    expect(aderencia(m.pct, 4)).toBe('acima');
  });

  it('a mesma maturidade (76,8%) lida em outras classes', () => {
    const pct = mat(mapa({ ...OR, e: 'firme' })).pct!;
    expect(aderencia(pct, 5)).toBe('acima');                        // meta 0%
    expect(aderencia(pct, 3)).toBe('acima');                        // meta 40% a 60%
    expect(aderencia(pct, 2)).toBe('dentro');                       // meta 70% a 90%
    expect(aderencia(pct, 1)).toBe('abaixo');                       // meta 90% a 100%; "muito abaixo" só abaixo de 70%
  });

  it('"muito abaixo" = mais de 20 pontos percentuais abaixo do mínimo da meta (Classe 3: abaixo de 20%)', () => {
    expect(aderencia(0.15, 3)).toBe('muito_abaixo');
    expect(aderencia(0.2, 3)).toBe('abaixo');                       // exatamente 20 pontos abaixo ainda é "abaixo"
    expect(aderencia(0.25, 3)).toBe('abaixo');
    expect(aderencia(0.4, 3)).toBe('dentro');
    expect(aderencia(0.6, 3)).toBe('dentro');
    expect(aderencia(0.61, 3)).toBe('acima');
  });

  it('classe não informada ou Mapa sem valores: sem aderência', () => {
    expect(aderencia(0.5, null)).toBeNull();
    expect(aderencia(null, 4)).toBeNull();
    expect(mat([]).pct).toBeNull();
  });

  it('linha incompleta (sem total) e título não entram no cálculo', () => {
    const itens = mapa(OR).map(i => (i.id === 'f' ? { ...i, preco: null } : i));
    const m = mat(itens);
    expect(m.linhas).toBe(5);
    expect(m.firme).toBe(0);
  });

  it('referência: metas de cotação firme e maturidade do projeto por classe', () => {
    expect(CLASSES[5].meta).toEqual([0, 0]);
    expect(CLASSES[4].meta).toEqual([0, 0.2]);
    expect(CLASSES[3].meta).toEqual([0.4, 0.6]);
    expect(CLASSES[2].meta).toEqual([0.7, 0.9]);
    expect(CLASSES[1].meta).toEqual([0.9, 1]);
    expect(faixaTxt(CLASSES[4].maturidade)).toBe('1% a 15%');
    expect(ORIGENS.filter(o => o.firme).map(o => o.k)).toEqual(['contrato', 'firme']);
  });
});

describe('manual — capítulo 11 (revisões, comparação e saídas): Rev 0 × Rev 1 da Planta de Britagem', () => {
  const bdiObras: Bdi = { id: 'bdi', nome: 'BDI Obras Civis', administracao: 0.03, seguros: 0.008, garantias: 0.005, riscos: 0.01, financeiras: 0.012, lucro: 0.074, extras: [] };
  const P: Parametros = {
    ...PARAMS_NOVA, bdis: [bdiObras],
    fretes: [
      { id: 'fr3', tipo: 'nacional', nome: 'Rodoviário (3% do líquido)', local: 'SP', criterio: 'percentual', valor: 0.03, moeda: 'BRL' },
      { id: 'frs', tipo: 'nacional', nome: 'Santos → obra', local: 'SP', criterio: 'valor', valor: 18500, moeda: 'BRL' },
      { id: 'fmc', tipo: 'internacional', nome: 'Marítimo China → Santos', local: 'China', criterio: 'valor', valor: 45000, moeda: 'USD' },
    ],
  };
  const rev0 = (): Item[] => britagem().map(i => {
    if (['a', 'b', 'c'].includes(i.id)) i = { ...i, bdi: 'bdi' };
    if (['d', 'f'].includes(i.id)) i = { ...i, fnac: 'fr3' };
    if (i.id === 'e') i = { ...i, fnac: 'frs', fint: 'fmc' };
    if (i.id === 'c') i = { ...i, prov: 0.05 };
    return i;
  });
  // Rev 1: quantidade da escavação 4.800 → 5.200; preço do aço 9,80 → 10,40; um item novo ainda vazio
  const rev1 = (): Item[] => [...rev0().map(i => (i.id === 'a' ? { ...i, qtd: 5200 } : i.id === 'd' ? { ...i, preco: 10.4 } : i)), itemVazio('novo', 10)];
  const ger = (i: Item, p = P) => calcular(i, p).ger || 0;
  const soma = (l: Item[], p = P) => l.filter(i => !i.titulo).reduce((s, i) => s + ger(i, p), 0);

  it('Rev 0 fecha em R$ 8.193.162,87 (seis itens)', () => {
    expect(soma(rev0())).toBeCloseTo(8193162.87, 2);
    expect(rev0().filter(i => !i.titulo)).toHaveLength(6);
  });

  it('Rev 1: escavação +R$ 9.876,67 e aço +R$ 39.497,52; total R$ 8.242.537,07 (+0,6%)', () => {
    const a0 = ger(rev0().find(i => i.id === 'a')!), a1 = ger(rev1().find(i => i.id === 'a')!);
    const d0 = ger(rev0().find(i => i.id === 'd')!), d1 = ger(rev1().find(i => i.id === 'd')!);
    expect(a0).toBeCloseTo(118520.1, 2);
    expect(a1).toBeCloseTo(128396.77, 2);
    expect(a1 - a0).toBeCloseTo(9876.67, 2);
    expect(d0).toBeCloseTo(645126.17, 2);
    expect(d1).toBeCloseTo(684623.69, 2);
    expect(d1 - d0).toBeCloseTo(39497.52, 2);
    const t0 = soma(rev0()), t1 = soma(rev1());
    expect(t1).toBeCloseTo(8242537.07, 2);
    expect(t1 - t0).toBeCloseTo(49374.2, 1);
    expect(((t1 - t0) / t0) * 100).toBeCloseTo(0.6026, 3);
  });

  it('um item novo ainda vazio aparece como "novo" na comparação, mas vale R$ 0,00 (linha incompleta)', () => {
    const novo = rev1().find(i => i.id === 'novo')!;
    expect(calcular(novo, P).chk).toBe('INCOMPLETO');
    expect(ger(novo)).toBe(0);
  });

  it('câmbio e tributos são congelados na emissão: com o dólar e as alíquotas de hoje diferentes, a Rev 0 lida pela foto mantém o total emitido', () => {
    const P2: Parametros = { ...P, cambio: { ...P.cambio, USD: 5.5 }, tributos: P.tributos.map(t => ({ ...t, aliquota: t.aliquota * 2 })) };
    const britador = rev0().find(i => i.id === 'e')!;
    expect(calcular(britador, P).liq).toBeCloseTo(4420000, 2);      // 850.000 × 5,20
    expect(calcular(britador, P2).liq).toBeCloseTo(4675000, 2);     // 850.000 × 5,50
    // sem a foto (revisão emitida antes do congelamento), o total acompanha o cadastro de hoje
    expect(soma(rev0(), P2)).toBeGreaterThan(soma(rev0(), P) + 250000);
    // com a foto da emissão, o dólar e as alíquotas são os da época
    const foto: FotoParametros = { cambio: P.cambio, moedas: [], tributos: P.tributos, fretes: P.fretes, escalations: [], datas: { base: null, gasto: null } };
    const lida = parametrosDaRevisao(P2, null, foto);
    expect(lida.cambio.USD).toBe(5.2);
    expect(Math.round(soma(rev0(), lida) * 100) / 100).toBe(8193162.87);
  });

  it('a Rev 0 emitida guarda o total do momento (R$ 8.193.162,87, arredondado a 2 casas) e não muda quando a Rev 1 muda', () => {
    const congelado = Math.round(soma(rev0()) * 100) / 100;
    expect(congelado).toBe(8193162.87);
    expect(Math.round(soma(rev1()) * 100) / 100).toBe(8242537.07);
  });
});

// ------------------------------------------------------------------------------------------------------------------------------
// Capítulos 12, 13 e 14 — OpEx do projeto, montadores e cronograma (Planta de Britagem). Câmbio: US$ 1 = R$ 5,20.
// ------------------------------------------------------------------------------------------------------------------------------
const CAMBIO_OPEX = { BRL: 1, USD: 5.2 } as Record<string, number | null>;
const LO = (o: Partial<LinhaEstudo>): LinhaEstudo => ({
  id: 'x', secao: 'opex', posicao: 1, titulo: false, item: '', descricao: '', comportamento: 'fixo', unidade: 'ano', quantidade: 1, preco: 0, moeda: 'BRL',
  anoInicio: null, anoFim: null, reajuste: 0, deducao: 0, origem: '', grupo: '', area: '', montador: '', ...o,
});
/** O orçamento livre "OpEx base da planta" (capítulo 12). */
const opexLivre: LinhaEstudo[] = [
  LO({ descricao: 'Revestimentos do britador (importados)', comportamento: 'variavel', unidade: 'jogo', quantidade: 40, preco: 9000, moeda: 'USD', grupo: 'Peças de desgaste', area: 'Britagem e preparação' }),
  LO({ descricao: 'Materiais de manutenção', quantidade: 1, preco: 900000, grupo: 'Materiais de manutenção', area: 'Britagem e preparação' }),
  LO({ descricao: 'Contrato de manutenção eletromecânica', quantidade: 1, preco: 600000, grupo: 'Contratos de manutenção', area: 'Utilidades e apoio' }),
  LO({ descricao: 'Frete rodoviário até o porto', comportamento: 'variavel', unidade: 't', quantidade: 1200000, preco: 4.5, grupo: 'Frete e logística', area: 'Expedição e logística' }),
  LO({ descricao: 'Administração do site (SG&A)', quantidade: 1, preco: 1500000, grupo: 'SG&A / overhead', area: 'Administração' }),
];
/** Os três montadores (capítulo 13). */
const montMO: MontadorMO = {
  tipo: 'mao_de_obra', params: PARAMS_MO_PADRAO, cargos: [
    { id: '1', funcao: 'Operador de britagem', vinculo: 'proprio', area: 'Britagem e preparação', regime: 'turno', posicoes: 2, turnos: 4, salario: 4500 },
    { id: '2', funcao: 'Operador de carregadeira', vinculo: 'terceiro', area: 'Carga e transporte', regime: 'turno', posicoes: 1, turnos: 4, salario: 3800 },
    { id: '3', funcao: 'Supervisor de planta', vinculo: 'proprio', area: 'Administração', regime: 'adm', posicoes: 1, turnos: 1, salario: 12000 },
    { id: '4', funcao: 'Mecânico de manutenção', vinculo: 'proprio', area: 'Utilidades e apoio', regime: 'adm', posicoes: 2, turnos: 1, salario: 6500 },
  ],
};
const montFrota: MontadorFrota = {
  tipo: 'frota', params: { ...PARAMS_FROTA_PADRAO, precoDiesel: 5 }, equipamentos: [
    { id: '1', nome: 'Carregadeira 980', area: 'Carga e transporte', quantidade: 2, modo: 'compra', valor: 3102000, horasAno: 4000, dieselLh: 30, manutHora: 40 },
    { id: '2', nome: 'Empilhadeira 2,5 t', area: 'Expedição e logística', quantidade: 1, modo: 'locacao', valor: 12000, horasAno: 2000, dieselLh: 6, manutHora: 10 },
  ],
};
const montEnergia: MontadorEnergia = {
  tipo: 'energia', params: { precoMWh: 340, horasAno: 8000, produtividade: 150 }, cargas: [
    { id: '1', nome: 'Britador de mandíbulas', area: 'Britagem e preparação', quantidade: 1, kw: 250, tipo: 'motor', fd: 0.8, horasAno: null },
    { id: '2', nome: 'Correias transportadoras', area: 'Britagem e preparação', quantidade: 3, kw: 55, tipo: 'correia', fd: 0.85, horasAno: null },
    { id: '3', nome: 'Iluminação e A/C', area: 'Utilidades e apoio', quantidade: 1, kw: 40, tipo: 'ilumina', fd: 1, horasAno: 4000 },
  ],
};
const linhasMO = () => linhasDoMontador(calcularMaoDeObra(montMO)).map(l => LO({ descricao: l.descricao, grupo: l.grupo, area: l.area, preco: l.valor, montador: l.montador }));
const linhasFrota = () => linhasDaFrota(montFrota, calcularFrota(montFrota)).map(l => LO({ descricao: l.descricao, grupo: l.grupo, area: l.area, comportamento: l.comportamento, unidade: l.unidade, quantidade: l.quantidade, preco: l.preco, montador: l.montador }));
const linhasEnergia = () => linhasDaEnergia(montEnergia, calcularEnergia(montEnergia)).map(l => LO({ descricao: l.descricao, grupo: l.grupo, area: l.area, comportamento: 'variavel', unidade: l.unidade, quantidade: l.quantidade, preco: l.preco, montador: l.montador }));

describe('manual — capítulo 12 (OpEx do projeto): orçamento livre da Planta de Britagem', () => {
  it('cada linha vale quantidade × preço × câmbio; o dólar entra com o câmbio do projeto', () => {
    expect(valorAnoCheio(opexLivre[0], CAMBIO_OPEX)).toBeCloseTo(1872000, 2);    // 40 × US$ 9.000 × 5,20
    expect(valorAnoCheio(opexLivre[3], CAMBIO_OPEX)).toBeCloseTo(5400000, 2);    // 1.200.000 t × R$ 4,50
    expect(valorAnoCheio(opexLivre[1], CAMBIO_OPEX)).toBe(900000);
  });
  it('totais do orçamento (ano cheio): fixo R$ 3.000.000, variável R$ 7.272.000, total R$ 10.272.000', () => {
    const t = opexAnualBase(opexLivre, CAMBIO_OPEX);
    expect(t.fixo).toBe(3000000);
    expect(t.variavel).toBeCloseTo(7272000, 2);
    expect(t.total).toBeCloseTo(10272000, 2);
  });
  it('linha sem quantidade ou sem preço não conta, e a moeda sem câmbio zera a linha', () => {
    expect(valorAnoCheio(LO({ quantidade: null, preco: 10 }), CAMBIO_OPEX)).toBeNull();
    expect(valorAnoCheio(LO({ quantidade: 1, preco: null }), CAMBIO_OPEX)).toBeNull();
    expect(opexAnualBase([LO({ quantidade: 10, preco: 100, moeda: 'EUR' })], CAMBIO_OPEX).total).toBe(0);   // sem câmbio do euro
    expect(problemaLinha(LO({ quantidade: 10, preco: 100, moeda: 'EUR' }), CAMBIO_OPEX)).toBe('Moeda EUR sem câmbio');
    expect(problemaLinha(LO({ quantidade: null, preco: 100 }), CAMBIO_OPEX)).toBe('Falta quantidade ou preço');
  });
  it('quadro só do orçamento livre: industrial R$ 3.372.000 (peças + materiais + contrato); frete e SG&A são "até o destino"', () => {
    const q = quadroCusto(opexLivre, CAMBIO_OPEX);
    expect(q.industrial).toBeCloseTo(3372000, 2);
    expect(q.totalDestino).toBeCloseTo(6900000, 2);
    expect(q.ateODestino).toBeCloseTo(10272000, 2);
    expect(q.destino.map(g => g.grupo)).toEqual(['Frete e logística', 'SG&A / overhead']);
    expect(q.semGrupo).toBe(0);
  });
  it('grupo é comparado sem diferenciar maiúsculas; linha sem grupo aparece em "Sem grupo"', () => {
    const q = quadroCusto([LO({ preco: 100, grupo: 'Energia elétrica' }), LO({ preco: 50, grupo: 'energia elétrica ' }), LO({ preco: 30 })], CAMBIO_OPEX);
    expect(q.fixo.find(g => g.grupo === 'Energia elétrica')!.valor).toBe(150);
    expect(q.semGrupo).toBe(30);
    expect(q.fixo.at(-1)!.grupo).toBe('Sem grupo');
  });
  it('variável acompanha o volume: com a produção a 50%, só a parte variável cai (valorLinha, sem rampa)', () => {
    // a rampa é tema do capítulo 15; aqui basta a regra: a linha fixa não muda, a variável é multiplicada pela fração da rampa
    const p = { ...PREMISSAS_PADRAO, anosObra: 2, anosOperacao: 5, rampa: [0.5] };
    const fixa = LO({ preco: 900000 }), variavel = LO({ comportamento: 'variavel', quantidade: 1200000, preco: 4.5 });
    expect(valorLinha(fixa, 3, p, CAMBIO_OPEX)).toBe(900000);
    expect(valorLinha(variavel, 3, p, CAMBIO_OPEX)).toBeCloseTo(2700000, 2);     // 5.400.000 × 50%
    expect(valorLinha(variavel, 4, p, CAMBIO_OPEX)).toBeCloseTo(5400000, 2);     // plena a partir do 2º ano
    expect(valorLinha(variavel, 2, p, CAMBIO_OPEX)).toBe(0);                     // ainda é obra
  });
  it('reajuste real a.a.: o valor cresce a partir do ano inicial da linha', () => {
    const p = { ...PREMISSAS_PADRAO, anosObra: 2, anosOperacao: 5, rampa: [] as number[] };
    const l = LO({ preco: 1000000, reajuste: 0.02 });
    expect(valorLinha(l, 3, p, CAMBIO_OPEX)).toBe(1000000);                      // 1º ano de operação
    expect(valorLinha(l, 5, p, CAMBIO_OPEX)).toBeCloseTo(1000000 * 1.02 ** 2, 2);
  });
  it('ano inicial e ano final: contam desde o ano 1 do projeto', () => {
    const p = { ...PREMISSAS_PADRAO, anosObra: 2, anosOperacao: 5, rampa: [] as number[] };
    const l = LO({ preco: 100, anoInicio: 4, anoFim: 5 });
    expect([2, 3, 4, 5, 6].map(t => valorLinha(l, t, p, CAMBIO_OPEX))).toEqual([0, 0, 100, 100, 0]);
  });
});

describe('manual — capítulo 13 (os montadores)', () => {
  const mo = calcularMaoDeObra(montMO);
  it('mão de obra: efetivo de turno = ⌈posições × turnos × (1 + férias 1/12 + reserva 5%)⌉; administrativo = posições', () => {
    const [br, carr, sup, mec] = mo.cargos;
    expect([br.base, br.efetivo]).toEqual([8, 10]);       // 8 × 1,1333 = 9,07 → 10
    expect([carr.base, carr.efetivo]).toEqual([4, 5]);    // 4 × 1,1333 = 4,53 → 5
    expect([sup.base, sup.efetivo]).toEqual([1, 1]);
    expect([mec.base, mec.efetivo]).toEqual([2, 2]);
    expect(mo.efetivo).toBe(18);
    expect(mo.proprio.efetivo).toBe(13);
    expect(mo.terceiro.efetivo).toBe(5);
  });
  it('mão de obra: custo = efetivo × salário × fator de encargos (2,4 próprio · 3,2 terceiro) × 12', () => {
    expect(mo.cargos.map(c => c.mensal)).toEqual([108000, 60800, 28800, 31200]);
    expect(mo.cargos.map(c => c.anual)).toEqual([1296000, 729600, 345600, 374400]);
    expect(mo.anual).toBe(2745600);
    expect(mo.proprio.anual).toBe(2016000);
    expect(mo.terceiro.anual).toBe(729600);
  });
  it('mão de obra: gera uma linha fixa por vínculo e área', () => {
    const l = linhasDoMontador(mo);
    expect(l.length).toBe(4);
    expect(l.map(x => x.descricao)).toEqual([
      'Mão de obra própria · Administração', 'Mão de obra própria · Britagem e preparação', 'Mão de obra própria · Utilidades e apoio', 'Mão de obra terceirizada · Carga e transporte',
    ]);
    expect(l.reduce((s, x) => s + x.valor, 0)).toBe(2745600);
  });
  it('mão de obra: uma posição a mais por turno soma 4 pessoas-base e muda o efetivo com o arredondamento', () => {
    const mais: MontadorMO = { ...montMO, cargos: montMO.cargos.map((c, i) => (i === 0 ? { ...c, posicoes: 3 } : c)) };
    expect(calcularMaoDeObra(mais).cargos[0].efetivo).toBe(14);     // 12 × 1,1333 = 13,6 → 14
  });
  const fr = calcularFrota(montFrota);
  it('frota: compra financiada = parcela anual do financiamento (9% a.a., 5 anos) por unidade', () => {
    expect(parcelaAnual(3102000, 0.09, 5)).toBeCloseTo(797500.80, 2);
    expect(fr.equipamentos[0].capitalAnual).toBeCloseTo(1595001.60, 2);        // 2 unidades
    expect(fr.equipamentos[1].capitalAnual).toBe(144000);                      // locação: 12.000 × 12 × 1 unidade
  });
  it('frota: locação (fixo) = (ativo + manutenção) × (1 + margem 25%); diesel (variável) = litros × preço', () => {
    expect(fr.equipamentos[0].manutAnual).toBe(320000);                        // 2 × 4.000 h × R$ 40
    expect(fr.equipamentos[0].locacaoAnual).toBeCloseTo(2393752.00, 2);
    expect(fr.equipamentos[0].litros).toBe(240000);
    expect(fr.equipamentos[0].dieselAnual).toBe(1200000);
    expect(fr.equipamentos[1].locacaoAnual).toBe(205000);                      // (144.000 + 20.000) × 1,25
    expect(fr.equipamentos[1].dieselAnual).toBe(60000);
    expect(fr.locacao).toBeCloseTo(2598752.00, 2);
    expect(fr.diesel).toBe(1260000);
    expect(fr.total).toBeCloseTo(3858752.00, 2);
    expect(fr.unidades).toBe(3);
  });
  it('frota: sem o preço do diesel o custo do diesel não entra, e o sistema avisa', () => {
    const sem = calcularFrota({ ...montFrota, params: { ...montFrota.params, precoDiesel: 0 } });
    expect(sem.semPrecoDiesel).toBe(true);
    expect(sem.diesel).toBe(0);
    expect(linhasDaFrota({ ...montFrota, params: { ...montFrota.params, precoDiesel: 0 } }, sem).some(l => l.montador === 'frota_diesel')).toBe(false);
  });
  const en = calcularEnergia(montEnergia);
  it('energia: demanda = quantidade × kW × fator de demanda; consumo = demanda × horas ÷ 1.000', () => {
    expect(en.cargas.map(c => c.demandaKw)).toEqual([200, 140.25, 40]);
    expect(en.cargas.map(c => c.mwhAno)).toEqual([1600, 1122, 160]);           // a iluminação usa 4.000 h; as outras, as 8.000 h gerais
    expect(en.instaladaKw).toBe(455);
    expect(en.demandaKw).toBeCloseTo(380.25, 6);
    expect(en.mwhAno).toBe(2882);
  });
  it('energia: custo = MWh × R$ 340 = R$ 979.880; consumo específico = 2,40 kWh/t', () => {
    expect(en.custoAnual).toBeCloseTo(979880, 2);
    expect(en.cargas.map(c => c.custoAnual)).toEqual([544000, 381480, 54400]);
    expect(en.kwhPorT).toBeCloseTo(2882000 / (150 * 8000), 10);                // 2,4017
  });
  it('energia: o fator de demanda vem do tipo de carga (motor 0,8 · correia 0,85 · iluminação 1,0)', () => {
    expect(fdDoTipo('motor')).toBe(0.8);
    expect(fdDoTipo('correia')).toBe(0.85);
    expect(fdDoTipo('ilumina')).toBe(1);
  });
  it('energia: gera uma linha variável por área, em MWh', () => {
    const l = linhasDaEnergia(montEnergia, en);
    expect(l.map(x => [x.area, x.quantidade, x.preco])).toEqual([['Britagem e preparação', 2722, 340], ['Utilidades e apoio', 160, 340]]);
  });
  it('os quatro orçamentos juntos: industrial R$ 10.956.232 (R$ 9,13/t), até o destino R$ 17.856.232 (R$ 14,88/t), fixo 62,5%', () => {
    const q = quadroCusto([...opexLivre, ...linhasMO(), ...linhasFrota(), ...linhasEnergia()], CAMBIO_OPEX);
    expect(q.totalVariavel).toBeCloseTo(4111880, 2);        // peças 1.872.000 + diesel 1.260.000 + energia 979.880
    expect(q.totalFixo).toBeCloseTo(6844352, 2);
    expect(q.industrial).toBeCloseTo(10956232, 2);
    expect(q.totalDestino).toBeCloseTo(6900000, 2);
    expect(q.ateODestino).toBeCloseTo(17856232, 2);
    expect(q.industrial / 1200000).toBeCloseTo(9.1302, 4);
    expect(q.ateODestino / 1200000).toBeCloseTo(14.8802, 4);
    expect(q.totalFixo / q.industrial).toBeCloseTo(0.6247, 4);
    expect(q.totalVariavel / q.industrial).toBeCloseTo(0.3753, 4);
    expect(q.semGrupo).toBe(0);
  });
  it('os quatro orçamentos: ordem e valores dos grupos, e custo por área', () => {
    const q = quadroCusto([...opexLivre, ...linhasMO(), ...linhasFrota(), ...linhasEnergia()], CAMBIO_OPEX);
    expect(q.variavel.map(g => [g.grupo, Math.round(g.valor)])).toEqual([['Energia elétrica', 979880], ['Diesel (equipamentos móveis)', 1260000], ['Peças de desgaste', 1872000]]);
    expect(q.fixo.map(g => [g.grupo, Math.round(g.valor)])).toEqual([
      ['Mão de obra própria', 2016000], ['Mão de obra terceirizada', 729600], ['Locação de equipamentos', 2598752], ['Contratos de manutenção', 600000], ['Materiais de manutenção', 900000],
    ]);
    expect(q.porArea.map(a => [a.area, Math.round(a.fixo), Math.round(a.variavel), Math.round(a.total)])).toEqual([
      ['Carga e transporte', 3123352, 1200000, 4323352], ['Britagem e preparação', 2196000, 2797480, 4993480], ['Expedição e logística', 205000, 60000, 265000],
      ['Utilidades e apoio', 974400, 54400, 1028800], ['Administração', 345600, 0, 345600],
    ]);
    // a soma das áreas é o custo industrial: frete e SG&A ficam fora do quadro por área
    expect(q.porArea.reduce((s, a) => s + a.total, 0)).toBeCloseTo(q.industrial, 2);
  });
  it('só os montadores aparecem como "montador de…" no quadro; o orçamento livre aparece como "N linhas"', () => {
    const q = quadroCusto([...opexLivre, ...linhasMO(), ...linhasFrota(), ...linhasEnergia()], CAMBIO_OPEX);
    expect(q.fixo.find(g => g.grupo === 'Mão de obra própria')!.tipoMontador).toBe('mao_de_obra');
    expect(q.fixo.find(g => g.grupo === 'Locação de equipamentos')!.tipoMontador).toBe('frota');
    expect(q.variavel.find(g => g.grupo === 'Energia elétrica')!.tipoMontador).toBe('energia');
    expect(q.variavel.find(g => g.grupo === 'Peças de desgaste')!.montador).toBe(false);
  });
});

describe('manual — capítulo 14 (cronograma): Planta de Britagem, partida em 01/03/2027', () => {
  let pos = 0;
  const I = (id: string, nivel: number, tipo: ItemCrono['tipo'], nome: string, duracao = 0, extra: Partial<ItemCrono> = {}): ItemCrono => ({
    id, posicao: ++pos, nivel, tipo, nome, duracao, custoModo: 'nenhum', custoValor: null, mapaId: null, area: '', pct: 1, ...extra,
  });
  const mapa = (area: string, pct: number): Partial<ItemCrono> => ({ custoModo: 'mapa', mapaId: 'm', area, pct });
  const D = (atividade: string, predecessora: string, defasagem = 0): DepCrono => ({ id: atividade + '<' + predecessora, atividade, predecessora, defasagem });
  const itens: ItemCrono[] = [
    I('p1', 1, 'pacote', 'Engenharia'), I('a11', 2, 'atividade', 'Projeto executivo', 60),
    I('p2', 1, 'pacote', 'Suprimentos'), I('a21', 2, 'atividade', 'Fabricação e entrega dos equipamentos', 270, mapa('30', 0.7)),
    I('p3', 1, 'pacote', 'Obras civis'), I('a31', 2, 'atividade', 'Terraplenagem', 60, mapa('10', 1)), I('a32', 2, 'atividade', 'Fundações e estruturas', 150, mapa('20', 1)),
    I('p4', 1, 'pacote', 'Montagem'), I('a41', 2, 'atividade', 'Montagem eletromecânica', 150, mapa('30', 0.3)),
    I('p5', 1, 'pacote', 'Comissionamento'), I('a51', 2, 'atividade', 'Comissionamento e partida', 50), I('a52', 2, 'marco', 'Início da operação'),
  ];
  const deps: DepCrono[] = [D('a21', 'a11'), D('a31', 'a11'), D('a32', 'a31'), D('a41', 'a32'), D('a41', 'a21'), D('a51', 'a41'), D('a52', 'a51')];
  // total geral de cada Área do Mapa (Rev 0 da Planta de Britagem, capítulo 9): soma dos totais gerais das linhas da Área
  const ger = [118520.10, 136671.82, 1000018.33, 645126.17, 5148760.33, 1144066.12];
  const areas: AreasDosMapas = { m: { '10': ger[0] + ger[1], '20': ger[2] + ger[3], '30': ger[4] + ger[5] } };
  const r = calcularCronograma(itens, deps);
  const l = (id: string) => r.linhas.get(id)!;

  it('as Áreas do Mapa somam o total geral bruto do capítulo 9 (R$ 8.193.162,87)', () => {
    const t = Object.values(areas.m).reduce((s, v) => s + v, 0);
    expect(t).toBeCloseTo(8193162.87, 2);
    expect(areas.m['30']).toBeCloseTo(6292826.45, 2);
  });
  it('EAP: pacotes numerados 1 a 5, atividades 1.1, 2.1, 3.1, 3.2, 4.1, 5.1 e o marco 5.2', () => {
    const e = estrutura(itens);
    expect(itens.map(i => e.codigo.get(i.id))).toEqual(['1', '1.1', '2', '2.1', '3', '3.1', '3.2', '4', '4.1', '5', '5.1', '5.2']);
  });
  it('caminho crítico: 530 dias (17,4 meses); críticas = 1.1, 2.1, 4.1 e 5.1; obras civis com 60 dias de folga', () => {
    expect(r.ciclo).toBe(false);
    expect(r.total).toBe(530);
    expect(r.nCriticas).toBe(4);
    expect(emMeses(r.total)).toBeCloseTo(17.41, 2);
    expect([l('a11').es, l('a11').ef]).toEqual([0, 60]);
    expect([l('a21').es, l('a21').ef]).toEqual([60, 330]);
    expect([l('a31').es, l('a31').ef]).toEqual([60, 120]);
    expect([l('a32').es, l('a32').ef]).toEqual([120, 270]);
    expect([l('a41').es, l('a41').ef]).toEqual([330, 480]);       // espera a fabricação (330), não as obras civis (270)
    expect([l('a51').es, l('a51').ef]).toEqual([480, 530]);
    expect(l('a52').es).toBe(530);
    expect([l('a31').folga, l('a32').folga]).toEqual([60, 60]);
    expect(['a11', 'a21', 'a41', 'a51', 'a52'].every(id => l(id).critico)).toBe(true);
    expect(l('a31').critico).toBe(false);
  });
  it('datas: o início da operação é 12/08/2028 e as obras civis começam em 30/04/2027', () => {
    expect(somarDias('2027-03-01', 530)).toBe('2028-08-12');
    expect(somarDias('2027-03-01', 60)).toBe('2027-04-30');
  });
  it('pacote resume o período dos descendentes: Obras civis vai do dia 60 ao 270', () => {
    expect([l('p3').es, l('p3').ef, l('p3').folga]).toEqual([60, 270, 60]);
    expect(l('p3').critico).toBe(false);
    expect(l('p4').critico).toBe(true);
  });
  it('folga na prática: obras civis atrasadas em até 60 dias não mudam a partida; com 61 dias a partida atrasa 1 dia', () => {
    const atrasa = (dias: number) => calcularCronograma(itens.map(i => (i.id === 'a32' ? { ...i, duracao: i.duracao + dias } : i)), deps);
    expect(atrasa(60).total).toBe(530);                           // consome toda a folga: a partida não muda
    expect(atrasa(61).total).toBe(531);                           // 1 dia além da folga atrasa a partida em 1 dia
    expect(atrasa(60).linhas.get('a32')!.critico).toBe(true);     // folga zero = crítica
  });
  it('custo vem da Área do Mapa × parte da atividade: 70% e 30% da Área 30 fecham 100%', () => {
    expect(custoDoItem(itens[3], areas)).toBeCloseTo(0.7 * 6292826.45, 2);
    expect(custoDoItem(itens[8], areas)).toBeCloseTo(0.3 * 6292826.45, 2);
    expect(custoDoItem(itens[3], areas) + custoDoItem(itens[8], areas)).toBeCloseTo(areas.m['30'], 2);
    expect(custoDoItem(itens[1], areas)).toBe(0);                  // "só prazo"
  });
  it('desembolso por ano de obra: R$ 6.745.812,79 (82%) e R$ 1.447.350,08 (18%); 2 anos de obra', () => {
    const d = desembolsoPorAno(itens, r, areas);
    expect(d.anosObra).toBe(2);
    expect(d.total).toBeCloseTo(8193162.87, 2);
    expect(d.anos[0]).toBeCloseTo(6745812.79, 2);
    expect(d.anos[1]).toBeCloseTo(1447350.08, 2);
    expect(d.fracoes[0]).toBeCloseTo(0.8233, 4);
    expect(d.fracoes[1]).toBeCloseTo(0.1767, 4);
  });
  it('a montagem (30% da Área 30, dias 330 a 480) divide-se pelos anos: 35 dias no ano 1 e 115 no ano 2', () => {
    const d = desembolsoPorAno([itens[8]], calcularCronograma(itens, deps), areas);
    const c = 0.3 * 6292826.45;
    expect(d.anos[0]).toBeCloseTo(c * 35 / 150, 2);
    expect(d.anos[1]).toBeCloseTo(c * 115 / 150, 2);
  });
  it('ano de transição: a operação começa no dia 530; no ano 2 a planta já opera 54,8% do ano (200 dias de 365)', () => {
    expect(fracaoTransicaoDe(530)).toBeCloseTo(200 / 365, 12);
    expect(fracaoTransicaoDe(530)).toBeCloseTo(0.5479, 4);
    expect(fracaoTransicaoDe(365)).toBe(0);
    expect(fracaoTransicaoDe(730)).toBe(0);
  });
  it('resumo que o estudo herda: 2 anos de obra, ano 1 = 2027, desembolso por ano-calendário R$ 5,91 mi (2027) e R$ 2,28 mi (2028)', () => {
    const s = resumoParaEstudo(itens, deps, areas, '2027-03-01')!;
    expect(s.anosObra).toBe(2);
    expect(s.anoBase).toBe(2027);
    expect(s.totalDias).toBe(530);
    expect(s.custoTotal).toBeCloseTo(8193162.87, 2);
    expect(s.calendario[2027]).toBeCloseTo(5913761.29, 2);
    expect(s.calendario[2028]).toBeCloseTo(2279401.58, 2);
  });
  it('dependência em círculo é recusada: o sistema não deixa ligar a primeira atividade ao que vem depois dela', () => {
    expect(criaCiclo(deps, 'a11', 'a52')).toBe(true);
    expect(criaCiclo(deps, 'a52', 'a11')).toBe(false);
    expect(calcularCronograma(itens, [...deps, D('a11', 'a52')]).ciclo).toBe(true);
  });
  it('defasagem de +15 dias entre a terraplenagem e as fundações atrasa as fundações em 15 dias (folga cai a 45)', () => {
    const x = calcularCronograma(itens, deps.map(d => (d.atividade === 'a32' ? { ...d, defasagem: 15 } : d)));
    expect(x.linhas.get('a32')!.es).toBe(135);
    expect(x.linhas.get('a32')!.folga).toBe(45);
    expect(x.total).toBe(530);
  });
});
