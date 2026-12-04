/**
 * Confere os números dos exemplos do manual (docs/manual). Se o motor mudar e algum número mudar,
 * o texto do capítulo correspondente precisa ser revisto. Um bloco por capítulo.
 */
import { describe, expect, it } from 'vitest';
import { bdiFinal, calcular } from './calculo';
import { itemVazio } from './pq';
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
