import { describe, expect, it } from 'vitest';
import {
  decisoesDaCombinacao, excesso, melhorCombinacao, normalizarDecisoes, normalizarOrcamento, porIL, selecionarPorIL, type Candidato,
} from './carteira';

// os mesmos 7 estudos do modelo visual (R$ mi): VPL, VP do CapEx e CapEx por ano-calendário
const K = (id: string, projeto: string, vpl: number, vp: number, porAno: Record<number, number>): Candidato =>
  ({ id, projeto, vpl, il: vpl / vp, capex: Object.values(porAno).reduce((a, b) => a + b, 0), porAno });
const estudos = (): Candidato[] => [
  K('br', 'Britagem', 9.8, 11.9, { 2027: 7.3, 2028: 5.2 }),
  K('lab', 'Laboratório', 2.9, 3.8, { 2027: 4.0 }),
  K('pnb', 'Planta Nova', 17.3, 28.8, { 2027: 19.0, 2028: 12.0 }),
  K('sub', 'Subestação', 3.1, 5.9, { 2027: 3.8, 2028: 2.4 }),
  K('pna', 'Planta Nova', 22.4, 44.6, { 2027: 32.9, 2028: 15.1 }),
  K('emb', 'Embarque', 11.0, 33.5, { 2028: 18.8, 2029: 17.2 }),
  K('fil', 'Filtragem', -1.5, 16.9, { 2027: 7.9, 2028: 10.1 }),
];
const ORC = { 2027: 45, 2028: 30, 2029: 10 };

describe('ranking e seleção por IL', () => {
  it('ordena do maior IL para o menor', () => {
    expect([...estudos()].sort(porIL).map(c => c.id)).toEqual(['br', 'lab', 'pnb', 'sub', 'pna', 'emb', 'fil']);
  });
  it('financia de cima para baixo enquanto couber em cada ano: VPL 33,1 e uso 34,1 / 19,6', () => {
    const s = selecionarPorIL(estudos(), ORC);
    expect(s.financiados).toEqual(['br', 'lab', 'pnb', 'sub']);
    expect(s.vpl).toBeCloseTo(33.1, 9);
    expect(s.uso[2027]).toBeCloseTo(34.1, 9);
    expect(s.uso[2028]).toBeCloseTo(19.6, 9);
    expect(s.capex).toBeCloseTo(12.5 + 4.0 + 31.0 + 6.2, 9);
  });
  it('explica cada estudo de fora: alternativa, sem orçamento (quanto estoura) e VPL negativo', () => {
    const s = selecionarPorIL(estudos(), ORC).situacao;
    expect(s.pna).toEqual({ tipo: 'alternativa', entrou: 'pnb' });
    expect(s.fil).toEqual({ tipo: 'vpl-negativo' });
    const e = s.emb as { tipo: string; excede: Record<number, number> };
    expect(e.tipo).toBe('sem-orcamento');
    expect(e.excede[2028]).toBeCloseTo(19.6 + 18.8 - 30, 9);     // 8,4
    expect(e.excede[2029]).toBeCloseTo(17.2 - 10, 9);            // 7,2
    expect(e.excede[2027]).toBeUndefined();
  });
  it('sem orçamento nenhum, ninguém entra', () => {
    const s = selecionarPorIL(estudos(), {});
    expect(s.financiados).toEqual([]);
    expect(s.situacao.br.tipo).toBe('sem-orcamento');
  });
  it('"excluir" tira o estudo e libera a vaga para a alternativa do mesmo projeto', () => {
    const s = selecionarPorIL(estudos(), ORC, { pnb: 'excluir' });
    expect(s.situacao.pnb).toEqual({ tipo: 'excluido' });
    expect(s.situacao.pna.tipo).toBe('sem-orcamento');             // 7,3 + 4,0 + 32,9 + 3,8 > 45: não cabe depois da Subestação
    expect(s.financiados).toEqual(['br', 'lab', 'sub']);
  });
  it('"forçar entrada" entra primeiro, mesmo com IL baixo, e consome orçamento', () => {
    const s = selecionarPorIL(estudos(), ORC, { pna: 'forcar' });
    expect(s.situacao.pna).toEqual({ tipo: 'forcado' });
    expect(s.situacao.pnb).toEqual({ tipo: 'alternativa', entrou: 'pna' });
    expect(s.financiados).toContain('pna');
    expect(s.situacao.sub.tipo).toBe('sem-orcamento');             // 7,3 + 4,0 + 32,9 = 44,2; mais 3,8 estoura 2027
    expect(s.uso[2027]).toBeCloseTo(44.2, 9);
  });
  it('forçar um estudo que estoura o orçamento é permitido e fica sinalizado', () => {
    const s = selecionarPorIL(estudos(), ORC, { emb: 'forcar' });
    expect(s.situacao.emb).toEqual({ tipo: 'forcado' });
    expect(s.estouros[2029]).toBeCloseTo(7.2, 9);
  });
  it('forçar um estudo de VPL negativo também vale', () => {
    const s = selecionarPorIL(estudos(), ORC, { fil: 'forcar' });
    expect(s.situacao.fil).toEqual({ tipo: 'forcado' });
  });
  it('dois forçados do mesmo projeto: só um entra', () => {
    const s = selecionarPorIL(estudos(), ORC, { pna: 'forcar', pnb: 'forcar' });
    expect(s.financiados.filter(id => id === 'pna' || id === 'pnb').length).toBe(1);
  });
  it('estouro causado só por forçados não barra quem não usa aquele ano', () => {
    const c = [K('a', 'A', 10, 10, { 2027: 100 }), K('b', 'B', 5, 5, { 2028: 1 })];
    const s = selecionarPorIL(c, { 2027: 10, 2028: 10 }, { a: 'forcar' });
    expect(s.financiados).toEqual(['a', 'b']);
  });
  it('excesso calcula por ano', () => {
    expect(excesso({ 2027: 12, 2028: 5 }, { 2027: 10, 2028: 10 })).toEqual({ 2027: 2 });
  });
});

describe('melhor combinação (maximiza o VPL)', () => {
  it('acha VPL 35,3 (Britagem + Subestação + Planta Nova A), melhor que os 33,1 da ordem por IL', () => {
    const o = melhorCombinacao(estudos(), ORC);
    expect([...o.ids].sort()).toEqual(['br', 'pna', 'sub']);
    expect(o.vpl).toBeCloseTo(35.3, 9);
    expect(o.limitada).toBe(false);
  });
  it('respeita o orçamento de cada ano', () => {
    const o = melhorCombinacao(estudos(), ORC);
    const por = new Map(estudos().map(c => [c.id, c]));
    for (const a of [2027, 2028, 2029]) expect(o.ids.reduce((s, id) => s + (por.get(id)!.porAno[a] ?? 0), 0)).toBeLessThanOrEqual(ORC[a as 2027] + 1e-9);
  });
  it('uma alternativa por projeto', () => {
    const o = melhorCombinacao(estudos(), { 2027: 100, 2028: 100, 2029: 100 });
    expect(o.ids.filter(id => id === 'pna' || id === 'pnb').length).toBe(1);
    expect(o.ids).toContain('pna');                                // com folga, a de maior VPL
    expect(o.ids).not.toContain('fil');                            // VPL negativo
  });
  it('respeita decisões: forçar entra, excluir sai', () => {
    const f = melhorCombinacao(estudos(), ORC, { pnb: 'forcar' });
    expect(f.ids).toContain('pnb'); expect(f.ids).not.toContain('pna');
    const x = melhorCombinacao(estudos(), ORC, { pna: 'excluir' });
    expect(x.ids).not.toContain('pna');
  });
  it('nunca é pior que a seleção por IL', () => {
    for (const orc of [{ 2027: 20, 2028: 10, 2029: 0 }, { 2027: 60, 2028: 60, 2029: 60 }, { 2027: 8, 2028: 5, 2029: 0 }, {} as Record<number, number>]) {
      const o = melhorCombinacao(estudos(), orc), g = selecionarPorIL(estudos(), orc);
      expect(o.vpl).toBeGreaterThanOrEqual(g.vpl - 1e-9);
    }
  });
  it('carteira grande (30 projetos × 2 alternativas) termina rápido e respeita o orçamento', () => {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const c: Candidato[] = [];
    for (let p = 0; p < 30; p++) for (let a = 0; a < 2; a++) {
      const capex = 5 + rnd() * 40, vpl = capex * (0.1 + rnd() * 0.9), ano = 2027 + Math.floor(rnd() * 3);
      c.push(K(`p${p}a${a}`, `P${p}`, vpl, capex * 0.9, { [ano]: capex * 0.6, [ano + 1]: capex * 0.4 }));
    }
    const t0 = Date.now();
    const o = melhorCombinacao(c, { 2027: 120, 2028: 120, 2029: 120, 2030: 120 });
    expect(Date.now() - t0).toBeLessThan(5000);
    expect(o.vpl).toBeGreaterThanOrEqual(selecionarPorIL(c, { 2027: 120, 2028: 120, 2029: 120, 2030: 120 }).vpl - 1e-9);
  });
  it('decisoesDaCombinacao: quem entra = forçar, os outros = excluir', () => {
    expect(decisoesDaCombinacao(estudos(), ['br', 'pna'])).toMatchObject({ br: 'forcar', pna: 'forcar', lab: 'excluir', pnb: 'excluir', fil: 'excluir' });
  });
});

describe('normalização do que vem do banco', () => {
  it('decisões: só valores válidos de estudos que existem', () => {
    expect(normalizarDecisoes({ a: 'forcar', b: 'excluir', c: 'x', d: 1 })).toEqual({ a: 'forcar', b: 'excluir' });
    expect(normalizarDecisoes({ a: 'forcar', b: 'excluir' }, new Set(['b']))).toEqual({ b: 'excluir' });
    expect(normalizarDecisoes(null)).toEqual({});
  });
  it('orçamento: anos plausíveis e valores ≥ 0', () => {
    expect(normalizarOrcamento({ '2027': 45e6, '2028': '30', abc: 5, '1500': 1, '2029': -3, '2030': 'x' })).toEqual({ 2027: 45e6, 2028: 30 });
    expect(normalizarOrcamento(undefined)).toEqual({});
  });
});
