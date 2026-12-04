/**
 * Confere os números do Módulo 4 do curso (docs/curso/04-analisar-um-orcamento.md).
 * Mapa de exemplo: Planta de Britagem (a mesma do manual, capítulo 9, com BDI, fretes e provisão).
 */
import { describe, expect, it } from 'vitest';
import { calcular, totais } from './calculo';
import { aderencia, calcularMaturidade, CLASSES } from './maturidade';
import { itemVazio } from './pq';
import type { Bdi, Item, Parametros, Tributo } from './tipos';

const TRIB: Tributo[] = [
  { id: 'pis', nome: 'PIS', aliquota: 0.0165, fornecimento: true, servico: true, nacional: true, importado: true },
  { id: 'cofins', nome: 'COFINS', aliquota: 0.076, fornecimento: true, servico: true, nacional: true, importado: true },
  { id: 'iss', nome: 'ISS', aliquota: 0.05, fornecimento: false, servico: true, nacional: true, importado: true },
];
const BDI: Bdi = { id: 'bdi', nome: 'BDI Obras Civis', administracao: 0.03, seguros: 0.008, garantias: 0.005, riscos: 0.01, financeiras: 0.012, lucro: 0.074, extras: [] };
const FRETES: Parametros['fretes'] = [
  { id: 'fr3', tipo: 'nacional', nome: 'Rodoviário (3% do líquido)', local: 'SP', criterio: 'percentual', valor: 0.03, moeda: 'BRL' },
  { id: 'frs', tipo: 'nacional', nome: 'Santos → obra', local: 'SP', criterio: 'valor', valor: 18500, moeda: 'BRL' },
  { id: 'fmc', tipo: 'internacional', nome: 'Marítimo China → Santos', local: 'China', criterio: 'valor', valor: 45000, moeda: 'USD' },
];
const par = (usd: number): Parametros => ({ cambio: { BRL: 1, USD: usd }, tributos: TRIB, bdis: [BDI], fretes: FRETES });
const P = par(5.2);
const I = (id: string, o: Partial<Item>): Item => ({ ...itemVazio(id, 1), moeda: 'BRL', tipo: 'F', orig: 'N', ...o });
const MAPA: Item[] = [
  I('Escavação', { qtd: 4800, preco: 18.5, tipo: 'C', bdi: 'bdi' }),
  I('Aterro', { qtd: 3200, preco: 32, tipo: 'C', bdi: 'bdi' }),
  I('Concreto', { qtd: 620.5, preco: 1150, tipo: 'C', bdi: 'bdi', prov: 0.05 }),
  I('Aço', { qtd: 58000, preco: 9.8, fnac: 'fr3' }),
  I('Britador', { qtd: 1, preco: 850000, moeda: 'USD', orig: 'I', fnac: 'frs', fint: 'fmc' }),
  I('Correia', { qtd: 240, preco: 4200, fnac: 'fr3' }),
];
const ger = (i: Item, p = P) => calcular(i, p).ger || 0;
const TOTAL = MAPA.reduce((s, i) => s + ger(i), 0);

describe('curso — módulo 4: curva ABC', () => {
  const ordem = [...MAPA].sort((a, b) => ger(b) - ger(a));
  let acum = 0;
  const abc = ordem.map(i => {
    const antes = acum; acum += ger(i);
    return { nome: i.id, v: ger(i), pct: ger(i) / TOTAL, acum: acum / TOTAL, classe: antes / TOTAL < 0.8 ? 'A' : antes / TOTAL < 0.95 ? 'B' : 'C' };
  });

  it('total do Mapa: R$ 8.193.162,87', () => {
    expect(TOTAL).toBeCloseTo(8193162.87, 2);
  });
  it('ordem decrescente: Britador, Correia, Concreto, Aço, Aterro, Escavação', () => {
    expect(abc.map(x => x.nome)).toEqual(['Britador', 'Correia', 'Concreto', 'Aço', 'Aterro', 'Escavação']);
  });
  it('participações: 62,84% · 13,96% · 12,21% · 7,87% · 1,67% · 1,45%', () => {
    expect(abc.map(x => +(x.pct * 100).toFixed(2))).toEqual([62.84, 13.96, 12.21, 7.87, 1.67, 1.45]);
  });
  it('acumulado: 62,84% · 76,81% · 89,01% · 96,89% · 98,55% · 100%', () => {
    expect(abc.map(x => +(x.acum * 100).toFixed(2))).toEqual([62.84, 76.81, 89.01, 96.89, 98.55, 100]);
  });
  it('classes (A até 80%, B até 95%, C o resto): A = Britador, Correia, Concreto · B = Aço · C = Aterro, Escavação', () => {
    expect(abc.map(x => x.classe)).toEqual(['A', 'A', 'A', 'B', 'C', 'C']);
    const a = abc.filter(x => x.classe === 'A');
    expect(a.reduce((s, x) => s + x.pct, 0) * 100).toBeCloseTo(89.01, 2);        // 3 de 6 itens = 89% do valor
  });
  it('os valores por linha batem com o manual (capítulo 9)', () => {
    expect(abc.map(x => +x.v.toFixed(2))).toEqual([5148760.33, 1144066.12, 1000018.33, 645126.17, 136671.82, 118520.1]);
  });
});

describe('curso — módulo 4: de onde vem o total (composição do custo)', () => {
  const t = totais(MAPA, P);
  const rs = MAPA.map(i => calcular(i, P));
  const fretes = rs.reduce((s, r) => s + (r.fnacv || 0) + (r.fintv || 0), 0);
  const prov = rs.reduce((s, r) => s + ((r.ger || 0) - (r.parc || 0)), 0);
  const acrescimos = t.ger - t.liq;

  it('líquido 6.901.175,00 · BDI 130.733,71 · fretes 299.792,00 · tributos 813.842,24 · provisão 47.619,92', () => {
    expect(t.liq).toBeCloseTo(6901175, 2);
    expect(t.bdiv).toBeCloseTo(130733.71, 2);
    expect(fretes).toBeCloseTo(299792, 2);
    expect(t.trib).toBeCloseTo(813842.24, 2);
    expect(prov).toBeCloseTo(47619.92, 2);
  });
  it('os acréscimos somam R$ 1.291.987,87 (18,72% do líquido): total = líquido × 1,1872', () => {
    expect(acrescimos).toBeCloseTo(1291987.87, 2);
    expect((acrescimos / t.liq) * 100).toBeCloseTo(18.7213, 3);
    expect(t.ger / t.liq).toBeCloseTo(1.18721, 5);
  });
  it('participação de cada camada nos acréscimos: tributos 63,0% · fretes 23,2% · BDI 10,1% · provisão 3,7%', () => {
    expect((t.trib / acrescimos) * 100).toBeCloseTo(62.99, 2);
    expect((fretes / acrescimos) * 100).toBeCloseTo(23.2, 1);
    expect((t.bdiv / acrescimos) * 100).toBeCloseTo(10.12, 2);
    expect((prov / acrescimos) * 100).toBeCloseTo(3.69, 2);
  });
  it('fator total ÷ líquido por linha: 1,335 (C com BDI) · 1,401 (C com BDI e provisão) · 1,135 (F nacional com frete 3%) · 1,165 (F importado)', () => {
    const f = (n: string) => ger(MAPA.find(i => i.id === n)!) / calcular(MAPA.find(i => i.id === n)!, P).liq!;
    expect(f('Escavação')).toBeCloseTo(1.33469, 5);
    expect(f('Aterro')).toBeCloseTo(1.33469, 5);
    expect(f('Concreto')).toBeCloseTo(1.40142, 5);
    expect(f('Aço')).toBeCloseTo(1.13499, 5);
    expect(f('Correia')).toBeCloseTo(1.13499, 5);
    expect(f('Britador')).toBeCloseTo(1.16488, 5);
  });
  it('fator de uma linha de fornecimento nacional sem BDI nem frete = 1 ÷ 0,9075 = 1,1019; com BDI Obras Civis e ISS = 1,1445 ÷ 0,8575 = 1,3347', () => {
    expect(1 / 0.9075).toBeCloseTo(1.10193, 5);
    expect((1 + 0.14449306) / 0.8575).toBeCloseTo(1.33469, 5);
  });
});

describe('curso — módulo 4: sensibilidade e faixa de incerteza', () => {
  it('dólar +10% (5,72): total R$ 8.706.000,34 (+R$ 512.837,47; +6,26%); dólar −10% (4,68): R$ 7.680.325,41', () => {
    const t = totais(MAPA, P).ger;
    const alto = totais(MAPA, par(5.72)).ger, baixo = totais(MAPA, par(4.68)).ger;
    expect(alto).toBeCloseTo(8706000.34, 2);
    expect(baixo).toBeCloseTo(7680325.41, 2);
    expect(alto - t).toBeCloseTo(512837.47, 2);
    expect(t - baixo).toBeCloseTo(512837.47, 2);
    expect(((alto - t) / t) * 100).toBeCloseTo(6.26, 2);
  });
  it('a exposição ao dólar é o britador (líquido US$ 850.000 + frete marítimo US$ 45.000) ÷ 0,9075 × 10% × 5,20', () => {
    expect(((850000 + 45000) * 5.2 * 0.1) / 0.9075).toBeCloseTo(512837.47, 2);
  });
  it('dólar a R$ 5,50: total R$ 8.489.030,64 (+3,61%)', () => {
    const t = totais(MAPA, P).ger, v = totais(MAPA, par(5.5)).ger;
    expect(v).toBeCloseTo(8489030.64, 2);
    expect(((v - t) / t) * 100).toBeCloseTo(3.61, 2);
  });
  it('faixa típica da Classe 4 sobre R$ 8.193.162,87: de R$ 5,74 a R$ 6,96 milhões (baixo) e de R$ 9,83 a R$ 12,29 milhões (alto)', () => {
    expect(TOTAL * 0.7).toBeCloseTo(5735214.01, 2);
    expect(TOTAL * 0.85).toBeCloseTo(6964188.44, 2);
    expect(TOTAL * 1.2).toBeCloseTo(9831795.45, 2);
    expect(TOTAL * 1.5).toBeCloseTo(12289744.31, 2);
  });
});

describe('curso — módulo 4: preço × quantidade (concreto 620,5 m³ × R$ 1.150 → 700 m³ × R$ 1.200)', () => {
  const c = (qtd: number, preco: number) => ger(I('c', { qtd, preco, tipo: 'C', bdi: 'bdi', prov: 0.05 }));
  const v0 = c(620.5, 1150), v1 = c(700, 1200);
  it('total da linha: R$ 1.000.018,33 → R$ 1.177.192,87 (+R$ 177.174,53)', () => {
    expect(v0).toBeCloseTo(1000018.33, 2);
    expect(v1).toBeCloseTo(1177192.87, 2);
    expect(v1 - v0).toBeCloseTo(177174.53, 2);
  });
  it('efeito quantidade R$ 128.124,83 · efeito preço R$ 43.479,06 · efeito cruzado R$ 5.570,64', () => {
    const q = c(700, 1150) - v0, p = c(620.5, 1200) - v0, cruzado = v1 - v0 - q - p;
    expect(q).toBeCloseTo(128124.83, 2);
    expect(p).toBeCloseTo(43479.06, 2);
    expect(cruzado).toBeCloseTo(5570.64, 2);
    expect(q + p + cruzado).toBeCloseTo(v1 - v0, 6);
  });
  it('custo por m³ de concreto: R$ 1.611,63 → R$ 1.681,70 (o preço unitário é R$ 1.150 → R$ 1.200)', () => {
    expect(v0 / 620.5).toBeCloseTo(1611.63, 2);
    expect(v1 / 700).toBeCloseTo(1681.7, 2);
  });
});

describe('curso — módulo 4: comparação de revisões e maturidade', () => {
  it('Rev 0 → Rev 1: +R$ 9.876,67 (quantidade da escavação) e +R$ 39.497,52 (preço do aço) = +R$ 49.374,20; 20,0% e 80,0%', () => {
    const esc1 = ger({ ...MAPA[0], qtd: 5200 }) - ger(MAPA[0]);
    const aco1 = ger({ ...MAPA[3], preco: 10.4 }) - ger(MAPA[3]);
    expect(esc1).toBeCloseTo(9876.67, 2);
    expect(aco1).toBeCloseTo(39497.52, 2);
    expect(esc1 + aco1).toBeCloseTo(49374.2, 2);
    expect((esc1 / (esc1 + aco1)) * 100).toBeCloseTo(20.0, 1);
    expect((aco1 / (esc1 + aco1)) * 100).toBeCloseTo(80.0, 1);
    expect(((esc1 + aco1) / TOTAL) * 100).toBeCloseTo(0.6026, 3);
  });
  const mat = (origens: Record<string, string>) => {
    const it_ = MAPA.map(i => ({ ...i, origem: origens[i.id] ?? '' }));
    return calcularMaturidade(it_, new Map(it_.map(i => [i.id, calcular(i, P)])));
  };
  it('maturidade com Correia firme = 14,0% (Classe 4: dentro); com Britador também firme = 76,8% (acima)', () => {
    const a = mat({ Correia: 'firme', Britador: 'orcamentaria', Concreto: 'cpu', Aço: 'orcamentaria', Aterro: 'cpu', Escavação: 'cpu' });
    expect(a.pct! * 100).toBeCloseTo(13.96, 2);
    expect(aderencia(a.pct, 4)).toBe('dentro');
    const b = mat({ Correia: 'firme', Britador: 'firme' });
    expect(b.pct! * 100).toBeCloseTo(76.81, 2);
    expect(aderencia(b.pct, 4)).toBe('acima');
    expect(CLASSES[4].meta).toEqual([0, 0.2]);
  });
  it('as linhas "A" da curva ABC concentram o esforço: Britador, Correia e Concreto = 89,0% do valor', () => {
    const a = mat({});
    expect(a.total).toBeCloseTo(TOTAL, 2);
    const aValor = ger(MAPA[4]) + ger(MAPA[5]) + ger(MAPA[2]);
    expect((aValor / TOTAL) * 100).toBeCloseTo(89.01, 2);
  });
});

describe('curso — módulo 4: conferência dos gabaritos restantes', () => {
  it('exercício 1: 1% de erro no preço do britador = R$ 51.487,60 (0,63% do total); no preço da escavação = R$ 1.185,20 (0,014%)', () => {
    expect(ger(MAPA[4]) * 0.01).toBeCloseTo(51487.6, 2);
    expect(((ger(MAPA[4]) * 0.01) / TOTAL) * 100).toBeCloseTo(0.6284, 4);
    expect(ger(MAPA[0]) * 0.01).toBeCloseTo(1185.2, 2);
    expect(((ger(MAPA[0]) * 0.01) / TOTAL) * 100).toBeCloseTo(0.01447, 5);
  });
  it('exercício 2: tributos = R$ 813.842,24 = 9,93% do total geral e 11,79% do líquido', () => {
    const t = totais(MAPA, P);
    expect((t.trib / t.ger) * 100).toBeCloseTo(9.933, 3);
    expect((t.trib / t.liq) * 100).toBeCloseTo(11.7927, 3);
  });
  it('exercício 3: o fator 1,3347 de um item de "fornecimento" é o de serviço com BDI Obras Civis, não de fornecimento', () => {
    expect(1 / 0.9075).toBeCloseTo(1.1019, 4);                    // F nacional, sem BDI e sem frete
    expect(1.14449306 / 0.8575).toBeCloseTo(1.3347, 4);           // C nacional com BDI Obras Civis
    expect(1.14449306 / 0.9075).toBeCloseTo(1.2611, 4);           // F nacional com BDI Obras Civis (ISS desligado)
  });
  it('exercício 6: sobre o dólar a R$ 5,50, o britador sozinho explica toda a variação', () => {
    const t = totais(MAPA, P).ger, v = totais(MAPA, par(5.5)).ger;
    const bri = (a: number) => calcular(MAPA[4], par(a)).ger || 0;
    expect(v - t).toBeCloseTo(bri(5.5) - bri(5.2), 2);
    expect(v - t).toBeCloseTo(295867.77, 2);
  });
});
