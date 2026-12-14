import { describe, expect, it } from 'vitest';
import {
  anosDaParada, calcularEstudo, capexIniPorAno, cenario, indiceLucratividade, INCENTIVO_PADRAO, normalizarCapex, normalizarIncentivo, normalizarOpex, normalizarPremissas, opexAnualBase, problemaLinha, tirDe, tornado, valorLinha,
  type EntradaEstudo, type LinhaEstudo, type ParadaRecorrente,
} from './viabilidade';

let k = 0;
const L = (o: Partial<LinhaEstudo>): LinhaEstudo => ({
  id: 'l' + k++, secao: 'opex', posicao: k, titulo: false, item: '', descricao: 'x', comportamento: 'fixo', unidade: '',
  quantidade: 1, preco: 0, moeda: 'BRL', anoInicio: null, anoFim: null, reajuste: 0, deducao: 0, origem: '', ...o,
});
// Exemplo do modelo: unidade de britagem (valores em R$)
const britagem = (): EntradaEstudo => ({
  tipo: 'receita',
  premissas: normalizarPremissas({ anosObra: 2, anosOperacao: 20, taxa: 0.10, ir: 0.34, depreciacaoAnos: 10, valorResidual: 0.05, rampa: [0.7, 0.9] }),
  capexMapas: 48_000_000,
  capex: normalizarCapex({ desembolso: [0.3, 0.7] }),
  cambio: { BRL: 1, USD: 5.5 },
  linhas: [
    L({ secao: 'receita', comportamento: 'variavel', descricao: 'Brita', quantidade: 400_000, preco: 65 }),
    L({ titulo: true, descricao: 'PESSOAL' }),
    L({ descricao: 'Equipe de operação', quantidade: 24, preco: 145_000 }),
    L({ descricao: 'Manutenção preventiva', quantidade: 1, preco: 1_450_000 }),
    L({ descricao: 'Seguro', quantidade: 1, preco: 480_000 }),
    L({ descricao: 'Administração', quantidade: 1, preco: 790_000 }),
    L({ comportamento: 'variavel', descricao: 'Peças de desgaste', quantidade: 400_000, preco: 6.1 }),
    L({ comportamento: 'variavel', descricao: 'Energia', quantidade: 400_000, preco: 4.8 }),
    L({ comportamento: 'variavel', descricao: 'Insumos', quantidade: 400_000, preco: 2.2 }),
    L({ comportamento: 'variavel', descricao: 'Transporte interno', quantidade: 400_000, preco: 1.4 }),
  ],
});

describe('estudo de viabilidade', () => {
  it('britagem do modelo: VPL R$ 28,8 mi, TIR 18,7%, payback no ano 7, ciclo de vida R$ 286 mi', () => {
    const r = calcularEstudo(britagem());
    expect(r.vpl / 1e6).toBeCloseTo(28.8, 1);
    expect(r.tir! * 100).toBeCloseTo(18.7, 1);
    expect(r.payback).toBe(7);
    expect(r.capexTotal).toBe(48_000_000);
    expect(r.opexAnoCheio).toBeCloseTo(12_000_000, 0);
    expect(Math.round(r.lcc / 1e6)).toBe(286);
    expect(r.anos[0].capex).toBeCloseTo(14_400_000, 0);           // 30% no ano 1
    expect(r.anos[2].receita).toBeCloseTo(18_200_000, 0);         // rampa 70%
    expect(r.anos[2].depreciacao).toBeCloseTo(4_800_000, 0);      // 48 mi ÷ 10 anos
    expect(r.anos[12].depreciacao).toBe(0);                       // depreciação acaba no ano 12
  });

  it('IR só sobre lucro positivo; residual no último ano', () => {
    const r = calcularEstudo(britagem());
    for (const a of r.anos) expect(a.ir).toBeGreaterThanOrEqual(0);
    const ult = r.anos[r.anos.length - 1];
    expect(ult.caixa).toBeCloseTo(ult.ebitda - ult.ir + 48_000_000 * 0.05, 0);
  });

  it('linha: reajuste real composto, câmbio, anos de início e fim, dedução sobre receita', () => {
    const p = normalizarPremissas({ anosObra: 1, anosOperacao: 5 });
    const c = { BRL: 1, USD: 5 };
    const e = L({ quantidade: 10, preco: 100, reajuste: 0.1, anoInicio: 2 });
    expect(valorLinha(e, 2, p, c)).toBeCloseTo(1000, 6);
    expect(valorLinha(e, 4, p, c)).toBeCloseTo(1210, 6);
    expect(valorLinha(L({ quantidade: 1, preco: 10, moeda: 'USD' }), 3, p, c)).toBe(50);
    expect(valorLinha(L({ quantidade: 1, preco: 10, anoFim: 3 }), 4, p, c)).toBe(0);
    expect(valorLinha(L({ quantidade: 1, preco: 10 }), 1, p, c)).toBe(0);                     // ano de obra
    expect(valorLinha(L({ secao: 'receita', quantidade: 1, preco: 100, deducao: 0.0925 }), 2, p, c)).toBeCloseTo(90.75, 6);
    expect(problemaLinha(L({ moeda: 'EUR', quantidade: 1, preco: 1 }), c)).toContain('EUR');
    expect(problemaLinha(L({ quantidade: null }), c)).toContain('Falta');
  });

  it('projeto de redução de custo: economia paga o investimento', () => {
    const e: EntradaEstudo = {
      tipo: 'economia', premissas: normalizarPremissas({ anosObra: 1, anosOperacao: 10, taxa: 0.1, ir: 0.34, depreciacaoAnos: 10 }),
      capexMapas: 1_000_000, capex: normalizarCapex({ desembolso: [1] }), cambio: { BRL: 1 },
      linhas: [L({ secao: 'economia', descricao: 'Energia evitada', quantidade: 1, preco: 300_000 }),
        L({ descricao: 'Manutenção do novo equipamento', quantidade: 1, preco: 50_000 }),
        L({ secao: 'receita', quantidade: 1, preco: 999_999 })],   // ignorada num estudo de economia
    };
    const r = calcularEstudo(e);
    expect(r.anos[1].economia).toBe(300_000);
    expect(r.anos[1].receita).toBe(0);
    expect(r.anos[1].ebitda).toBe(250_000);
    expect(r.vpl).toBeGreaterThan(0);
    expect(r.payback).toBeGreaterThan(1);
  });

  it('reinvestimento entra no CapEx do ano e deprecia a partir do ano seguinte', () => {
    const e = britagem();
    e.capex.reinvestimentos = [{ ano: 12, descricao: 'Troca do britador', valor: 5_000_000 }];
    const r = calcularEstudo(e);
    expect(r.anos[11].capex).toBe(5_000_000);
    expect(r.anos[12].depreciacao).toBeCloseTo(500_000, 0);
    expect(r.vpl).toBeLessThan(calcularEstudo(britagem()).vpl);
  });

  it('estudo vazio (sem investimento): sem payback, VPL zero', () => {
    const e = britagem(); e.capexMapas = 0; e.linhas = [];
    const r = calcularEstudo(e);
    expect(r.payback).toBeNull();
    expect(r.paybackDescontado).toBeNull();
    expect(r.vpl).toBe(0);
    expect(r.tir).toBeNull();
  });

  it('TIR inexistente quando o fluxo não muda de sinal', () => {
    expect(tirDe([100, 100])).toBeNull();
    expect(tirDe([-100, -10])).toBeNull();
    expect(tirDe([-100, 110])!).toBeCloseTo(0.1, 6);
  });

  it('tornado ordenado pela amplitude e cenários pessimista < base < otimista', () => {
    const e = britagem();
    const t = tornado(e);
    expect(t.itens[0].nome).toMatch(/Preço/);
    expect(t.itens[0].baixo / 1e6).toBeCloseTo(5.6, 1);
    expect(t.itens[0].alto / 1e6).toBeCloseTo(52.0, 1);
    const amp = t.itens.map(i => i.alto - i.baixo);
    expect(amp).toEqual([...amp].sort((a, b) => b - a));
    const p = e.premissas.cenarios;
    expect(cenario(e, p.pessimista).vpl).toBeLessThan(t.base);
    expect(cenario(e, p.otimista).vpl).toBeGreaterThan(t.base);
  });

  it('premissas e CapEx vindos do banco: campos ausentes recebem o padrão', () => {
    const p = normalizarPremissas({ taxa: 0.12 } as never);
    expect(p.taxa).toBe(0.12);
    expect(p.ir).toBe(0.34);
    expect(p.cenarios.pessimista.capex).toBeGreaterThan(0);
    expect(normalizarCapex(null).desembolso).toEqual([0.5, 0.5]);
  });
});

describe('OpEx do projeto (orçamentos)', () => {
  const l = (o: Partial<LinhaEstudo>): LinhaEstudo => ({
    id: Math.random().toString(), secao: 'opex', posicao: 1, titulo: false, item: '', descricao: '', comportamento: 'fixo', unidade: '',
    quantidade: 1, preco: 100, moeda: 'BRL', anoInicio: null, anoFim: null, reajuste: 0, deducao: 0, origem: '', ...o,
  });
  it('normaliza a escolha de orçamentos do estudo', () => {
    expect(normalizarOpex(null).orcamentos).toEqual([]);
    expect(normalizarOpex({ orcamentos: ['a', 3 as unknown as string, 'b'] }).orcamentos).toEqual(['a', 'b']);
    expect(normalizarOpex({ orcamentos: 'x' as unknown as string[] }).orcamentos).toEqual([]);
  });
  it('OpEx de ano cheio: fixo + variável, com câmbio; ignora título e linha sem valor', () => {
    const r = opexAnualBase([
      l({ quantidade: 12, preco: 1000 }),                              // 12.000 fixo
      l({ comportamento: 'variavel', quantidade: 10, preco: 100, moeda: 'USD' }), // 1.000 USD × 5 = 5.000 variável
      l({ titulo: true, quantidade: 99, preco: 99 }),
      l({ quantidade: null }),
    ], { BRL: 1, USD: 5 });
    expect(r).toEqual({ fixo: 12000, variavel: 5000, total: 17000 });
  });
  it('linhas dos orçamentos somam-se ao OpEx do estudo no cálculo', () => {
    const base = { tipo: 'receita' as const, premissas: normalizarPremissas({ anosObra: 0, anosOperacao: 2, taxa: 0, ir: 0, depreciacaoAnos: 1, valorResidual: 0, rampa: [] }),
      capexMapas: 0, capex: normalizarCapex({ desembolso: [1] }), cambio: { BRL: 1 } };
    const receita = l({ secao: 'receita', quantidade: 1, preco: 1000 });
    const so = calcularEstudo({ ...base, linhas: [receita, l({ quantidade: 1, preco: 100 })] });
    const com = calcularEstudo({ ...base, linhas: [receita, l({ quantidade: 1, preco: 100 }), l({ quantidade: 1, preco: 50 })] });
    expect(so.opexAnoCheio).toBe(100);
    expect(com.opexAnoCheio).toBe(150);
  });
});

describe('ano de transição (partida da operação no meio do ano)', () => {
  const base = (f?: number, extra: Partial<EntradaEstudo> = {}): EntradaEstudo => ({
    tipo: 'receita',
    premissas: normalizarPremissas({ anosObra: 2, anosOperacao: 5, taxa: 0.10, ir: 0, depreciacaoAnos: 10, valorResidual: 0, rampa: [0.5, 0.8] }),
    capexMapas: 1000, capex: normalizarCapex({ desembolso: [0.6, 0.4] }), cambio: { BRL: 1 },
    linhas: [L({ secao: 'receita', comportamento: 'variavel', quantidade: 1, preco: 1000 }), L({ quantidade: 1, preco: 100 })],
    fracaoTransicao: f, ...extra,
  });
  it('sem fração, nada muda: ano 3 é o 1º de operação, rampa 50%', () => {
    const r = calcularEstudo(base());
    expect(r.anos.map(a => a.fase)).toEqual(['obra', 'obra', 'operacao', 'operacao', 'operacao', 'operacao', 'operacao']);
    expect(r.anos[2].receita).toBe(500);
    expect(r.anos[3].receita).toBe(800);
    expect(r.anos.every(a => a.fracaoOperacao === (a.fase === 'obra' ? 0 : 1))).toBe(true);
  });
  it('com fração 0,4: o ano 2 é de transição, recebe CapEx e opera 40% do ano (receita e OpEx proporcionais, rampa 50%)', () => {
    const r = calcularEstudo(base(0.4));
    expect(r.anos[1].fase).toBe('transicao');
    expect(r.anos[1].fracaoOperacao).toBe(0.4);
    expect(r.anos[1].capex).toBeCloseTo(400, 9);
    expect(r.anos[1].receita).toBeCloseTo(1000 * 0.5 * 0.4, 9);        // rampa do 1º ano de operação × parte do ano
    expect(r.anos[1].opex).toBeCloseTo(100 * 0.4, 9);
    expect(r.anos[2].receita).toBeCloseTo(1000 * 0.8, 9);              // o ano 3 é o 2º da rampa
    expect(r.anos[3].receita).toBe(1000);                              // plena a partir do 3º
    expect(r.anos[2].fase).toBe('operacao');
  });
  it('a depreciação começa no ano de transição, proporcional, e fecha o CapEx inteiro', () => {
    const r = calcularEstudo(base(0.4, { premissas: normalizarPremissas({ anosObra: 2, anosOperacao: 20, taxa: 0.1, ir: 0, depreciacaoAnos: 10, valorResidual: 0, rampa: [] }) }));
    expect(r.anos[0].depreciacao).toBe(0);
    expect(r.anos[1].depreciacao).toBeCloseTo(100 * 0.4, 9);
    expect(r.anos[2].depreciacao).toBeCloseTo(100, 9);
    expect(r.anos.reduce((s, a) => s + a.depreciacao, 0)).toBeCloseTo(1000, 6);
    expect(r.anos[11].depreciacao).toBeCloseTo(60, 9);                  // 40 + 9×100 + 60: o último ano é o que sobra
    expect(r.anos[12].depreciacao).toBe(0);
  });
  it('linhas que começam na obra (ano inicial explícito) não são reduzidas pela transição', () => {
    const e = base(0.4); e.linhas = [L({ quantidade: 1, preco: 100, anoInicio: 1 })];
    const r = calcularEstudo(e);
    expect(r.anos[0].opex).toBe(100); expect(r.anos[1].opex).toBe(100);
  });
  it('transição vale mais que obra em anos inteiros (a operação começa antes)', () => {
    const a = calcularEstudo(base(0.4)).vpl, b = calcularEstudo(base()).vpl;
    expect(a).toBeGreaterThan(b);
  });
  it('fração fora de (0, 1) é ignorada', () => {
    const ref = calcularEstudo(base()).vpl;
    expect(calcularEstudo(base(0)).vpl).toBe(ref);
    expect(calcularEstudo(base(1)).vpl).toBe(ref);
    expect(calcularEstudo(base(1.5)).vpl).toBe(ref);
  });
  it('OpEx de ano cheio vem do primeiro ano pleno, não do de transição', () => {
    expect(calcularEstudo(base(0.4)).opexAnoCheio).toBe(100);
  });
});

describe('VP do CapEx e índice de lucratividade', () => {
  const e = (): EntradaEstudo => ({
    tipo: 'receita', premissas: normalizarPremissas({ anosObra: 2, anosOperacao: 3, taxa: 0.10, ir: 0, depreciacaoAnos: 5, valorResidual: 0, rampa: [] }),
    capexMapas: 1000, capex: normalizarCapex({ desembolso: [0.5, 0.5], reinvestimentos: [{ ano: 4, descricao: 'troca', valor: 200 }] }),
    cambio: { BRL: 1 }, linhas: [L({ secao: 'receita', quantidade: 1, preco: 600 })],
  });
  it('VP do CapEx: desembolso descontado ao fim de cada ano de obra, sem reinvestimentos', () => {
    const r = calcularEstudo(e());
    expect(r.vpCapex).toBeCloseTo(500 / 1.1 + 500 / 1.21, 9);
  });
  it('IL = VPL ÷ VP do CapEx; sem CapEx não há IL', () => {
    const r = calcularEstudo(e());
    expect(indiceLucratividade(r)).toBeCloseTo(r.vpl / r.vpCapex, 12);
    expect(indiceLucratividade({ vpl: 10, vpCapex: 0 })).toBeNull();
  });
  it('taxa menor aumenta o VP do CapEx e o VPL (a sensibilidade de taxa soma pontos percentuais)', () => {
    const a = calcularEstudo(e()), b = calcularEstudo(e(), { taxa: -0.05 });
    expect(b.vpCapex).toBeGreaterThan(a.vpCapex);
    expect(b.vpl).toBeGreaterThan(a.vpl);
  });
});

describe('incentivo fiscal sobre o IR', () => {
  const comIncentivo = (inc: Partial<typeof INCENTIVO_PADRAO> | null, ajusta: Partial<EntradaEstudo['premissas']> = {}): EntradaEstudo => {
    const e = britagem();
    return { ...e, premissas: { ...e.premissas, ...ajusta, incentivoIR: inc === null ? undefined : { ...INCENTIVO_PADRAO, ...inc } } };
  };
  const base = calcularEstudo(britagem());

  it('sem incentivo configurado, nada muda e a alíquota é a cheia em todos os anos', () => {
    expect(base.incentivo).toBeNull(); expect(base.economiaIr).toBe(0);
    expect(base.anos.every(a => a.aliquotaIr === 0.34)).toBe(true);
  });
  it('incentivo desligado (ativo = false) não muda o resultado', () => {
    const r = calcularEstudo(comIncentivo({ ativo: false }));
    expect(r.vpl).toBeCloseTo(base.vpl, 6); expect(r.incentivo).toBeNull();
  });
  it('75% sobre a parcela de 25 p.p. por 10 anos a partir da operação: alíquota 15,25% nos anos 3 a 12; VPL R$ 36,47 mi, TIR 21,1%', () => {
    const r = calcularEstudo(comIncentivo({}));
    expect(r.incentivo).toEqual({ inicio: 3, fim: 12 });
    for (const a of r.anos) expect(a.aliquotaIr).toBeCloseTo(a.ano >= 3 && a.ano <= 12 ? 0.1525 : 0.34, 10);
    expect(r.vpl / 1e6).toBeCloseTo(36.47, 1);
    expect(r.tir! * 100).toBeCloseTo(21.1, 1);
    expect(r.economiaIr / 1e6).toBeCloseTo(15.73, 1);
    expect(r.payback).toBe(7);
  });
  it('a economia de IR é a diferença entre o IR pago sem e com o incentivo', () => {
    const r = calcularEstudo(comIncentivo({}));
    const irSem = base.anos.reduce((s, a) => s + a.ir, 0), irCom = r.anos.reduce((s, a) => s + a.ir, 0);
    expect(irSem - irCom).toBeCloseTo(r.economiaIr, 4);
  });
  it('o que não é IR (EBITDA, CapEx, depreciação) não muda; só IR e caixa', () => {
    const r = calcularEstudo(comIncentivo({}));
    r.anos.forEach((a, i) => { expect(a.ebitda).toBeCloseTo(base.anos[i].ebitda, 6); expect(a.depreciacao).toBeCloseTo(base.anos[i].depreciacao, 6); expect(a.capex).toBeCloseTo(base.anos[i].capex, 6); });
  });
  it('início "ano do projeto" e duração: janela exata', () => {
    const r = calcularEstudo(comIncentivo({ inicio: 'ano', anoInicio: 6, anos: 3 }));
    expect(r.incentivo).toEqual({ inicio: 6, fim: 8 });
    expect(r.anos.filter(a => a.aliquotaIr < 0.34).map(a => a.ano)).toEqual([6, 7, 8]);
  });
  it('janela maior que o horizonte é cortada no último ano', () => {
    const r = calcularEstudo(comIncentivo({ anos: 50 }));
    expect(r.incentivo).toEqual({ inicio: 3, fim: 22 });
  });
  it('início "1º ano com lucro tributável": espera o EBITDA passar a depreciação', () => {
    // depreciação de 10 anos sobre R$ 48 mi = 4,8 mi/ano; com receita baixa nos primeiros anos da operação o lucro tributável só aparece depois
    const e = comIncentivo({ inicio: 'lucro', anos: 2 }, { rampa: [0.1, 0.1, 0.1] });
    const r = calcularEstudo(e);
    const primeiro = r.anos.find(a => a.ebitda - a.depreciacao > 0 && a.fase === 'operacao')!;
    expect(primeiro.ano).toBeGreaterThan(3);
    expect(r.incentivo).toEqual({ inicio: primeiro.ano, fim: primeiro.ano + 1 });
    // e, no modo "1º ano de operação", o incentivo começaria antes (no ano 3) e seria desperdiçado em anos sem lucro
    const r2 = calcularEstudo(comIncentivo({ inicio: 'operacao', anos: 2 }, { rampa: [0.1, 0.1, 0.1] }));
    expect(r2.incentivo).toEqual({ inicio: 3, fim: 4 });
    expect(r.economiaIr).toBeGreaterThan(r2.economiaIr);
  });
  it('parcela maior que a alíquota é limitada à alíquota; sem lucro tributável não há economia', () => {
    const r = calcularEstudo(comIncentivo({ parcela: 1, reducao: 1 }));
    expect(r.anos.find(a => a.ano === 5)!.aliquotaIr).toBe(0);                 // toda a alíquota reduzida em 100%
    expect(r.anos.find(a => a.ano === 5)!.ir).toBe(0);
    const prejuizo = calcularEstudo(comIncentivo({}, { rampa: [0.02] }));
    expect(prejuizo.anos.find(a => a.ano === 3)!.ir).toBe(0);
  });
  it('redução ou parcela zero equivalem a nenhum incentivo', () => {
    expect(calcularEstudo(comIncentivo({ reducao: 0 })).vpl).toBeCloseTo(base.vpl, 6);
    expect(calcularEstudo(comIncentivo({ parcela: 0 })).incentivo).toBeNull();
  });
  it('tornado e cenários seguem o incentivo (usam a mesma função)', () => {
    const e = comIncentivo({});
    const t = tornado(e);
    expect(t.base / 1e6).toBeCloseTo(36.47, 1);
    expect(cenario(e, { preco: -0.1, volume: -0.1, capex: 0.15, opex: 0.1 }).vpl).toBeLessThan(calcularEstudo(e).vpl);
  });
  it('normalização: valores inválidos viram o padrão e limites', () => {
    expect(normalizarIncentivo(null)).toBeUndefined();
    expect(normalizarIncentivo({ ativo: true, reducao: 7, parcela: -1, anos: 'x' as never, inicio: 'xyz' as never, anoInicio: 0 }))
      .toEqual({ ativo: true, reducao: 1, parcela: 0, anos: 10, inicio: 'operacao', anoInicio: 1 });
    expect(normalizarPremissas({ incentivoIR: { ...INCENTIVO_PADRAO } }).incentivoIR).toEqual(INCENTIVO_PADRAO);
    expect(normalizarPremissas({}).incentivoIR).toBeUndefined();
  });
});

describe('parada de manutenção recorrente', () => {
  const PAR: ParadaRecorrente = { id: 'p1', descricao: 'Parada geral', valor: 3_000_000, primeiro: 5, cada: 2, ate: 0, base: 'projeto', tratamento: 'capex' };
  const com = (paradas: Partial<ParadaRecorrente>[], ajusta: Partial<EntradaEstudo['capex']> = {}): EntradaEstudo => {
    const e = britagem();
    return { ...e, capex: normalizarCapex({ ...e.capex, ...ajusta, paradas: paradas.map((x, i) => ({ ...PAR, id: 'p' + i, ...x })) }) };
  };
  const base = calcularEstudo(britagem());
  const irTotal = (r: ReturnType<typeof calcularEstudo>) => r.anos.reduce((s, a) => s + a.ir, 0);

  it('anos da parada: a cada 2 anos do 5º ao último', () => {
    expect(anosDaParada(PAR, 2, 22)).toEqual([5, 7, 9, 11, 13, 15, 17, 19, 21]);
  });
  it('"ate" corta a série; ate = 0 vai até o fim; cada = 1 é anual', () => {
    expect(anosDaParada({ ...PAR, ate: 11 }, 2, 22)).toEqual([5, 7, 9, 11]);
    expect(anosDaParada({ ...PAR, ate: 99 }, 2, 22).at(-1)).toBe(21);
    expect(anosDaParada({ ...PAR, primeiro: 3, cada: 1, ate: 6 }, 2, 22)).toEqual([3, 4, 5, 6]);
  });
  it('contado a partir da operação: 1 = primeiro ano de operação (depois da obra)', () => {
    expect(anosDaParada({ ...PAR, base: 'operacao', primeiro: 3, cada: 4 }, 2, 22)).toEqual([5, 9, 13, 17, 21]);
    expect(anosDaParada({ ...PAR, base: 'operacao', primeiro: 3, cada: 4 }, 3, 23)[0]).toBe(6);     // obra mais longa: a parada acompanha a operação
  });
  it('sem paradas, nada muda', () => {
    const r = calcularEstudo(com([]));
    expect(r.vpl).toBeCloseTo(base.vpl, 6);
    expect(r.anos.every(a => a.paradaCapex === 0 && a.paradaDespesa === 0)).toBe(true);
  });
  it('CapEx de sustentação: VPL R$ 21,63 mi, TIR 16,7%, payback 8, ciclo de vida R$ 312,68 mi, IR pago R$ 69,50 mi', () => {
    const r = calcularEstudo(com([{}]));
    expect(r.vpl / 1e6).toBeCloseTo(21.63, 1);
    expect(r.tir! * 100).toBeCloseTo(16.75, 1);
    expect(r.payback).toBe(8);
    expect(r.lcc / 1e6).toBeCloseTo(312.68, 1);
    expect(irTotal(r) / 1e6).toBeCloseTo(69.5, 1);
    expect(r.reinvestimentos).toBe(27_000_000);
    expect(r.anos.filter(a => a.paradaCapex > 0).map(a => a.ano)).toEqual([5, 7, 9, 11, 13, 15, 17, 19, 21]);
    expect(r.anos.find(a => a.ano === 5)!.capex).toBe(3_000_000);
  });
  it('despesa do ano: VPL R$ 23,01 mi, TIR 17,2%, mesmo ciclo de vida, IR pago R$ 66,95 mi; OpEx de ano cheio não muda', () => {
    const r = calcularEstudo(com([{ tratamento: 'despesa' }]));
    expect(r.vpl / 1e6).toBeCloseTo(23.01, 1);
    expect(r.tir! * 100).toBeCloseTo(17.2, 1);
    expect(r.lcc / 1e6).toBeCloseTo(312.68, 1);
    expect(irTotal(r) / 1e6).toBeCloseTo(66.95, 1);
    expect(r.opexAnoCheio).toBeCloseTo(base.opexAnoCheio, 4);
    expect(r.reinvestimentos).toBe(0);
    expect(r.anos.find(a => a.ano === 5)!.paradaDespesa).toBe(3_000_000);
    expect(r.anos.find(a => a.ano === 5)!.capex).toBe(0);
    // despesa deduz o IR no mesmo ano: o caixa do ano de parada fica R$ 3 mi − economia de IR (34%) abaixo do caixa sem parada
    const a5 = r.anos.find(a => a.ano === 5)!, b5 = base.anos.find(a => a.ano === 5)!;
    expect(b5.caixa - a5.caixa).toBeCloseTo(3_000_000 * (1 - 0.34), 0);
  });
  it('a despesa vale mais em VPL que o CapEx de sustentação (o benefício fiscal vem na hora)', () => {
    expect(calcularEstudo(com([{ tratamento: 'despesa' }])).vpl).toBeGreaterThan(calcularEstudo(com([{}])).vpl);
  });
  it('CapEx de sustentação deprecia por 10 anos a partir do ano seguinte', () => {
    const r = calcularEstudo(com([{ cada: 50 }]));          // uma só parada, no ano 5
    expect(r.anos.find(a => a.ano === 5)!.depreciacao).toBeCloseTo(4_800_000, 4);          // ainda só a depreciação do CapEx inicial
    expect(r.anos.find(a => a.ano === 6)!.depreciacao).toBeCloseTo(4_800_000 + 300_000, 4);
    expect(r.anos.find(a => a.ano === 15)!.depreciacao).toBeCloseTo(300_000, 4);           // a do CapEx inicial acabou no ano 12; a da parada vai até o 15
    expect(r.anos.find(a => a.ano === 16)!.depreciacao).toBeCloseTo(0, 4);
  });
  it('várias paradas no mesmo ano somam; tratamentos misturados convivem', () => {
    const r = calcularEstudo(com([{ cada: 50 }, { valor: 1_000_000, cada: 50, tratamento: 'despesa' }, { primeiro: 5, cada: 50, valor: 500_000 }]));
    const a5 = r.anos.find(a => a.ano === 5)!;
    expect(a5.paradaCapex).toBe(3_500_000); expect(a5.paradaDespesa).toBe(1_000_000);
    expect(a5.capex).toBe(3_500_000);
  });
  it('sensibilidade: o CapEx de sustentação segue o ajuste de CapEx; a despesa segue o ajuste de OpEx fixo', () => {
    const cap = com([{}]), desp = com([{ tratamento: 'despesa' }]);
    const t1 = calcularEstudo(cap, { capex: 0.2 }), t0 = calcularEstudo(cap);
    expect(t1.anos.find(a => a.ano === 5)!.paradaCapex).toBeCloseTo(3_600_000, 4);
    expect(t1.vpl).toBeLessThan(t0.vpl);
    const d1 = calcularEstudo(desp, { opexFixo: 0.2 });
    expect(d1.anos.find(a => a.ano === 5)!.paradaDespesa).toBeCloseTo(3_600_000, 4);
    expect(calcularEstudo(desp, { capex: 0.2 }).anos.find(a => a.ano === 5)!.paradaDespesa).toBe(3_000_000);
  });
  it('tornado e cenários seguem as paradas', () => {
    const e = com([{}]);
    expect(tornado(e).base / 1e6).toBeCloseTo(21.63, 1);
    expect(cenario(e, { preco: 0, volume: 0, capex: 0.15, opex: 0 }).vpl).toBeLessThan(calcularEstudo(e).vpl);
  });
  it('normalização: valores inválidos viram limites seguros; paradas ausentes = lista vazia', () => {
    expect(normalizarCapex({}).paradas).toEqual([]);
    const c = normalizarCapex({ paradas: [{ id: '', descricao: 'x', valor: -5, primeiro: 0, cada: 0, ate: -3, base: 'xyz' as never, tratamento: 'abc' as never }] });
    expect(c.paradas![0]).toMatchObject({ valor: 0, primeiro: 1, cada: 1, ate: 0, base: 'projeto', tratamento: 'capex' });
  });
});


describe('CapEx em regime nominal (E3)', () => {
  const nominal = (esc: number[]): EntradaEstudo => ({ ...britagem(), escalacaoPorAno: esc });
  it('sem escalação informada o resultado é o do regime real', () => {
    const real = calcularEstudo(britagem());
    const r = calcularEstudo({ ...britagem(), escalacaoPorAno: [0, 0, 0] });
    expect(r.vpl).toBeCloseTo(real.vpl, 6);
    expect(r.escalacaoCapex).toBe(0);
    expect(real.escalacaoCapex).toBe(0);
  });
  it('o escalation soma ao CapEx no ano do gasto, deprecia, desconta e aparece no total', () => {
    const real = calcularEstudo(britagem());
    const r = calcularEstudo(nominal([1_000_000, 3_000_000]));          // ano 1 e ano 2 da obra
    expect(r.escalacaoCapex).toBe(4_000_000);
    expect(r.capexTotal).toBe(52_000_000);
    expect(r.anos[0].capex).toBeCloseTo(48_000_000 * 0.3 + 1_000_000, 6);
    expect(r.anos[1].capex).toBeCloseTo(48_000_000 * 0.7 + 3_000_000, 6);
    expect(r.vpCapex).toBeCloseTo(real.vpCapex + 1_000_000 / 1.1 + 3_000_000 / 1.1 ** 2, 4);
    expect(r.vpl).toBeLessThan(real.vpl);
    expect(r.lcc).toBeCloseTo(real.lcc + 4_000_000, 4);
    expect(r.anos[2].depreciacao).toBeCloseTo(52_000_000 / 10, 6);       // a depreciação parte do CapEx com escalation
  });
  it('escalation depois da obra (gasto na operação) entra no ano em que acontece; o cenário de CapEx também o reajusta', () => {
    const r = calcularEstudo(nominal([0, 0, 500_000]));
    expect(r.anos[2].capex).toBeCloseTo(500_000, 6);
    const s = calcularEstudo(nominal([1_000_000, 0]), { capex: 0.1 });
    expect(s.escalacaoCapex).toBeCloseTo(1_100_000, 6);
    expect(s.capexTotal).toBeCloseTo(48_000_000 * 1.1 + 1_100_000, 4);
  });
  it('normaliza o regime (padrão real) e lê o desembolso nominal por ano-calendário', () => {
    expect(normalizarCapex({}).regime).toBe('real');
    expect(normalizarCapex({ regime: 'nominal' }).regime).toBe('nominal');
    expect(normalizarCapex({ regime: 'xyz' as never }).regime).toBe('real');
    expect(capexIniPorAno(nominal([1_000_000, 0, 250_000]))).toEqual([48_000_000 * 0.3 + 1_000_000, 48_000_000 * 0.7, 250_000]);
  });
});

describe('Desconto do CapEx na data do gasto', () => {
  const com = (extra: Partial<EntradaEstudo> = {}, descontoNaData = true): EntradaEstudo => {
    const b = britagem();
    return { ...b, premissas: { ...b.premissas, ...(descontoNaData ? { descontoNaData: true } : {}) }, ...extra };
  };
  const taxa = britagem().premissas.taxa;
  it('desligado, nada muda (fim do ano) e não há momento médio', () => {
    const r = calcularEstudo(com({}, false));
    expect(r.tempoMedioCapex).toBeNull();
    expect(r.vpl).toBeCloseTo(calcularEstudo(britagem()).vpl, 6);
  });
  it('sem datas, o CapEx é descontado no meio de cada ano: pagar antes do fim do ano reduz o VPL e a TIR', () => {
    const fim = calcularEstudo(com({}, false)), meio = calcularEstudo(com());
    // CapEx de 48 mi: 30% no ano 1 (t = 0,5) e 70% no ano 2 (t = 1,5)
    const efeito = 48_000_000 * (0.3 * ((1 + taxa) ** -1 - (1 + taxa) ** -0.5) + 0.7 * ((1 + taxa) ** -2 - (1 + taxa) ** -1.5));
    expect(meio.vpl - fim.vpl).toBeCloseTo(efeito, 4);
    expect(meio.vpl).toBeLessThan(fim.vpl);
    expect(meio.vpCapex).toBeCloseTo(48_000_000 * (0.3 * (1 + taxa) ** -0.5 + 0.7 * (1 + taxa) ** -1.5), 4);
    expect(meio.tempoMedioCapex).toBeCloseTo(0.3 * 0.5 + 0.7 * 1.5, 9);
    expect(meio.tir!).toBeLessThan(fim.tir!);
    expect(meio.anos[0].caixa).toBeCloseTo(fim.anos[0].caixa, 6);        // o caixa do ano (IR, depreciação) não muda
  });
  it('o VPL é a soma dos descontados e o payback descontado acompanha', () => {
    const r = calcularEstudo(com());
    expect(r.anos.reduce((s, a) => s + a.descontado, 0)).toBeCloseTo(r.vpl, 6);
    const fim = calcularEstudo(com({}, false));
    expect(r.paybackDescontado!).toBeGreaterThanOrEqual(fim.paybackDescontado!);
  });
  it('usa o momento do Cronograma (base) e das datas das linhas (escalation); TIR confere com VPL zero na própria taxa', () => {
    const r = calcularEstudo(com({ escalacaoPorAno: [1_000_000, 0], tempoCapex: { base: [0.8, 1.9], escalacao: [0.1, null] } }));
    const base1 = 48_000_000 * 0.3, base2 = 48_000_000 * 0.7;
    expect(r.tempoMedioCapex).toBeCloseTo((base1 * 0.8 + base2 * 1.9 + 1_000_000 * 0.1) / 49_000_000, 9);
    expect(r.vpCapex).toBeCloseTo(base1 * (1 + taxa) ** -0.8 + base2 * (1 + taxa) ** -1.9 + 1_000_000 * (1 + taxa) ** -0.1, 4);
    // a TIR zera o VPL com os mesmos momentos
    const v = calcularEstudo({ ...com({ escalacaoPorAno: [1_000_000, 0], tempoCapex: { base: [0.8, 1.9], escalacao: [0.1, null] } }), premissas: { ...britagem().premissas, descontoNaData: true, taxa: r.tir! } });
    expect(v.vpl).toBeCloseTo(0, 2);
  });
  it('o momento do gasto nunca sai do horizonte e o cenário de CapEx reajusta os valores, não os momentos', () => {
    const r = calcularEstudo(com({ tempoCapex: { base: [-3, 99] } }));
    expect(r.tempoMedioCapex).toBeCloseTo(0.7 * (britagem().premissas.anosObra + britagem().premissas.anosOperacao), 6);
    const s = calcularEstudo(com(), { capex: 0.1 });
    expect(s.tempoMedioCapex).toBeCloseTo(0.3 * 0.5 + 0.7 * 1.5, 9);
  });
  it('normaliza a opção (só true liga)', () => {
    expect(normalizarPremissas({ descontoNaData: true }).descontoNaData).toBe(true);
    expect('descontoNaData' in normalizarPremissas({ descontoNaData: 'sim' as never })).toBe(false);
    expect('descontoNaData' in normalizarPremissas({})).toBe(false);
  });
});
