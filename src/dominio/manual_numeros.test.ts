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
import type { Bdi, Item, Parametros, Tributo } from './tipos';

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

  it('colunas: 5 pertinentes, "Observação" sem correspondência, compatibilidade de 26%', async () => {
    const p = await ler();
    const d = destinosIniciais(p);
    const av = avaliar(p, d, modelo);
    expect(p.colunas.map(c => c.h)).toEqual(['ITEM', 'ÁREA', 'DESCRIÇÃO', 'UNID', 'QUANTIDADE', 'OBSERVAÇÃO']);
    expect(av.situacao).toEqual(['pertinente', 'pertinente', 'pertinente', 'pertinente', 'pertinente', 'sem_correspondencia']);
    expect(av.compatibilidade).toBe(26);                  // 5 de 19 colunas de entrada do modelo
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
  it('Mapa Padrão: 28 colunas = Nº + 19 de entrada + 8 calculadas; 6 são obrigatórias', () => {
    expect(COLUNAS).toHaveLength(28);
    expect(COLUNAS.filter(c => c.t === 'seq')).toHaveLength(1);
    expect(COLUNAS.filter(c => c.t === 'in')).toHaveLength(19);
    expect(COLUNAS.filter(c => c.t === 'calc')).toHaveLength(8);
    expect(OBRIGATORIAS).toEqual(['seq', 'desc', 'qtd', 'preco', 'ger', 'chk']);
  });

  it('colunas calculadas do Mapa (não se digita): frete (R$), BDI (R$), base, tributos, parcial, geral e Check', () => {
    expect(COLUNAS.filter(c => c.t === 'calc').map(c => c.k)).toEqual(['fnacv', 'fintv', 'bdiv', 'base', 'trib', 'parc', 'ger', 'chk']);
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

  it('o câmbio NÃO é congelado na emissão: o mesmo orçamento recalculado com outro dólar muda', () => {
    const P2: Parametros = { ...P, cambio: { ...P.cambio, USD: 5.5 } };
    const britador = rev0().find(i => i.id === 'e')!;
    expect(calcular(britador, P).liq).toBeCloseTo(4420000, 2);      // 850.000 × 5,20
    expect(calcular(britador, P2).liq).toBeCloseTo(4675000, 2);     // 850.000 × 5,50
    expect(soma(rev0(), P2)).toBeGreaterThan(soma(rev0(), P) + 250000);
  });

  it('a Rev 0 emitida guarda o total do momento (R$ 8.193.162,87, arredondado a 2 casas) e não muda quando a Rev 1 muda', () => {
    const congelado = Math.round(soma(rev0()) * 100) / 100;
    expect(congelado).toBe(8193162.87);
    expect(Math.round(soma(rev1()) * 100) / 100).toBe(8242537.07);
  });
});
