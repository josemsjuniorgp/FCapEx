/**
 * Confere os números do Módulo 5 do curso (docs/curso/05-custos-operacionais.md).
 * Operação de exemplo: Planta de Britagem, 1.200.000 t/ano em 8.000 h (150 t/h). Câmbio: US$ 1 = R$ 5,20.
 * As fixtures são as do manual (capítulos 12 e 13); os números do manual estão fixados em manual_numeros.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { calcularEnergia, linhasDaEnergia, type MontadorEnergia } from './energia';
import { calcularFrota, linhasDaFrota, parcelaAnual, PARAMS_FROTA_PADRAO, type MontadorFrota } from './frota';
import { calcularMaoDeObra, linhasDoMontador, PARAMS_MO_PADRAO, type MontadorMO } from './maoDeObra';
import { quadroCusto } from './opexCusto';
import { PREMISSAS_PADRAO, valorLinha, type LinhaEstudo } from './viabilidade';

const CAMBIO = { BRL: 1, USD: 5.2 } as Record<string, number | null>;
const T_ANO = 1200000;
const LO = (o: Partial<LinhaEstudo>): LinhaEstudo => ({
  id: 'x', secao: 'opex', posicao: 1, titulo: false, item: '', descricao: '', comportamento: 'fixo', unidade: 'ano', quantidade: 1, preco: 0, moeda: 'BRL',
  anoInicio: null, anoFim: null, reajuste: 0, deducao: 0, origem: '', grupo: '', area: '', montador: '', ...o,
});
const livre: LinhaEstudo[] = [
  LO({ descricao: 'Revestimentos do britador', comportamento: 'variavel', unidade: 'jogo', quantidade: 40, preco: 9000, moeda: 'USD', grupo: 'Peças de desgaste', area: 'Britagem e preparação' }),
  LO({ descricao: 'Materiais de manutenção', preco: 900000, grupo: 'Materiais de manutenção', area: 'Britagem e preparação' }),
  LO({ descricao: 'Contrato de manutenção', preco: 600000, grupo: 'Contratos de manutenção', area: 'Utilidades e apoio' }),
  LO({ descricao: 'Frete até o porto', comportamento: 'variavel', unidade: 't', quantidade: T_ANO, preco: 4.5, grupo: 'Frete e logística', area: 'Expedição e logística' }),
  LO({ descricao: 'SG&A', preco: 1500000, grupo: 'SG&A / overhead', area: 'Administração' }),
];
const mo: MontadorMO = {
  tipo: 'mao_de_obra', params: PARAMS_MO_PADRAO, cargos: [
    { id: '1', funcao: 'Operador de britagem', vinculo: 'proprio', area: 'Britagem e preparação', regime: 'turno', posicoes: 2, turnos: 4, salario: 4500 },
    { id: '2', funcao: 'Operador de carregadeira', vinculo: 'terceiro', area: 'Carga e transporte', regime: 'turno', posicoes: 1, turnos: 4, salario: 3800 },
    { id: '3', funcao: 'Supervisor de planta', vinculo: 'proprio', area: 'Administração', regime: 'adm', posicoes: 1, turnos: 1, salario: 12000 },
    { id: '4', funcao: 'Mecânico de manutenção', vinculo: 'proprio', area: 'Utilidades e apoio', regime: 'adm', posicoes: 2, turnos: 1, salario: 6500 },
  ],
};
const frota: MontadorFrota = {
  tipo: 'frota', params: { ...PARAMS_FROTA_PADRAO, precoDiesel: 5 }, equipamentos: [
    { id: '1', nome: 'Carregadeira 980', area: 'Carga e transporte', quantidade: 2, modo: 'compra', valor: 3102000, horasAno: 4000, dieselLh: 30, manutHora: 40 },
    { id: '2', nome: 'Empilhadeira 2,5 t', area: 'Expedição e logística', quantidade: 1, modo: 'locacao', valor: 12000, horasAno: 2000, dieselLh: 6, manutHora: 10 },
  ],
};
const energia: MontadorEnergia = {
  tipo: 'energia', params: { precoMWh: 340, horasAno: 8000, produtividade: 150 }, cargas: [
    { id: '1', nome: 'Britador de mandíbulas', area: 'Britagem e preparação', quantidade: 1, kw: 250, tipo: 'motor', fd: 0.8, horasAno: null },
    { id: '2', nome: 'Correias transportadoras', area: 'Britagem e preparação', quantidade: 3, kw: 55, tipo: 'correia', fd: 0.85, horasAno: null },
    { id: '3', nome: 'Iluminação e A/C', area: 'Utilidades e apoio', quantidade: 1, kw: 40, tipo: 'ilumina', fd: 1, horasAno: 4000 },
  ],
};
const linhasMO = () => linhasDoMontador(calcularMaoDeObra(mo)).map(l => LO({ descricao: l.descricao, grupo: l.grupo, area: l.area, preco: l.valor, montador: l.montador }));
const linhasFrota = () => linhasDaFrota(frota, calcularFrota(frota)).map(l => LO({ descricao: l.descricao, grupo: l.grupo, area: l.area, comportamento: l.comportamento, unidade: l.unidade, quantidade: l.quantidade, preco: l.preco, montador: l.montador }));
const linhasEnergia = () => linhasDaEnergia(energia, calcularEnergia(energia)).map(l => LO({ descricao: l.descricao, grupo: l.grupo, area: l.area, comportamento: 'variavel', unidade: l.unidade, quantidade: l.quantidade, preco: l.preco, montador: l.montador }));
const tudo = () => [...livre, ...linhasMO(), ...linhasFrota(), ...linhasEnergia()];

describe('curso — módulo 5: o custo da planta (fixo × variável, industrial × até o destino)', () => {
  const q = quadroCusto(tudo(), CAMBIO);
  it('base: fixo R$ 6.844.352 + variável R$ 4.111.880 = industrial R$ 10.956.232; destino R$ 6.900.000', () => {
    expect(q.totalFixo).toBeCloseTo(6844352, 2);
    expect(q.totalVariavel).toBeCloseTo(4111880, 2);
    expect(q.industrial).toBeCloseTo(10956232, 2);
    expect(q.totalDestino).toBeCloseTo(6900000, 2);
    expect(q.ateODestino).toBeCloseTo(17856232, 2);
  });
  it('por tonelada: industrial R$ 9,13/t, destino R$ 5,75/t (frete 4,50 + SG&A 1,25), até o destino R$ 14,88/t', () => {
    expect(q.industrial / T_ANO).toBeCloseTo(9.1302, 4);
    expect(q.totalDestino / T_ANO).toBeCloseTo(5.75, 10);
    expect(5400000 / T_ANO).toBe(4.5);
    expect(1500000 / T_ANO).toBe(1.25);
    expect(q.ateODestino / T_ANO).toBeCloseTo(14.8802, 4);
  });
  it('parcela de cada grupo no custo industrial: mão de obra 25,1%, locação 23,7%, peças 17,1%, diesel 11,5%, energia 8,9%', () => {
    const g = (nome: string) => [...q.fixo, ...q.variavel].find(x => x.grupo === nome)!.valor / q.industrial;
    expect(g('Mão de obra própria') + g('Mão de obra terceirizada')).toBeCloseTo(0.2506, 4);
    expect(g('Locação de equipamentos')).toBeCloseTo(0.2372, 4);
    expect(g('Peças de desgaste')).toBeCloseTo(0.1709, 4);
    expect(g('Diesel (equipamentos móveis)')).toBeCloseTo(0.1150, 4);
    expect(g('Energia elétrica')).toBeCloseTo(0.0894, 4);
  });
  it('fixo é 62,5% e variável 37,5% do custo industrial', () => {
    expect(q.totalFixo / q.industrial).toBeCloseTo(0.6247, 4);
    expect(q.totalVariavel / q.industrial).toBeCloseTo(0.3753, 4);
  });
  it('alavancagem operacional: produção a 50% → industrial R$ 8.900.292 (R$ 14,83/t); a 120% → R$ 11.778.608 (R$ 8,18/t)', () => {
    const a = (f: number) => q.totalFixo + q.totalVariavel * f;
    expect(a(0.5)).toBeCloseTo(8900292, 2);
    expect(a(0.5) / (T_ANO * 0.5)).toBeCloseTo(14.8338, 4);
    expect(a(1.2)).toBeCloseTo(11778608, 2);
    expect(a(1.2) / (T_ANO * 1.2)).toBeCloseTo(8.1796, 4);
  });
  it('a mesma redução vista pelo motor: com rampa de 50%, só a linha variável cai (valorLinha)', () => {
    const p = { ...PREMISSAS_PADRAO, anosObra: 2, anosOperacao: 5, rampa: [0.5] };
    const fixa = LO({ preco: 900000 }), variavel = LO({ comportamento: 'variavel', quantidade: T_ANO, preco: 4.5 });
    expect(valorLinha(fixa, 3, p, CAMBIO)).toBe(900000);
    expect(valorLinha(variavel, 3, p, CAMBIO)).toBeCloseTo(2700000, 2);
  });
  it('custo marginal: cada tonelada a mais custa só a parte variável, R$ 3,43/t (e não os R$ 9,13/t médios)', () => {
    expect(q.totalVariavel / T_ANO).toBeCloseTo(3.4266, 4);
  });
  it('o orçamento só de linhas livres sem a mão de obra, frota e energia: industrial R$ 3.372.000', () => {
    expect(quadroCusto(livre, CAMBIO).industrial).toBeCloseTo(3372000, 2);
  });
});

describe('curso — módulo 5: mão de obra', () => {
  const cargo = (o: Partial<MontadorMO['cargos'][0]>) => calcularMaoDeObra({ ...mo, cargos: [{ id: 'c', funcao: 'Eletricista', vinculo: 'proprio', area: 'Utilidades e apoio', regime: 'turno', posicoes: 2, turnos: 3, salario: 5000, ...o }] });
  it('cargo de turno: 2 posições × 3 turnos = 6 base; × (1 + 1/12 + 5%) = 6,8 → efetivo 7', () => {
    const r = cargo({});
    expect(r.cargos[0].base).toBe(6);
    expect(6 * (1 + 1 / 12 + 0.05)).toBeCloseTo(6.8, 10);
    expect(r.cargos[0].efetivo).toBe(7);
  });
  it('próprio: 7 × R$ 5.000 × 2,4 = R$ 84.000/mês = R$ 1.008.000/ano', () => {
    const r = cargo({});
    expect(r.cargos[0].mensal).toBe(84000);
    expect(r.cargos[0].anual).toBe(1008000);
  });
  it('terceiro: o mesmo cargo com fator 3,2 custa R$ 112.000/mês = R$ 1.344.000/ano (+33%)', () => {
    const r = cargo({ vinculo: 'terceiro' });
    expect(r.cargos[0].mensal).toBe(112000);
    expect(r.cargos[0].anual).toBe(1344000);
    expect(1344000 / 1008000).toBeCloseTo(1.3333, 4);
  });
  it('administrativo: 2 pessoas × R$ 5.000 × 2,4 × 12 = R$ 288.000 (sem cobertura)', () => {
    const r = cargo({ regime: 'adm', turnos: 1 });
    expect(r.cargos[0].efetivo).toBe(2);
    expect(r.cargos[0].anual).toBe(288000);
  });
  it('cobertura: 8 de base viram 10 (9,07 → 10); 4 viram 5 (4,53 → 5); 12 viram 14 (13,6 → 14); 20 viram 23 (22,7 → 23)', () => {
    const e = (b: number) => Math.ceil(b * (1 + 1 / 12 + 0.05) - 1e-9);
    expect([8, 4, 12, 20].map(e)).toEqual([10, 5, 14, 23]);
  });
  it('a planta do exemplo: 18 pessoas e R$ 2.745.600 por ano (R$ 2,29/t)', () => {
    const r = calcularMaoDeObra(mo);
    expect(r.efetivo).toBe(18);
    expect(r.anual).toBe(2745600);
    expect(r.anual / T_ANO).toBeCloseTo(2.288, 3);
    expect(r.anual / r.efetivo).toBeCloseTo(152533.33, 2);      // por pessoa/ano
  });
});

describe('curso — módulo 5: frota (financiar ou alugar)', () => {
  it('parcela anual de R$ 3.102.000 a 9% em 5 anos: R$ 797.500,80', () => {
    expect(parcelaAnual(3102000, 0.09, 5)).toBeCloseTo(797500.80, 2);
  });
  it('cinco parcelas somam R$ 3.987.504 (juros de R$ 885.504, 28,5% do valor)', () => {
    const p = parcelaAnual(3102000, 0.09, 5);
    expect(5 * p).toBeCloseTo(3987504, 0);
    expect(5 * p - 3102000).toBeCloseTo(885504, 0);
    expect((5 * p - 3102000) / 3102000).toBeCloseTo(0.2855, 4);
  });
  it('sem juros, a parcela é valor ÷ prazo: R$ 620.400', () => {
    expect(parcelaAnual(3102000, 0, 5)).toBeCloseTo(620400, 2);
  });
  it('equivalente mensal da parcela: R$ 66.458,40 por mês por carregadeira', () => {
    expect(parcelaAnual(3102000, 0.09, 5) / 12).toBeCloseTo(66458.40, 2);
  });
  it('prazo maior, parcela menor: 8 anos → R$ 560.451,92 (a 9%)', () => {
    expect(parcelaAnual(3102000, 0.09, 8)).toBeCloseTo(560451.92, 2);
  });
  const fr = calcularFrota(frota);
  it('carregadeiras: capital R$ 1.595.001,60 + manutenção R$ 320.000, com margem de 25% = R$ 2.393.752 por ano', () => {
    expect(fr.equipamentos[0].capitalAnual).toBeCloseTo(1595001.60, 2);
    expect(fr.equipamentos[0].manutAnual).toBe(320000);
    expect((1595001.60 + 320000) * 1.25).toBeCloseTo(2393752, 0);
    expect(fr.equipamentos[0].locacaoAnual).toBeCloseTo(2393752, 0);
  });
  it('diesel das carregadeiras: 2 × 4.000 h × 30 l/h = 240.000 l × R$ 5 = R$ 1.200.000', () => {
    expect(fr.equipamentos[0].litros).toBe(240000);
    expect(fr.equipamentos[0].dieselAnual).toBe(1200000);
  });
  it('frota completa: R$ 3.858.752 por ano (locação fixa R$ 2.598.752 + diesel variável R$ 1.260.000)', () => {
    expect(fr.total).toBeCloseTo(3858752, 0);
    expect(fr.locacao).toBeCloseTo(2598752, 0);
    expect(fr.diesel).toBe(1260000);
  });
  it('o diesel é 32,7% do custo da frota e R$ 1,05 por tonelada', () => {
    expect(fr.diesel / fr.total).toBeCloseTo(0.3265, 4);
    expect(fr.diesel / T_ANO).toBeCloseTo(1.05, 10);
  });
  it('um preço do diesel 10% maior (R$ 5,50) custa R$ 126.000 a mais por ano', () => {
    const f = calcularFrota({ ...frota, params: { ...frota.params, precoDiesel: 5.5 } });
    expect(f.diesel - fr.diesel).toBeCloseTo(126000, 2);
  });
});

describe('curso — módulo 5: energia', () => {
  const en = calcularEnergia(energia);
  it('britador: 1 × 250 kW × 0,8 = 200 kW; × 8.000 h = 1.600 MWh; × R$ 340 = R$ 544.000', () => {
    expect(en.cargas[0].demandaKw).toBe(200);
    expect(en.cargas[0].mwhAno).toBe(1600);
    expect(en.cargas[0].custoAnual).toBe(544000);
  });
  it('planta: 455 kW instalados, 380,25 kW de demanda, 2.882 MWh, R$ 979.880, 2,40 kWh/t', () => {
    expect(en.instaladaKw).toBe(455);
    expect(en.demandaKw).toBeCloseTo(380.25, 6);
    expect(en.mwhAno).toBe(2882);
    expect(en.custoAnual).toBeCloseTo(979880, 2);
    expect(en.kwhPorT).toBeCloseTo(2.4017, 4);
  });
  it('energia custa R$ 0,82 por tonelada, 8,9% do custo industrial', () => {
    expect(en.custoAnual / T_ANO).toBeCloseTo(0.8166, 4);
  });
  it('exercício: 2 compressores de 90 kW (fd 0,7), 7.000 h/ano → 126 kW, 882 MWh, R$ 299.880 a R$ 340/MWh', () => {
    const e = calcularEnergia({ ...energia, cargas: [{ id: 'c', nome: 'Compressor', area: 'Utilidades e apoio', quantidade: 2, kw: 90, tipo: 'compressor', fd: 0.7, horasAno: 7000 }] });
    expect(e.cargas[0].demandaKw).toBeCloseTo(126, 6);
    expect(e.cargas[0].mwhAno).toBeCloseTo(882, 6);
    expect(e.custoAnual).toBeCloseTo(299880, 2);
  });
  it('sensibilidade: +10% no preço do MWh soma R$ 97.988 por ano (0,9% do custo industrial)', () => {
    const e = calcularEnergia({ ...energia, params: { ...energia.params, precoMWh: 374 } });
    expect(e.custoAnual - en.custoAnual).toBeCloseTo(97988, 2);
    expect(97988 / 10956232).toBeCloseTo(0.00894, 5);
  });
  it('a mesma carga com 6.000 h em vez de 8.000 h consome 25% menos', () => {
    const e = calcularEnergia({ ...energia, params: { ...energia.params, horasAno: 6000 } });
    expect(e.cargas[0].mwhAno).toBe(1200);
    expect(e.cargas[0].mwhAno / en.cargas[0].mwhAno).toBe(0.75);
  });
});

describe('curso — módulo 5: reajuste e período das linhas', () => {
  const p = { ...PREMISSAS_PADRAO, anosObra: 2, anosOperacao: 5, rampa: [] as number[] };
  it('reajuste real de 2% a.a. sobre R$ 1.000.000: R$ 1.000.000 (1º ano) → R$ 1.040.400 (3º ano)', () => {
    const l = LO({ preco: 1000000, reajuste: 0.02 });
    expect(valorLinha(l, 3, p, CAMBIO)).toBe(1000000);
    expect(valorLinha(l, 5, p, CAMBIO)).toBeCloseTo(1040400, 2);
  });
  it('linha entre os anos 4 e 5: vale só nesses anos', () => {
    const l = LO({ preco: 100, anoInicio: 4, anoFim: 5 });
    expect([2, 3, 4, 5, 6].map(t => valorLinha(l, t, p, CAMBIO))).toEqual([0, 0, 100, 100, 0]);
  });
});

describe('curso — módulo 5: gabarito dos exercícios', () => {
  const q = quadroCusto(tudo(), CAMBIO);
  it('ex. 2: a 60% da produção → R$ 9.311.480 (R$ 12,93/t, +42%); o total cai 15%', () => {
    const c = q.totalFixo + q.totalVariavel * 0.6;
    expect(c).toBeCloseTo(9311480, 2);
    expect(c / (T_ANO * 0.6)).toBeCloseTo(12.9326, 4);
    expect(c / (T_ANO * 0.6) / (q.industrial / T_ANO) - 1).toBeCloseTo(0.4165, 4);
    expect(1 - c / q.industrial).toBeCloseTo(0.1501, 4);
  });
  it('ex. 2: a 50% o total cai 19% e o custo por tonelada sobe 62%', () => {
    const c = q.totalFixo + q.totalVariavel * 0.5;
    expect(1 - c / q.industrial).toBeCloseTo(0.1877, 4);
    expect(c / (T_ANO * 0.5) / (q.industrial / T_ANO) - 1).toBeCloseTo(0.6247, 4);
  });
  it('ex. 3: preço entregue R$ 13,00 contra R$ 14,88/t → −R$ 1,88/t (−R$ 2,26 mi/ano); na porteira, +R$ 3,87/t (+R$ 4,64 mi/ano)', () => {
    expect(13 - q.ateODestino / T_ANO).toBeCloseTo(-1.8802, 4);
    expect((13 - q.ateODestino / T_ANO) * T_ANO).toBeCloseTo(-2256232, 0);
    expect(13 - q.industrial / T_ANO).toBeCloseTo(3.8698, 4);
    expect((13 - q.industrial / T_ANO) * T_ANO).toBeCloseTo(4643768, 0);
  });
  it('ex. 5: aluguel de R$ 70.000/mês contra parcela de R$ 66.458,40: diferença de R$ 3.541,60/mês (5,1%), R$ 42.499/ano', () => {
    const m = parcelaAnual(3102000, 0.09, 5) / 12;
    expect(70000 - m).toBeCloseTo(3541.60, 2);
    expect((70000 - m) / 70000).toBeCloseTo(0.0506, 4);
    expect((70000 - m) * 12).toBeCloseTo(42499.2, 1);
  });
  it('ex. 6: diesel a R$ 5,50 nas carregadeiras: +R$ 120.000; com a rampa em 50%, R$ 600.000', () => {
    expect(240000 * 5.5 - 240000 * 5).toBe(120000);
    expect(1200000 * 0.5).toBe(600000);
  });
  it('ex. 7: com FD 1,0 os compressores seriam 180 kW, 1.260 MWh e R$ 428.400 (+R$ 128.520; o FD de 0,7 dá 30% a menos)', () => {
    const e = calcularEnergia({ ...energia, cargas: [{ id: 'c', nome: 'Compressor', area: 'Utilidades e apoio', quantidade: 2, kw: 90, tipo: 'outro', fd: 1, horasAno: 7000 }] });
    expect(e.cargas[0].demandaKw).toBe(180);
    expect(e.cargas[0].mwhAno).toBe(1260);
    expect(e.custoAnual).toBeCloseTo(428400, 2);
    expect(428400 - 299880).toBe(128520);
    expect(299880 / 428400 - 1).toBeCloseTo(-0.3, 10);
  });
  it('ex. 8: a equipe administrativa (supervisor + mecânicos) custa R$ 720.000/ano, 6,6% do industrial; SG&A é R$ 1,5 mi', () => {
    expect(345600 + 374400).toBe(720000);
    expect(720000 / q.industrial).toBeCloseTo(0.0657, 4);
  });
  it('custo médio por pessoa: R$ 152.533/ano = R$ 12.711/mês', () => {
    expect(2745600 / 18 / 12).toBeCloseTo(12711.11, 2);
  });
  it('um ano de OpEx até o destino de R$ 17,86 mi é 2,2 × os R$ 8,19 mi de CapEx', () => {
    expect(q.ateODestino / 8193162.87).toBeCloseTo(2.1794, 4);
  });
});
