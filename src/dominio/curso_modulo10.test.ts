/**
 * Confere os números do módulo 10 do curso (decisão em portfólio): restrição de orçamento por ano, ranking por IL,
 * alternativas excludentes, IL × melhor combinação, sobra que não passa de um ano para o outro e taxa única.
 * Parte 1: exemplo didático (projetos Alfa-I, Beta, Gama, Delta; R$ mi; CapEx num só ano, sem desconto, IL = VPL ÷ CapEx).
 * Parte 2: a carteira da Planta de Britagem do capítulo 20 do manual (números do motor).
 * Se o motor mudar e algum número mudar, o texto do módulo precisa ser revisto.
 */
import { describe, expect, it } from 'vitest';
import { CAMBIO, entrada, LO } from './fixturePlanta';
import { calcularEstudo, capexIniPorAno, CAPEX_PADRAO, indiceLucratividade, PREMISSAS_PADRAO, type EntradaEstudo } from './viabilidade';
import { capexPorAnoCalendario } from './cronograma';
import { decisoesDaCombinacao, melhorCombinacao, selecionarPorIL, type Candidato } from './carteira';

const mi = (x: number) => x / 1e6;

/** Projeto didático: valores em R$ mi, desembolso todo no ano indicado. */
const p = (id: string, projeto: string, capex: number, vpl: number, ano = 2027): Candidato =>
  ({ id, projeto, vpl: vpl * 1e6, il: vpl / capex, capex: capex * 1e6, porAno: { [ano]: capex * 1e6 } });

const alfa = p('alfa', 'Alfa-I', 6, 4.2);
const beta = p('beta', 'Beta', 5, 3.3);
const gama = p('gama', 'Gama', 5, 3.3);
const delta = p('delta', 'Delta', 4, -0.4);
const betaAlt = p('betaAlt', 'Beta', 8, 4.4);               // outra alternativa do projeto Beta
const todos = [alfa, beta, gama, delta, betaAlt];

describe('curso módulo 10 — exemplo didático', () => {
  it('ILs: Alfa-I 0,70; Beta e Gama 0,66; Beta (alternativa maior) 0,55; Delta negativo', () => {
    expect(alfa.il).toBeCloseTo(0.70, 2); expect(beta.il).toBeCloseTo(0.66, 2); expect(gama.il).toBeCloseTo(0.66, 2);
    expect(betaAlt.il).toBeCloseTo(0.55, 2); expect(delta.il!).toBeLessThan(0);
  });

  it('orçamento de R$ 10 mi: o ranking por IL leva só o Alfa-I (VPL 4,2; usa 6 de 10); a melhor combinação é Beta + Gama (VPL 6,6; usa 10 de 10)', () => {
    const orc = { 2027: 10e6 };
    const s = selecionarPorIL(todos, orc);
    expect(s.financiados).toEqual(['alfa']);
    expect(mi(s.vpl)).toBeCloseTo(4.2, 6); expect(mi(s.uso[2027])).toBeCloseTo(6, 6);
    expect(s.situacao.beta.tipo).toBe('sem-orcamento'); expect(s.situacao.gama.tipo).toBe('sem-orcamento');
    expect(s.situacao.delta).toEqual({ tipo: 'vpl-negativo' });
    const o = melhorCombinacao(todos, orc);
    expect([...o.ids].sort()).toEqual(['beta', 'gama']); expect(mi(o.vpl)).toBeCloseTo(6.6, 6);
    expect(mi(o.vpl - s.vpl)).toBeCloseTo(2.4, 6);
  });

  it('ordenar por VPL (e não por IL) com R$ 10 mi: entra a alternativa maior do Beta (VPL 4,4; usa 8) — pior que a combinação (6,6)', () => {
    const orc = 10e6;
    const ordem = [...todos].filter(c => c.vpl > 0).sort((a, b) => b.vpl - a.vpl);   // Beta maior 4,4 › Alfa-I 4,2 › Beta 3,3 › Gama 3,3
    expect(ordem.map(c => c.id).slice(0, 2)).toEqual(['betaAlt', 'alfa']);
    let uso = 0, vpl = 0; const projetos = new Set<string>();
    for (const c of ordem) if (!projetos.has(c.projeto) && uso + c.capex <= orc) { uso += c.capex; vpl += c.vpl; projetos.add(c.projeto); }
    expect(mi(uso)).toBeCloseTo(8, 6); expect(mi(vpl)).toBeCloseTo(4.4, 6);
  });

  it('orçamento de R$ 12 mi: Alfa-I + Beta (VPL 7,5; usa 11) e a melhor combinação empata (7,5)', () => {
    const orc = { 2027: 12e6 };
    const s = selecionarPorIL(todos, orc), o = melhorCombinacao(todos, orc);
    expect(s.financiados.length).toBe(2); expect(s.financiados[0]).toBe('alfa');
    expect(mi(s.vpl)).toBeCloseTo(7.5, 6); expect(mi(s.uso[2027])).toBeCloseTo(11, 6);
    expect(mi(o.vpl)).toBeCloseTo(7.5, 6);
  });

  it('orçamento de R$ 20 mi: entram Alfa-I, Beta e Gama (VPL 10,8; usa 16); a alternativa maior do Beta fica de fora por ser do mesmo projeto', () => {
    const s = selecionarPorIL(todos, { 2027: 20e6 });
    expect([...s.financiados].sort()).toEqual(['alfa', 'beta', 'gama']);
    expect(mi(s.vpl)).toBeCloseTo(10.8, 6); expect(mi(s.uso[2027])).toBeCloseTo(16, 6);
    expect(s.situacao.betaAlt).toEqual({ tipo: 'alternativa', entrou: 'beta' });
    expect(s.situacao.delta).toEqual({ tipo: 'vpl-negativo' });
  });

  it('a sobra de um ano não passa para o outro: R$ 8 mi em 2027 e R$ 3 mi em 2028 não financiam um projeto de R$ 5 mi em 2028', () => {
    const b27 = p('b27', 'Beta', 5, 3.3, 2027), g28 = p('g28', 'Gama', 5, 3.3, 2028);
    const s = selecionarPorIL([b27, g28], { 2027: 8e6, 2028: 3e6 });
    expect(s.financiados).toEqual(['b27']);
    const sit = s.situacao.g28; if (sit.tipo !== 'sem-orcamento') throw new Error('esperava sem-orcamento');
    expect(mi(sit.excede[2028])).toBeCloseTo(2, 6);
    expect(mi(8e6 - s.uso[2027] + 3e6)).toBeCloseTo(6, 6);   // sobra somada (6) seria suficiente, mas está em anos diferentes
  });

  it('com R$ 5 mi em 2027 e R$ 5 mi em 2028 os dois cabem, cada um no seu ano', () => {
    const b27 = p('b27', 'Beta', 5, 3.3, 2027), g28 = p('g28', 'Gama', 5, 3.3, 2028);
    const s = selecionarPorIL([b27, g28], { 2027: 5e6, 2028: 5e6 });
    expect([...s.financiados].sort()).toEqual(['b27', 'g28']);
  });

  it('forçar o Delta (VPL −0,4) o financia, mesmo negativo; ao aplicar a melhor combinação, Beta e Gama viram "forçar" e Alfa-I "excluir"', () => {
    const f = selecionarPorIL(todos, { 2027: 20e6 }, { delta: 'forcar' });
    expect(f.financiados).toContain('delta'); expect(f.situacao.delta).toEqual({ tipo: 'forcado' });
    expect(mi(f.vpl)).toBeCloseTo(10.4, 6);
    const o = melhorCombinacao(todos, { 2027: 10e6 });
    const d = decisoesDaCombinacao(todos, o.ids);
    expect(d.beta).toBe('forcar'); expect(d.gama).toBe('forcar'); expect(d.alfa).toBe('excluir');
    expect(mi(selecionarPorIL(todos, { 2027: 10e6 }, d).vpl)).toBeCloseTo(6.6, 6);
  });
});

describe('curso módulo 10 — a carteira da Planta de Britagem (capítulo 20 do manual)', () => {
  const simples = (capex: number, receita: number): EntradaEstudo => ({
    tipo: 'receita', premissas: { ...PREMISSAS_PADRAO, anosObra: 2, anosOperacao: 20, anoBase: 2027, taxa: 0.1 }, capexMapas: 0,
    capex: { ...CAPEX_PADRAO, adicional: capex }, linhas: [LO({ secao: 'receita', descricao: 'Venda', quantidade: 1, preco: receita })], cambio: CAMBIO,
  });
  const plBase = calcularEstudo(entrada(20));
  const k = plBase.capexTotal / 8_193_162.87;
  const calPlanta = { 2027: 5_913_761.289222222 * k, 2028: 2_279_401.580777778 * k };
  const cand = (id: string, projeto: string, e: EntradaEstudo, porAno?: Record<number, number>): Candidato => {
    const x = calcularEstudo(e);
    return { id, projeto, vpl: x.vpl, il: indiceLucratividade(x), capex: x.capexTotal, porAno: porAno ?? capexPorAnoCalendario(capexIniPorAno(e), '2027-01-01') };
  };
  const cands = [
    cand('base', 'Planta de Britagem', entrada(20), calPlanta), cand('pat', 'Pátio de estocagem', simples(6e6, 1.9e6)),
    cand('penE', 'Peneiramento', simples(9e6, 2.9e6)), cand('penC', 'Peneiramento', simples(16e6, 4.9e6)), cand('desp', 'Despoeiramento', simples(5e6, 0.6e6)),
  ];
  const c = (id: string) => cands.find(x => x.id === id)!;

  it('VPL e IL de cada estudo', () => {
    expect(mi(c('base').vpl)).toBeCloseTo(10.669, 3); expect(c('base').il!).toBeCloseTo(1.23, 2);
    expect(mi(c('penE').vpl)).toBeCloseTo(7.21, 2); expect(c('penE').il!).toBeCloseTo(0.92, 2);
    expect(mi(c('pat').vpl)).toBeCloseTo(4.65, 2); expect(c('pat').il!).toBeCloseTo(0.89, 2);
    expect(mi(c('penC').vpl)).toBeCloseTo(11.63, 2); expect(c('penC').il!).toBeCloseTo(0.84, 2);
    expect(mi(c('desp').vpl)).toBeCloseTo(-0.69, 2);
  });

  it('R$ 12 mi + R$ 8 mi: entram Planta e Peneiramento enxuto (VPL R$ 17,88 mi; CapEx R$ 18,69 mi; 93% do orçamento); a melhor combinação é a mesma', () => {
    const orc = { 2027: 12e6, 2028: 8e6 };
    const s = selecionarPorIL(cands, orc);
    expect(s.financiados).toEqual(['base', 'penE']);
    expect(mi(s.vpl)).toBeCloseTo(17.879, 3); expect(mi(s.capex)).toBeCloseTo(18.693, 3);
    expect((s.uso[2027] + s.uso[2028]) / 20e6).toBeCloseTo(0.9347, 3);
    expect(mi(melhorCombinacao(cands, orc).vpl)).toBeCloseTo(17.879, 3);
  });

  it('R$ 8 mi + R$ 8 mi: o ranking leva só a Planta (VPL R$ 10,67 mi); a combinação Peneiramento enxuto + Pátio rende R$ 11,86 mi (+R$ 1,19 mi)', () => {
    const orc = { 2027: 8e6, 2028: 8e6 };
    const s = selecionarPorIL(cands, orc), o = melhorCombinacao(cands, orc);
    expect(s.financiados).toEqual(['base']); expect(mi(s.vpl)).toBeCloseTo(10.669, 3);
    expect([...o.ids].sort()).toEqual(['pat', 'penE']); expect(mi(o.vpl)).toBeCloseTo(11.863, 3);
    expect(mi(o.vpl - s.vpl)).toBeCloseTo(1.195, 2);
  });

  it('taxa única de 12% a.a. (em vez de 10%): o VPL da Planta cai para R$ 7,90 mi e o IL para 0,93', () => {
    const x = calcularEstudo(entrada(20), { taxa: 0.12 - 0.1 });
    expect(mi(x.vpl)).toBeCloseTo(7.898, 3);
    expect(indiceLucratividade(x)!).toBeCloseTo(0.93, 2);
  });
});
