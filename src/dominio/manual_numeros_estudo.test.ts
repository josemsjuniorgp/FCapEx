/**
 * Confere os números dos capítulos 15 a 21 do manual (decisão de investimento): estudo, CapEx/receitas/OpEx, resultados,
 * risco e cenários, incentivo e paradas, carteira. Exemplo: "Alternativa base" da Planta de Britagem (1.200.000 t/ano, receita de R$ 20/t,
 * CapEx dos Mapas R$ 8.193.162,87 + R$ 1.500.000 de licenças e terreno, obra de 2 anos com partida em 01/03/2027, 20 anos de operação).
 * As fixtures de OpEx são as dos capítulos 12 e 13. Se o motor mudar e algum número mudar, o texto do capítulo precisa ser revisto.
 */
import { describe, expect, it } from 'vitest';
import { CAMBIO, entrada, linhasEnergia, linhasFrota, linhasMO, livre, LO, opexLinhas, receita } from './fixturePlanta';
import {
  anosDaParada, calcularEstudo, capexIniPorAno, cenario, CAPEX_PADRAO, INCENTIVO_PADRAO, indiceLucratividade, opexAnualBase, PREMISSAS_PADRAO, tirDe, tornado,
  type EntradaEstudo, type ParadaRecorrente,
} from './viabilidade';
import { capexPorAnoCalendario } from './cronograma';
import { decisoesDaCombinacao, melhorCombinacao, selecionarPorIL, type Candidato } from './carteira';

const mi = (x: number) => x / 1e6;
const base = () => entrada(20);

/** Estudo "simples" da Carteira: só CapEx adicional e uma receita fixa por ano (projetos fictícios do capítulo 20). */
const simples = (capex: number, receita: number): EntradaEstudo => ({
  tipo: 'receita', premissas: { ...PREMISSAS_PADRAO, anosObra: 2, anosOperacao: 20, anoBase: 2027, taxa: 0.1 }, capexMapas: 0,
  capex: { ...CAPEX_PADRAO, adicional: capex }, linhas: [LO({ secao: 'receita', descricao: 'Venda', quantidade: 1, preco: receita })], cambio: CAMBIO,
});

describe('manual — capítulo 15 (criar o estudo)', () => {
  it('premissas padrão de um estudo novo', () => {
    expect(PREMISSAS_PADRAO).toMatchObject({ anosObra: 2, anosOperacao: 20, taxa: 0.1, ir: 0.34, depreciacaoAnos: 10, valorResidual: 0 });
    expect(PREMISSAS_PADRAO.cenarios.pessimista).toEqual({ preco: -0.1, volume: -0.1, capex: 0.15, opex: 0.1 });
    expect(PREMISSAS_PADRAO.cenarios.otimista).toEqual({ preco: 0.1, volume: 0.05, capex: -0.05, opex: -0.05 });
  });

  it('horizonte de 22 anos (2 de obra + 20 de operação) e rampa 70%; 90%', () => {
    const r = calcularEstudo(base());
    expect(r.anos).toHaveLength(22);
    expect(r.anos.filter(a => a.fase === 'obra')).toHaveLength(1);        // o ano 2 é de transição (partida em 01/03/2028)
    expect(r.anos[1].fase).toBe('transicao');
    expect(r.anos[1].fracaoOperacao).toBeCloseTo(0.547945, 6);
    // receita líquida de um ano pleno: 1.200.000 t × R$ 20 × (1 − 9,25%)
    expect(r.receitaAnoCheio).toBeCloseTo(21_780_000, 2);
    expect(r.anos[2].receita).toBeCloseTo(21_780_000 * 0.9, 2);          // 2º ano de operação: 90%
    expect(r.anos[3].receita).toBeCloseTo(21_780_000, 2);                // a partir do 3º: 100%
    expect(r.anos[1].receita).toBeCloseTo(21_780_000 * 0.547945205 * 0.7, 0);   // ano de transição: fração do ano × 70%
  });

  it('sem rampa a produção é plena desde o primeiro ano de operação', () => {
    const e = base(); e.premissas = { ...e.premissas, rampa: [] };
    expect(calcularEstudo(e).anos[2].receita).toBeCloseTo(21_780_000, 2);
  });

  it('tipo "redução de custo": só há economia e o OpEx adicional do sistema novo', () => {
    const e: EntradaEstudo = {
      tipo: 'economia', premissas: { ...PREMISSAS_PADRAO, anosObra: 1, anosOperacao: 10 }, capexMapas: 0, capex: { ...CAPEX_PADRAO, adicional: 8_000_000, desembolso: [1] },
      linhas: [LO({ secao: 'economia', descricao: 'Diesel que deixa de ser comprado', preco: 2_400_000 }), LO({ descricao: 'Manutenção do sistema novo', preco: 300_000 })], cambio: CAMBIO,
    };
    const r = calcularEstudo(e);
    expect(r.receitaAnoCheio).toBe(2_400_000); expect(r.opexAnoCheio).toBe(300_000);
    expect(mi(r.vpl)).toBeCloseTo(1.989, 2); expect(r.tir!).toBeCloseTo(0.1605, 3); expect(r.payback).toBe(6);
    expect(indiceLucratividade(r)!).toBeCloseTo(0.273, 3);
  });
});

describe('manual — capítulo 16 (CapEx, receitas e OpEx do estudo)', () => {
  it('CapEx = Mapa (R$ 8.193.162,87) + adicional (R$ 1.500.000) = R$ 9.693.162,87', () => {
    const r = calcularEstudo(base());
    expect(r.capexTotal).toBeCloseTo(9_693_162.87, 2);
  });

  it('desembolso vinculado ao cronograma: 82,3% no ano 1 e 17,7% no ano 2; sem vínculo, 50% e 50%', () => {
    const [a1, a2] = capexIniPorAno(base());
    expect(a1).toBeCloseTo(9_693_162.87 * 0.8233466, 0); expect(a2).toBeCloseTo(9_693_162.87 * 0.1766534, 0);
    expect(a1 + a2).toBeCloseTo(9_693_162.87, 2);
    const sem = capexIniPorAno({ ...base(), capex: { ...CAPEX_PADRAO, adicional: 1_500_000 } });
    expect(sem[0]).toBeCloseTo(9_693_162.87 / 2, 2);
  });

  it('OpEx de ano cheio: R$ 17.856.232 (fixo + variável) a partir dos quatro orçamentos', () => {
    const o = opexAnualBase(opexLinhas(), CAMBIO);
    expect(o.total).toBeCloseTo(17_856_232.0, 0);
    expect(o.fixo + o.variavel).toBeCloseTo(o.total, 2);
    expect(calcularEstudo(base()).opexAnoCheio).toBeCloseTo(17_856_232.0, 0);
  });

  it('o estudo "terceirizada" troca a frota própria (R$ 3,86 mi/ano) por R$ 4,2 mi/ano de contrato', () => {
    const frotaAno = linhasFrota().reduce((s, l) => s + (l.comportamento === 'fixo' ? l.preco! : l.preco! * l.quantidade!), 0);
    expect(frotaAno).toBeCloseTo(3_858_752, 0);
    const t = terceirizada();
    expect(calcularEstudo(t).opexAnoCheio).toBeCloseTo(17_856_232 - 3_858_752 + 4_200_000, 0);
  });

  it('receita com dedução sobre a venda: o que entra no caixa é o preço × (1 − 9,25%)', () => {
    expect(20 * 1_200_000 * (1 - 0.0925)).toBeCloseTo(21_780_000, 2);
  });
});

function terceirizada(): EntradaEstudo {
  const e = base();
  return { ...e, linhas: [...livre, ...linhasMO(), ...linhasEnergia(), LO({ descricao: 'Carregamento terceirizado', preco: 4_200_000 }), receita(20)] };
}

describe('manual — capítulo 17 (resultados)', () => {
  const r = calcularEstudo(base());

  it('indicadores da Alternativa base', () => {
    expect(mi(r.vpl)).toBeCloseTo(10.669, 3);
    expect(r.tir!).toBeCloseTo(0.2346, 4);
    expect(r.payback).toBe(6); expect(r.paybackDescontado).toBe(8);
    expect(r.vpCapex).toBeCloseTo(8_670_451, 0);
    expect(indiceLucratividade(r)!).toBeCloseTo(1.2304, 4);
    expect(mi(r.lcc)).toBeCloseTo(374.087, 3);
  });

  it('o VPL é a soma dos fluxos de caixa descontados (fim de ano, t = 1…22)', () => {
    const v = r.anos.reduce((s, a) => s + a.caixa / 1.1 ** a.ano, 0);
    expect(v).toBeCloseTo(r.vpl, 2);
    expect(r.anos.reduce((s, a) => s + a.descontado, 0)).toBeCloseTo(r.vpl, 2);
  });

  it('a TIR é a taxa que zera o VPL', () => {
    const i = r.tir!;
    expect(r.anos.reduce((s, a) => s + a.caixa / (1 + i) ** a.ano, 0)).toBeCloseTo(0, 0);
    expect(tirDe(r.anos.map(a => a.caixa))).toBeCloseTo(i, 8);
  });

  it('fluxo ano a ano (anos 1 a 4)', () => {
    const [a1, a2, a3, a4] = r.anos;
    expect(a1.capex).toBeCloseTo(7_980_833, 0); expect(a1.caixa).toBeCloseTo(-7_980_833, 0);
    expect(a2.receita).toBeCloseTo(8_353_973, 0); expect(a2.opex).toBeCloseTo(8_220_640, 0); expect(a2.ebitda).toBeCloseTo(133_333, 0);
    expect(a2.capex).toBeCloseTo(1_712_330, 0); expect(a2.ir).toBe(0);
    expect(a3.ebitda).toBeCloseTo(2_696_956, 0); expect(a3.depreciacao).toBeCloseTo(969_316, 0); expect(a3.ir).toBeCloseTo(587_398, 0); expect(a3.caixa).toBeCloseTo(2_109_558, 0);
    expect(a4.ebitda).toBeCloseTo(3_923_768, 0); expect(a4.ir).toBeCloseTo(1_004_514, 0); expect(a4.caixa).toBeCloseTo(2_919_254, 0);
    // IR = 34% × (EBITDA − depreciação)
    expect(a4.ir).toBeCloseTo(0.34 * (a4.ebitda - a4.depreciacao), 0);
    // depreciação linear em 10 anos do CapEx de R$ 9.693.162,87 = R$ 969.316/ano, a partir do ano 3
    expect(9_693_162.87 / 10).toBeCloseTo(969_316.29, 2);
  });

  it('o acumulado vira positivo no ano 6; o acumulado descontado, no ano 8', () => {
    expect(r.anos[4].acumulado).toBeLessThan(0); expect(r.anos[5].acumulado).toBeGreaterThan(0);
    expect(r.anos[6].acumuladoDescontado).toBeLessThan(0); expect(r.anos[7].acumuladoDescontado).toBeGreaterThan(0);
    expect(r.anos[21].acumulado).toBeCloseTo(44_539_302, 0);
  });

  it('partida no meio do ano: sem o ano de transição o VPL cai para R$ 8,66 mi (TIR 19,9%, payback no ano 7)', () => {
    const sem = calcularEstudo({ ...base(), fracaoTransicao: undefined });
    expect(mi(sem.vpl)).toBeCloseTo(8.661, 3); expect(sem.tir!).toBeCloseTo(0.1987, 4); expect(sem.payback).toBe(7);
    expect(indiceLucratividade(sem)!).toBeCloseTo(0.9989, 4);
  });

  it('se o preço cair para R$ 18/t o projeto fica no limite (VPL ≈ −R$ 0,09 mi)', () => {
    expect(mi(calcularEstudo(entrada(18)).vpl)).toBeCloseTo(-0.09, 1);
  });
});

describe('manual — capítulo 18 (risco e cenários)', () => {
  it('tornado: o preço do produto mexe mais que qualquer outra premissa', () => {
    const t = tornado(base());
    expect(mi(t.base)).toBeCloseTo(10.669, 3);
    const por = Object.fromEntries(t.itens.map(i => [i.nome, i]));
    expect(t.itens.map(i => i.nome)).toEqual([
      'Preço do produto (±20%)', 'Volume (±20%)', 'OpEx variável (±20%)', 'OpEx fixo (±20%)', 'Taxa de desconto (±2 p.p.)', 'CapEx (±20%)',
    ]);
    const p = por['Preço do produto (±20%)']; expect(mi(p.baixo)).toBeCloseTo(-13.577, 3); expect(mi(p.alto)).toBeCloseTo(31.704, 3);
    const v = por['Volume (±20%)']; expect(mi(v.baixo)).toBeCloseTo(-1.504, 3); expect(mi(v.alto)).toBeCloseTo(22.566, 3);
    const ov = por['OpEx variável (±20%)']; expect(mi(ov.baixo)).toBeCloseTo(1.326, 3); expect(mi(ov.alto)).toBeCloseTo(19.918, 3);
    const of = por['OpEx fixo (±20%)']; expect(mi(of.baixo)).toBeCloseTo(2.163, 3); expect(mi(of.alto)).toBeCloseTo(19.029, 3);
    const tx = por['Taxa de desconto (±2 p.p.)']; expect(mi(tx.baixo)).toBeCloseTo(7.898, 3); expect(mi(tx.alto)).toBeCloseTo(14.237, 3);
    const cx = por['CapEx (±20%)']; expect(mi(cx.baixo)).toBeCloseTo(9.258, 3); expect(mi(cx.alto)).toBeCloseTo(12.079, 3);
  });

  it('cenários: pessimista (−10% preço e volume, +15% CapEx, +10% OpEx) e otimista', () => {
    const e = base();
    const pe = cenario(e, e.premissas.cenarios.pessimista), ot = cenario(e, e.premissas.cenarios.otimista);
    expect(mi(pe.vpl)).toBeCloseTo(-18.849, 3); expect(pe.tir).toBeNull(); expect(pe.payback).toBeNull(); expect(pe.capexTotal).toBeCloseTo(9_693_162.87 * 1.15, 1);
    expect(mi(ot.vpl)).toBeCloseTo(29.518, 3); expect(ot.tir!).toBeCloseTo(0.4488, 4); expect(ot.payback).toBe(4); expect(ot.capexTotal).toBeCloseTo(9_693_162.87 * 0.95, 1);
  });

  it('comparar alternativas: a terceirizada tem VPL R$ 8,70 mi, TIR 20,9%, payback no ano 7, IL 1,00', () => {
    const b = calcularEstudo(base()), t = calcularEstudo(terceirizada());
    expect(mi(t.vpl)).toBeCloseTo(8.696, 3); expect(t.tir!).toBeCloseTo(0.2092, 4); expect(t.payback).toBe(7);
    expect(indiceLucratividade(t)!).toBeCloseTo(1.0029, 4); expect(mi(t.lcc)).toBeCloseTo(381.432, 3);
    expect(b.vpl).toBeGreaterThan(t.vpl); expect(mi(b.vpl - t.vpl)).toBeCloseTo(1.973, 3);
    expect(t.capexTotal).toBeCloseTo(b.capexTotal, 2);                  // o CapEx é o mesmo; muda só o OpEx
  });
});

describe('manual — capítulo 19 (incentivo fiscal e paradas de manutenção)', () => {
  it('incentivo: alíquota 34% − 25% × 75% = 15,25% por 10 anos (anos 2 a 11)', () => {
    const e = base(), antes = calcularEstudo(e);
    const r = calcularEstudo({ ...e, premissas: { ...e.premissas, incentivoIR: { ...INCENTIVO_PADRAO } } });
    expect(0.34 - 0.25 * 0.75).toBeCloseTo(0.1525, 10);
    expect(r.incentivo).toEqual({ inicio: 2, fim: 11 });
    expect(r.anos[2].aliquotaIr).toBeCloseTo(0.1525, 10); expect(r.anos[10].aliquotaIr).toBeCloseTo(0.1525, 10); expect(r.anos[11].aliquotaIr).toBeCloseTo(0.34, 10);
    expect(mi(r.economiaIr)).toBeCloseTo(4.756, 3);
    expect(mi(r.vpl)).toBeCloseTo(13.132, 3); expect(mi(r.vpl - antes.vpl)).toBeCloseTo(2.464, 3); expect(r.tir!).toBeCloseTo(0.2676, 4);
  });

  it('reinvestimento pontual de R$ 2 mi no ano 12 (troca do britador): VPL −R$ 0,50 mi, IL 1,17', () => {
    const e = base(), antes = calcularEstudo(e);
    const r = calcularEstudo({ ...e, capex: { ...e.capex, reinvestimentos: [{ ano: 12, descricao: 'Troca do britador primário', valor: 2_000_000 }] } });
    expect(r.reinvestimentos).toBe(2_000_000);
    expect(mi(r.vpl - antes.vpl)).toBeCloseTo(-0.504, 3); expect(mi(r.vpl)).toBeCloseTo(10.164, 3);
    expect(mi(r.lcc)).toBeCloseTo(376.087, 3);
    expect(indiceLucratividade(r)!).toBeCloseTo(1.1723, 4);          // o IL usa só o CapEx inicial no denominador… e o VPL já desconta o reinvestimento
  });

  const parada = (tratamento: 'capex' | 'despesa'): ParadaRecorrente => ({ id: 'p', descricao: 'Parada geral', valor: 600_000, primeiro: 3, cada: 3, ate: 0, base: 'operacao', tratamento });

  it('parada recorrente de R$ 600 mil a cada 3 anos, contada da operação: anos 5, 8, 11, 14, 17 e 20 (6 paradas, R$ 3,6 mi)', () => {
    expect(anosDaParada(parada('capex'), 2, 22)).toEqual([5, 8, 11, 14, 17, 20]);
  });

  it('como CapEx de sustentação (deprecia) o VPL cai R$ 1,00 mi; como despesa do ano cai R$ 0,81 mi', () => {
    const e = base(), antes = calcularEstudo(e);
    const rc = calcularEstudo({ ...e, capex: { ...e.capex, paradas: [parada('capex')] } });
    const rd = calcularEstudo({ ...e, capex: { ...e.capex, paradas: [parada('despesa')] } });
    expect(rc.reinvestimentos).toBe(3_600_000); expect(rd.reinvestimentos).toBe(0);
    expect(mi(rc.vpl - antes.vpl)).toBeCloseTo(-0.999, 3); expect(mi(rd.vpl - antes.vpl)).toBeCloseTo(-0.811, 3);
    expect(mi(rc.lcc)).toBeCloseTo(377.687, 3); expect(mi(rd.lcc)).toBeCloseTo(377.687, 3);       // o custo do ciclo de vida é o mesmo
    expect(rd.vpl).toBeGreaterThan(rc.vpl);                                                       // despesa abate o IR no mesmo ano
  });
});

describe('manual — capítulo 20 (Carteira de Investimentos): Planta + projetos fictícios, orçamento por ano-calendário', () => {
  const r = (e: EntradaEstudo) => calcularEstudo(e);
  const plBase = r(base());
  const k = plBase.capexTotal / 8_193_162.87;
  const calPlanta = { 2027: 5_913_761.289222222 * k, 2028: 2_279_401.580777778 * k };     // do Cronograma, na escala do CapEx do estudo
  const cand = (id: string, projeto: string, e: EntradaEstudo, porAno?: Record<number, number>): Candidato => {
    const x = r(e);
    return { id, projeto, vpl: x.vpl, il: indiceLucratividade(x), capex: x.capexTotal, porAno: porAno ?? capexPorAnoCalendario(capexIniPorAno(e), '2027-01-01') };
  };
  const cands = [
    cand('base', 'Planta de Britagem', base(), calPlanta), cand('terc', 'Planta de Britagem', terceirizada(), calPlanta),
    cand('pat', 'Pátio de estocagem', simples(6e6, 1.9e6)), cand('penE', 'Peneiramento', simples(9e6, 2.9e6)),
    cand('penC', 'Peneiramento', simples(16e6, 4.9e6)), cand('desp', 'Despoeiramento', simples(5e6, 0.6e6)),
  ];
  const c = (id: string) => cands.find(x => x.id === id)!;

  it('CapEx por ano-calendário da Planta: R$ 6,996 mi em 2027 e R$ 2,697 mi em 2028 (total R$ 9,693 mi)', () => {
    expect(calPlanta[2027]).toBeCloseTo(6_996_450, -1); expect(calPlanta[2028]).toBeCloseTo(2_696_713, -1);
    expect(calPlanta[2027] + calPlanta[2028]).toBeCloseTo(9_693_162.87, 1);
  });

  it('ranking por IL: Planta base 1,23 › Planta terceirizada 1,00 › Peneiramento enxuto 0,92 › Pátio 0,89 › Peneiramento completo 0,84 › Despoeiramento < 0', () => {
    const il = (id: string) => c(id).il!;
    expect(il('base')).toBeCloseTo(1.23, 2); expect(il('terc')).toBeCloseTo(1.00, 2); expect(il('penE')).toBeCloseTo(0.92, 2);
    expect(il('pat')).toBeCloseTo(0.89, 2); expect(il('penC')).toBeCloseTo(0.84, 2); expect(il('desp')).toBeLessThan(0);
    expect(mi(c('penE').vpl)).toBeCloseTo(7.21, 2); expect(mi(c('penC').vpl)).toBeCloseTo(11.63, 2); expect(mi(c('pat').vpl)).toBeCloseTo(4.65, 2); expect(mi(c('desp').vpl)).toBeCloseTo(-0.69, 2);
  });

  it('com R$ 12 mi em 2027 e R$ 8 mi em 2028: entram a Planta base e o Peneiramento enxuto; os demais ficam de fora, cada um por um motivo', () => {
    const orc = { 2027: 12e6, 2028: 8e6 };
    const s = selecionarPorIL(cands, orc);
    expect(s.financiados).toEqual(['base', 'penE']);
    expect(s.situacao.terc).toEqual({ tipo: 'alternativa', entrou: 'base' });
    expect(s.situacao.penC).toEqual({ tipo: 'alternativa', entrou: 'penE' });
    expect(s.situacao.desp).toEqual({ tipo: 'vpl-negativo' });
    expect(s.situacao.pat.tipo).toBe('sem-orcamento');
    expect(s.situacao.pat).toMatchObject({ excede: { 2027: expect.any(Number) } });
    expect(s.uso[2027]).toBeCloseTo(6_996_450 + 4_500_000, -1); expect(s.uso[2028]).toBeCloseTo(2_696_713 + 4_500_000, -1);
    expect(mi(s.vpl)).toBeCloseTo(17.879, 3); expect(mi(s.capex)).toBeCloseTo(18.693, 3);
    expect(mi(melhorCombinacao(cands, orc).vpl)).toBeCloseTo(17.879, 3);          // não há combinação melhor
  });

  it('indicadores da carteira com R$ 12 + 8 mi: IL da carteira 1,08 (VPL ÷ VP do CapEx financiado) e 93% do orçamento usado', () => {
    const orc = { 2027: 12e6, 2028: 8e6 };
    const s = selecionarPorIL(cands, orc);
    const vpFin = ['base', 'penE'].reduce((a, id) => a + c(id).vpl / c(id).il!, 0);
    expect(s.vpl / vpFin).toBeCloseTo(1.08, 2);
    expect((s.uso[2027] + s.uso[2028]) / 20e6).toBeCloseTo(0.9347, 3);
  });

  it('o Pátio estoura 2027 em R$ 2,5 mi: 6,996 + 4,5 + 3,0 = 14,496 contra R$ 12 mi', () => {
    const s = selecionarPorIL(cands, { 2027: 12e6, 2028: 8e6 });
    const sit = s.situacao.pat; if (sit.tipo !== 'sem-orcamento') throw new Error('esperava sem-orcamento');
    expect(mi(sit.excede[2027])).toBeCloseTo(2.496, 3);
  });

  it('com R$ 8 mi em cada ano: a ordem por IL fica só com a Planta (VPL R$ 10,67 mi), mas Peneiramento enxuto + Pátio rende R$ 11,86 mi', () => {
    const orc = { 2027: 8e6, 2028: 8e6 };
    const s = selecionarPorIL(cands, orc), o = melhorCombinacao(cands, orc);
    expect(s.financiados).toEqual(['base']); expect(mi(s.vpl)).toBeCloseTo(10.669, 3);
    expect([...o.ids].sort()).toEqual(['pat', 'penE']); expect(mi(o.vpl)).toBeCloseTo(11.863, 3);
    expect(mi(o.vpl - s.vpl)).toBeCloseTo(1.195, 2);
    // "Aplicar esta combinação": vira decisão de forçar quem entra e excluir quem sai
    const d = decisoesDaCombinacao(cands, o.ids);
    expect(d.pat).toBe('forcar'); expect(d.penE).toBe('forcar'); expect(d.base).toBe('excluir');
    const depois = selecionarPorIL(cands, orc, d);
    expect([...depois.financiados].sort()).toEqual(['pat', 'penE']); expect(mi(depois.vpl)).toBeCloseTo(11.863, 3);
  });

  it('forçar entrada de um estudo com VPL negativo (Despoeiramento) o financia, mesmo com VPL < 0', () => {
    const s = selecionarPorIL(cands, { 2027: 20e6, 2028: 20e6 }, { desp: 'forcar' });
    expect(s.financiados).toContain('desp'); expect(s.situacao.desp).toEqual({ tipo: 'forcado' });
  });

  it('um ano sem orçamento não financia nada: tirar 2028 deixa tudo "sem orçamento"', () => {
    const s = selecionarPorIL(cands, { 2027: 20e6 });
    expect(s.financiados).toEqual([]);
  });

  it('taxa única: recalcular o VPL de cada estudo a 12% a.a. muda o VPL da Planta para R$ 7,90 mi', () => {
    const x = calcularEstudo(base(), { taxa: 0.12 - 0.1 });
    expect(mi(x.vpl)).toBeCloseTo(7.898, 3);
  });
});

describe('manual — capítulo 21 (exportar e apresentar)', () => {
  it('o relatório do estudo reúne os números de CapEx, OpEx e receita do capítulo 16', () => {
    const r = calcularEstudo(base());
    expect(mi(r.capexTotal)).toBeCloseTo(9.693, 3); expect(mi(r.opexAnoCheio)).toBeCloseTo(17.856, 3); expect(mi(r.receitaAnoCheio)).toBeCloseTo(21.78, 2);
  });
});
