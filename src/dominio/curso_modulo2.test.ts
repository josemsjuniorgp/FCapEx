/**
 * Confere os números do Módulo 2 do curso (docs/curso/02-estrutura-do-orcamento.md).
 * O exemplo é a PQ da Planta de Britagem (e2e/dados/pq-britagem.json), a mesma do manual.
 */
import { describe, expect, it } from 'vitest';
import pq from '../../e2e/dados/pq-britagem.json';
import { calcular } from './calculo';
import { itemVazio } from './pq';
import type { Item, Parametros } from './tipos';

const P: Parametros = { cambio: { BRL: 1, USD: 5.2 }, tributos: [], fretes: [], bdis: [] };
// linhas da PQ (a partir da 3ª: as duas primeiras são título e cabeçalho)
const linhas = (pq.linhas as (string | number | null)[][]).slice(2);
const ehTitulo = (l: (string | number | null)[]) => !l[3] && l[4] === null;

describe('curso — módulo 2: a PQ da Planta de Britagem', () => {
  it('10 linhas: 3 títulos (1.1, 1.2, 1.3) e 7 itens, em dois níveis de código', () => {
    expect(linhas).toHaveLength(10);
    expect(linhas.filter(ehTitulo).map(l => l[0])).toEqual(['1.1', '1.2', '1.3']);
    expect(linhas.filter(l => !ehTitulo(l))).toHaveLength(7);
    expect(linhas.filter(l => !ehTitulo(l)).every(l => String(l[0]).split('.').length === 3)).toBe(true);
  });

  it('cada item pertence ao título cujo código é o prefixo do seu (1.1.2 → 1.1)', () => {
    const itens = linhas.filter(l => !ehTitulo(l)).map(l => String(l[0]));
    const pai = (c: string) => c.split('.').slice(0, -1).join('.');
    expect(itens.map(pai)).toEqual(['1.1', '1.1', '1.1', '1.2', '1.2', '1.3', '1.3']);
  });

  it('a linha do bota-fora tem quantidade 0 e observação (não é lacuna: é decisão registrada)', () => {
    const bf = linhas.find(l => l[0] === '1.1.3')!;
    expect(bf[4]).toBe(0);
    expect(bf[5]).toBe('Sem previsão nesta revisão');
  });

  it('consistência de terraplenagem: escavado 4.800 m³ − aterro 3.200 m³ = 1.600 m³ sem destino na PQ', () => {
    const q = (c: string) => linhas.find(l => l[0] === c)![4] as number;
    expect(q('1.1.1') - q('1.1.2')).toBe(1600);
  });

  it('taxa de armadura: 58.000 kg ÷ 620,5 m³ = 93,5 kg/m³', () => {
    expect(58000 / 620.5).toBeCloseTo(93.473, 3);
    expect((58000 / 620.5).toFixed(1)).toBe('93.5');
  });
});

describe('curso — módulo 2: subtotais por grupo (valor líquido, sem BDI, fretes e tributos)', () => {
  const it_ = (id: string, un: string, qtd: number, tipo: string, orig: string, moeda: string, preco: number): Item =>
    ({ ...itemVazio(id, 0), un, qtd, tipo, orig, moeda, preco });
  const liq = (i: Item) => calcular(i, P).liq ?? 0;
  const g1 = [it_('a', 'm3', 4800, 'C', 'N', 'BRL', 18.5), it_('b', 'm3', 3200, 'C', 'N', 'BRL', 32), it_('bf', 'm3', 0, 'C', 'N', 'BRL', 0)];
  const g2 = [it_('c', 'm3', 620.5, 'C', 'N', 'BRL', 1150), it_('d', 'kg', 58000, 'F', 'N', 'BRL', 9.8)];
  const g3 = [it_('e', 'un', 1, 'F', 'I', 'USD', 850000), it_('f', 'm', 240, 'F', 'N', 'BRL', 4200)];
  const soma = (g: Item[]) => g.reduce((s, i) => s + liq(i), 0);

  it('subtotais: Terraplenagem 191.200 · Obras civis 1.281.975 · Equipamentos 5.428.000', () => {
    expect(soma(g1)).toBeCloseTo(191200, 2);
    expect(soma(g2)).toBeCloseTo(1281975, 2);
    expect(soma(g3)).toBeCloseTo(5428000, 2);
  });

  it('a soma dos subtotais é o total líquido do Mapa: R$ 6.901.175,00', () => {
    expect(soma(g1) + soma(g2) + soma(g3)).toBeCloseTo(6901175, 2);
  });

  it('participações: 2,77% · 18,58% · 78,65% (equipamentos dominam)', () => {
    const t = soma(g1) + soma(g2) + soma(g3);
    expect((soma(g1) / t) * 100).toBeCloseTo(2.77, 2);
    expect((soma(g2) / t) * 100).toBeCloseTo(18.58, 2);
    expect((soma(g3) / t) * 100).toBeCloseTo(78.65, 2);
  });

  it('o item com quantidade 0 não muda o total (vale R$ 0,00)', () => {
    expect(liq(g1[2])).toBe(0);
  });

  it('erro de unidade: aço lançado em toneladas (58) com preço por kg (9,80) vale R$ 568,40, não R$ 568.400,00', () => {
    expect(liq(it_('d2', 'kg', 58, 'F', 'N', 'BRL', 9.8))).toBeCloseTo(568.4, 2);
    expect(liq(it_('d3', 'kg', 58000, 'F', 'N', 'BRL', 9.8))).toBeCloseTo(568400, 2);
    expect(568400 / 568.4).toBeCloseTo(1000, 6);
  });

  it('o mesmo aço com preço por tonelada (R$ 9.800/t) e quantidade em kg: 1.000 vezes maior', () => {
    expect(liq(it_('d4', 't', 58000, 'F', 'N', 'BRL', 9800))).toBeCloseTo(568_400_000, 2);
  });
});

describe('curso — módulo 2: conferência dos gabaritos', () => {
  it('exercício 3: taxa lida com 58 (t) = 0,09 kg/m³', () => {
    expect(58 / 620.5).toBeCloseTo(0.0935, 4);
  });
  it('exercício 4: Obras civis 713.575 + 568.400; equipamentos passam as obras civis em ~60 pontos', () => {
    expect(620.5 * 1150).toBeCloseTo(713575, 2);
    expect(58000 * 9.8).toBeCloseTo(568400, 2);
    const t = 6901175;
    expect((1281975 / t) * 100).toBeCloseTo(18.58, 2);
    expect(((5428000 - 1281975) / t) * 100).toBeCloseTo(60.08, 2);
  });
  it('exercício 6: 58.000 × 9.800 = 568,4 milhões e o total líquido iria a ~R$ 575 milhões', () => {
    expect(58000 * 9800).toBe(568_400_000);
    expect(6901175 - 568400 + 568_400_000).toBeCloseTo(574_732_775, 0);
  });
});
