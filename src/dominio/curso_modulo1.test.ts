/**
 * Confere os números do Módulo 1 do curso (docs/curso/01-estimativa-e-maturidade.md).
 * Se o motor mudar e algum destes números mudar, o texto do curso precisa ser revisto.
 */
import { describe, expect, it } from 'vitest';
import { calcular } from './calculo';
import { aderencia, calcularMaturidade, CLASSES } from './maturidade';
import { itemVazio } from './pq';
import type { Item, Parametros } from './tipos';

const P: Parametros = { cambio: { BRL: 1 }, tributos: [], fretes: [], bdis: [] };
const I = (id: string, preco: number, origem: string): Item =>
  ({ ...itemVazio(id, 0), desc: id, qtd: 1, preco, tipo: 'C', orig: 'N', moeda: 'BRL', origem });
const mat = (itens: Item[]) => calcularMaturidade(itens, new Map(itens.map(i => [i.id, calcular(i, P)])));

// Exemplo do módulo: projeto de R$ 10 milhões
const EXEMPLO = [
  I('Equipamentos principais', 2_000_000, 'contrato'),
  I('Subestação', 1_500_000, 'firme'),
  I('Tubulações e válvulas', 3_000_000, 'orcamentaria'),
  I('Civil', 1_800_000, 'cpu'),
  I('Montagem eletromecânica', 1_000_000, 'historico'),
  I('Comissionamento e partida', 700_000, 'parametrica'),
];

describe('curso — módulo 1', () => {
  it('exemplo: 35% firme em um projeto de R$ 10 milhões', () => {
    const m = mat(EXEMPLO);
    expect(m.total).toBe(10_000_000);
    expect(m.firme).toBe(3_500_000);
    expect(m.pct).toBeCloseTo(0.35, 10);
  });

  it('exemplo: o mesmo 35% frente a cada classe', () => {
    const pct = mat(EXEMPLO).pct;
    expect(aderencia(pct, 5)).toBe('acima');
    expect(aderencia(pct, 4)).toBe('acima');
    expect(aderencia(pct, 3)).toBe('abaixo');
    expect(aderencia(pct, 2)).toBe('muito_abaixo');
    expect(aderencia(pct, 1)).toBe('muito_abaixo');
  });

  it('exercício 1: faltam R$ 500 mil em preço firme para a Classe 3', () => {
    const m = mat(EXEMPLO);
    const faltam = CLASSES[3].meta[0] * m.total - m.firme;
    expect(faltam).toBe(500_000);
    // transformando R$ 500 mil da cotação orçamentária em firme: 40% e "dentro"
    const depois = mat([
      ...EXEMPLO.filter(i => i.id !== 'Tubulações e válvulas'),
      I('Tubulações (firme)', 500_000, 'firme'),
      I('Tubulações (orçamentária)', 2_500_000, 'orcamentaria'),
    ]);
    expect(depois.pct).toBeCloseTo(0.4, 10);
    expect(aderencia(depois.pct, 3)).toBe('dentro');
  });

  it('exercício 2: projeto todo em paramétrica e sem origem', () => {
    const m = mat([I('A', 5_000_000, 'parametrica'), I('B', 3_000_000, '')]);
    expect(m.total).toBe(8_000_000);
    expect(m.pct).toBe(0);
    expect(m.semOrigem).toBe(1);
    expect(aderencia(m.pct, 5)).toBe('dentro');
    expect(aderencia(m.pct, 4)).toBe('dentro');
    expect(aderencia(m.pct, 3)).toBe('muito_abaixo');
  });

  it('exercício 3: limites exatos da Classe 2 (70% a 90%)', () => {
    expect(aderencia(0.7, 2)).toBe('dentro');
    expect(aderencia(0.9, 2)).toBe('dentro');
    expect(aderencia(0.5, 2)).toBe('abaixo');          // exatamente 20 pontos abaixo ainda é "abaixo"
    expect(aderencia(0.49, 2)).toBe('muito_abaixo');
    expect(aderencia(0.91, 2)).toBe('acima');
  });

  it('exercício 4: faixa de incerteza típica da Classe 4 sobre R$ 10 milhões', () => {
    const base = 10_000_000, baixa = [-0.15, -0.30], alta = [0.20, 0.50];
    expect(baixa.map(f => base * (1 + f))).toEqual([8_500_000, 7_000_000]);
    expect(alta.map(f => base * (1 + f))).toEqual([12_000_000, 15_000_000]);
  });
});
