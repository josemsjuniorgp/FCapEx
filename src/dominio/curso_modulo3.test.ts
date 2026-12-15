/**
 * Confere os números do Módulo 3 do curso (docs/curso/03-do-preco-ao-custo-total.md).
 * Se o motor mudar e algum destes números mudar, o texto do curso precisa ser revisto.
 */
import { describe, expect, it } from 'vitest';
import { bdiFinal, calcular, totais } from './calculo';
import { calcularCpu, precoNaMoeda, type Cpu } from './cpu';
import { escalationDaLinha, fatorDaTaxa } from './escalation';
import { itemVazio } from './pq';
import type { Bdi, Item, Parametros, Tributo } from './tipos';

const TRIB: Tributo[] = [
  { id: 'ii', nome: 'II', aliquota: 0, fornecimento: true, servico: false, nacional: false, importado: true },
  { id: 'ipi', nome: 'IPI', aliquota: 0, fornecimento: true, servico: false, nacional: true, importado: true },
  { id: 'pis', nome: 'PIS', aliquota: 0.0165, fornecimento: true, servico: true, nacional: true, importado: true },
  { id: 'cofins', nome: 'COFINS', aliquota: 0.076, fornecimento: true, servico: true, nacional: true, importado: true },
  { id: 'icms', nome: 'ICMS', aliquota: 0, fornecimento: true, servico: false, nacional: true, importado: true },
  { id: 'iss', nome: 'ISS', aliquota: 0.05, fornecimento: false, servico: true, nacional: true, importado: true },
  { id: 'irrf', nome: 'IRRF', aliquota: 0.15, fornecimento: false, servico: true, nacional: false, importado: true },
];
const BDI_OBRAS: Bdi = { id: 'bdi', nome: 'BDI Obras Civis', administracao: 0.03, seguros: 0.008, garantias: 0.005, riscos: 0.01, financeiras: 0.012, lucro: 0.074, extras: [] };
const P: Parametros = {
  cambio: { BRL: 1, USD: 5.2 }, tributos: TRIB, bdis: [BDI_OBRAS],
  fretes: [
    { id: 'fr3', tipo: 'nacional', nome: 'Rodoviário (3% do líquido)', local: 'SP', criterio: 'percentual', valor: 0.03, moeda: 'BRL' },
    { id: 'fr2', tipo: 'nacional', nome: 'Rodoviário (2% do líquido)', local: 'SP', criterio: 'percentual', valor: 0.02, moeda: 'BRL' },
    { id: 'frs', tipo: 'nacional', nome: 'Santos → obra', local: 'SP', criterio: 'valor', valor: 18500, moeda: 'BRL' },
    { id: 'fmc', tipo: 'internacional', nome: 'Marítimo China → Santos', local: 'China', criterio: 'valor', valor: 45000, moeda: 'USD' },
    { id: 'fmu', tipo: 'internacional', nome: 'Marítimo EUA → Santos', local: 'EUA', criterio: 'valor', valor: 8000, moeda: 'USD' },
  ],
};
type R = Record<'liq' | 'fnacv' | 'fintv' | 'bdiv' | 'base' | 'trib' | 'parc' | 'ger' | 'aliquota', number> & { chk: string };
const calc = (i: Item, p: Parametros) => calcular(i, p) as unknown as R;   // nos exemplos todas as linhas estão completas
const L = (o: Partial<Item>): Item => ({ ...itemVazio('x', 1), qtd: 1, moeda: 'BRL', tipo: 'F', orig: 'N', ...o });

describe('curso — módulo 3: exemplos da cadeia de cálculo', () => {
  it('correia transportadora (F, nacional): 240 m × R$ 4.200, frete 3% → R$ 1.144.066,12', () => {
    const r = calc(L({ qtd: 240, preco: 4200, fnac: 'fr3' }), P);
    expect(r.liq).toBeCloseTo(1008000, 2);
    expect(r.fnacv).toBeCloseTo(30240, 2);
    expect(r.base).toBeCloseTo(1038240, 2);
    expect(r.aliquota).toBeCloseTo(0.0925, 10);
    expect(r.parc).toBeCloseTo(1144066.12, 2);
    expect(r.trib).toBeCloseTo(105826.12, 2);
    expect(r.ger).toBeCloseTo(1144066.12, 2);
  });

  it('concreto (C, nacional): 620,5 m³ × R$ 1.150, BDI Obras Civis, provisão 5% → R$ 1.000.018,33', () => {
    const r = calc(L({ qtd: 620.5, preco: 1150, tipo: 'C', bdi: 'bdi', prov: 0.05 }), P);
    expect(bdiFinal(BDI_OBRAS)).toBeCloseTo(0.14449306, 8);
    expect(r.liq).toBeCloseTo(713575, 2);
    expect(r.bdiv).toBeCloseTo(103106.64, 2);
    expect(r.base).toBeCloseTo(816681.64, 2);
    expect(r.aliquota).toBeCloseTo(0.1425, 10);
    expect(r.parc).toBeCloseTo(952398.41, 2);
    expect(r.trib).toBeCloseTo(135716.77, 2);
    expect(r.ger).toBeCloseTo(1000018.33, 2);
    expect(r.ger - r.parc).toBeCloseTo(47619.92, 2);
  });

  it('britador (F, importado, US$): 1 × US$ 850.000, frete nacional R$ 18.500 + marítimo US$ 45.000 → R$ 5.148.760,33', () => {
    const r = calc(L({ qtd: 1, preco: 850000, moeda: 'USD', orig: 'I', fnac: 'frs', fint: 'fmc' }), P);
    expect(r.liq).toBeCloseTo(4420000, 2);
    expect(r.fnacv).toBeCloseTo(18500, 2);
    expect(r.fintv).toBeCloseTo(234000, 2);
    expect(r.base).toBeCloseTo(4672500, 2);
    expect(r.aliquota).toBeCloseTo(0.0925, 10);
    expect(r.ger).toBeCloseTo(5148760.33, 2);
  });
});

describe('curso — módulo 3: gabaritos dos exercícios', () => {
  it('exercício 1: dólar de 5,20 para 5,50 muda o valor líquido do britador em R$ 255.000 (+5,77%)', () => {
    expect(850000 * 5.2).toBeCloseTo(4420000, 2);
    expect(850000 * 5.5).toBeCloseTo(4675000, 2);
    expect(850000 * 0.3).toBeCloseTo(255000, 2);
    expect((255000 / 4420000) * 100).toBeCloseTo(5.769, 3);
    const P2: Parametros = { ...P, cambio: { ...P.cambio, USD: 5.5 } };
    const it = L({ qtd: 1, preco: 850000, moeda: 'USD', orig: 'I', fnac: 'frs', fint: 'fmc' });
    expect(calc(it, P2).liq).toBeCloseTo(4675000, 2);
    expect(calc(it, P2).fintv).toBeCloseTo(247500, 2);        // US$ 45.000 × 5,50
  });

  it('exercício 2: BDI de AC 4% + S 1% + G 0,5% + R 1% (+ parcela 0,5%), DF 1%, L 8% = 16,2% (aprox.)', () => {
    const b: Bdi = { id: 'b2', nome: 'Novo', administracao: 0.04, seguros: 0.01, garantias: 0.005, riscos: 0.01, financeiras: 0.01, lucro: 0.08, extras: [] };
    expect(bdiFinal(b)).toBeCloseTo(1.065 * 1.01 * 1.08 - 1, 12);
    expect(bdiFinal(b)).toBeCloseTo(0.161702, 6);
    expect(250000 * bdiFinal(b)).toBeCloseTo(40425.5, 2);
    const c: Bdi = { ...b, extras: [{ nome: 'Mobilização', pct: 0.01 }] };
    expect(bdiFinal(c)).toBeCloseTo(1.075 * 1.01 * 1.08 - 1, 12);
    expect(bdiFinal(c)).toBeCloseTo(0.172610, 6);
  });

  it('exercício 3: base R$ 100.000 com ISS + PIS + COFINS (14,25%): por dentro R$ 116.618,08; por fora R$ 114.250,00', () => {
    const dentro = 100000 / (1 - 0.1425), fora = 100000 * 1.1425;
    expect(dentro).toBeCloseTo(116618.08, 2);
    expect(fora).toBeCloseTo(114250, 2);
    expect(dentro - fora).toBeCloseTo(2368.08, 2);
    expect(((dentro - fora) / dentro) * 100).toBeCloseTo(2.0305, 3);
    expect(dentro * 0.1425).toBeCloseTo(16618.08, 2);              // tributos por dentro
    expect(dentro - dentro * 0.1425).toBeCloseTo(100000, 6);       // descontando os tributos, sobra a base
  });

  it('exercício 4: a mesma base de R$ 100.000 muda com a classificação: F/N 9,25% · C/N 14,25% · M/I 29,25%', () => {
    const base = { preco: 100000 };
    const f = calc(L({ ...base, tipo: 'F', orig: 'N' }), P), c = calc(L({ ...base, tipo: 'C', orig: 'N' }), P), m = calc(L({ ...base, tipo: 'M', orig: 'I' }), P);
    expect(f.aliquota).toBeCloseTo(0.0925, 10);
    expect(c.aliquota).toBeCloseTo(0.1425, 10);
    expect(m.aliquota).toBeCloseTo(0.2925, 10);
    expect(f.ger).toBeCloseTo(110192.84, 2);
    expect(c.ger).toBeCloseTo(116618.08, 2);
    expect(m.ger).toBeCloseTo(141342.76, 2);
    expect(m.ger - f.ger).toBeCloseTo(31149.92, 2);
  });

  it('exercício 5: quadros elétricos (6 un × US$ 12.500, F importado, frete 2% + marítimo US$ 8.000, provisão 3%) → R$ 498.712,95', () => {
    const r = calc(L({ qtd: 6, preco: 12500, moeda: 'USD', orig: 'I', fnac: 'fr2', fint: 'fmu', prov: 0.03 }), P);
    expect(r.liq).toBeCloseTo(390000, 2);
    expect(r.fnacv).toBeCloseTo(7800, 2);
    expect(r.fintv).toBeCloseTo(41600, 2);
    expect(r.base).toBeCloseTo(439400, 2);
    expect(r.parc).toBeCloseTo(484187.33, 2);
    expect(r.trib).toBeCloseTo(44787.33, 2);
    expect(r.ger).toBeCloseTo(498712.95, 2);
    expect(r.ger - r.parc).toBeCloseTo(14525.62, 2);
  });

  it('exercício 6: reduzir o ISS de 5% para 3% no concreto (14,25% → 12,25%)', () => {
    const P3: Parametros = { ...P, tributos: TRIB.map(t => (t.id === 'iss' ? { ...t, aliquota: 0.03 } : t)) };
    const it = L({ qtd: 620.5, preco: 1150, tipo: 'C', bdi: 'bdi', prov: 0.05 });
    const antes = calc(it, P), depois = calc(it, P3);
    expect(depois.aliquota).toBeCloseTo(0.1225, 10);
    expect(depois.parc).toBeCloseTo(930691.33, 2);
    expect(depois.ger).toBeCloseTo(977225.89, 2);
    expect(antes.ger - depois.ger).toBeCloseTo(22792.44, 2)
    expect(((antes.ger - depois.ger) / antes.ger) * 100).toBeCloseTo(2.279, 3)
    expect(depois.trib).toBeCloseTo(114009.69, 2);
  });

  it('exercício 7: BDI não incide sobre o frete (concreto com frete 3%: BDI continua sendo 14,4493% do líquido)', () => {
    const r = calc(L({ qtd: 620.5, preco: 1150, tipo: 'C', bdi: 'bdi', fnac: 'fr3' }), P);
    expect(r.bdiv).toBeCloseTo(713575 * 0.14449306, 2);
    expect(r.fnacv).toBeCloseTo(21407.25, 2);
    // se o BDI incidisse sobre líquido + frete, o BDI seria maior
    expect((713575 + 21407.25) * 0.14449306).toBeGreaterThan(r.bdiv);
    expect((713575 + 21407.25) * 0.14449306 - r.bdiv).toBeCloseTo(3093.2, 1);
  });

  it('alíquotas somando 100% ou mais = erro', () => {
    const P4: Parametros = { ...P, tributos: [...TRIB, { id: 'x', nome: 'X', aliquota: 0.95, fornecimento: true, servico: true, nacional: true, importado: true }] };
    expect(calc(L({ preco: 1000 }), P4).chk).toBe('ERRO');
  });
});

describe('curso — módulo 3: escalation (seção 8 e exercícios 9 a 11)', () => {
  const PE: Parametros = { ...P, escalations: [
    { id: 'civ', nome: 'Obras civis', taxa: 0.05, observacao: '' },
    { id: 'eqp', nome: 'Equipamentos', taxa: 0.08, observacao: '' },
    { id: 'eq4', nome: 'Equipamentos 4%', taxa: 0.04, observacao: '' },
  ] };
  const concreto = (o: Partial<Item> = {}) => L({ qtd: 620.5, preco: 1150, tipo: 'C', bdi: 'bdi', prov: 0.05, esc: 'civ', dbase: '2026-01-01', dgasto: '2030-01-01', ...o });
  const correia = () => L({ qtd: 240, preco: 4200, fnac: 'fr3', esc: 'eqp', dbase: '2026-01-01', dgasto: '2030-01-01' });
  type E = ReturnType<typeof calcular>;
  const ce = (i: Item): E => calcular(i, PE);

  it('exemplo 1: concreto, 5% a.a. por 4 anos → escalation R$ 215.510,20 e total R$ 1.215.528,53', () => {
    const r = ce(concreto());
    expect(r.fesc).toBeCloseTo(1.215506, 6);
    expect(r.escv).toBeCloseTo(215510.20, 2);
    expect(r.totesc).toBeCloseTo(1215528.53, 2);
  });
  it('exemplo 2: correia, 8% a.a. por 4 anos → escalation R$ 412.423,20 e total R$ 1.556.489,32; Mapa: 627.933,40 e 2.772.017,85', () => {
    const r = ce(correia());
    expect(r.fesc).toBeCloseTo(1.360489, 6);
    expect(r.escv).toBeCloseTo(412423.20, 2);
    expect(r.totesc).toBeCloseTo(1556489.32, 2);
    const t = totais([concreto(), { ...correia(), id: 'y', seq: 2 }], PE);
    expect(t.ger).toBeCloseTo(2144084.45, 2);
    expect(t.escv).toBeCloseTo(627933.40, 2);
    expect(t.escv / t.ger).toBeCloseTo(0.2929, 4);
    expect(t.totesc).toBeCloseTo(2772017.85, 2);
  });
  it('exercício 9: britador, 4% a.a. por 4 anos → fator 1,169859; escalation R$ 874.561,02; total R$ 6.023.321,35', () => {
    const r = ce(L({ qtd: 1, preco: 850000, moeda: 'USD', orig: 'I', fnac: 'frs', fint: 'fmc', esc: 'eq4', dbase: '2026-01-01', dgasto: '2030-01-01' }));
    expect(r.fesc).toBeCloseTo(1.169859, 6);
    expect(r.escv).toBeCloseTo(874561.02, 2);
    expect(r.totesc).toBeCloseTo(6023321.35, 2);
  });
  it('exercício 10: 8 anos → 477.464,20 (reajuste composto); gasto antes da base = 0; sem data = não calcula', () => {
    const a = ce(concreto({ dgasto: '2034-01-01' }));
    expect(a.fesc).toBeCloseTo(1.477455, 6);
    expect(a.escv).toBeCloseTo(477464.20, 2);
    expect(a.totesc).toBeCloseTo(1477482.53, 2);
    expect(a.escv!).toBeGreaterThan(2 * 215510.20);
    const b = ce(concreto({ dgasto: '2025-01-01' }));
    expect(b.fesc).toBe(1);
    expect(b.escv).toBeCloseTo(0, 6);
    const c = ce(concreto({ dgasto: null }));
    expect(c.escv).toBeNull();
    expect(c.chk).toBe('OK');
    expect(c.totesc).toBeCloseTo(1000018.33, 2);
  });
  it('autoavaliação 9: 6% a.a. por 3 anos = 1,191016', () => {
    expect(Math.pow(1.06, 3)).toBeCloseTo(1.191016, 6);
  });
});


describe('curso — módulo 3: taxa por ano, câmbio por ano e CPU (seções 8 e 9, exercícios 12 e 13)', () => {
  const GER_CONCRETO = 1000018.33;
  it('taxa por ano: 6% em 2026 e 4% em 2027, de 01/01/2026 a 01/01/2028 → fator 1,102326; escalation R$ 102.328,32', () => {
    const f = fatorDaTaxa({ id: 't', nome: 'Civil', taxa: 0.05, observacao: '', porAno: { '2026': 0.06, '2027': 0.04 } }, '2026-01-01', '2028-01-01')!;
    expect(f).toBeCloseTo(1.102326, 6);
    expect(GER_CONCRETO * (f - 1)).toBeCloseTo(102328.32, 1);
    expect(GER_CONCRETO * f).toBeCloseTo(1102346.65, 1);
    // com a taxa única de 5% o fator seria 1,05² = 1,1025: a curva por ano muda o resultado
    expect(fatorDaTaxa({ id: 't', nome: 'Civil', taxa: 0.05, observacao: '' }, '2026-01-01', '2028-01-01')!).toBeCloseTo(1.1024, 4);
    expect(GER_CONCRETO * (fatorDaTaxa({ id: 't', nome: 'Civil', taxa: 0.05, observacao: '' }, '2026-01-01', '2028-01-01')! - 1)).toBeCloseTo(102428, 0);
  });
  it('índice mensal: três meses de 0,45% depois do mês da data-base → fator 1,013560 (o dia não conta)', () => {
    const serie = { '2026-02': 0.0045, '2026-03': 0.0045, '2026-04': 0.0045 };
    const f = fatorDaTaxa({ id: 'i', nome: 'INCC', taxa: 0.05, observacao: '', serie }, '2026-01-20', '2026-04-05')!;
    expect(f).toBeCloseTo(Math.pow(1.0045, 3), 10);
    expect(f).toBeCloseTo(1.013561, 6);
  });
  it('câmbio por ano: britador com 4% a.a. por 4 anos e dólar de R$ 5,20 → R$ 5,80 em 2030: efeito cambial R$ 694.998,62', () => {
    const PC: Parametros = { ...P, cambioPorAno: { USD: { '2030': 5.8 } }, escalations: [{ id: 'eq4', nome: 'Equipamentos 4%', taxa: 0.04, observacao: '' }] };
    const r = calcular(L({ qtd: 1, preco: 850000, moeda: 'USD', orig: 'I', fnac: 'frs', fint: 'fmc', esc: 'eq4', dbase: '2026-01-01', dgasto: '2030-01-01' }), PC) as unknown as { ger: number; escv: number; fcamb: number; camv: number; totesc: number };
    expect(r.escv).toBeCloseTo(874561.02, 2);
    expect(r.fcamb).toBeCloseTo(5.8 / 5.2, 10);
    expect(r.camv).toBeCloseTo(694998.62, 2);
    expect(r.totesc).toBeCloseTo(5148760.33 + 874561.02 + 694998.62, 1);
  });
  const CPU_ALV: Cpu = { id: 'c', nome: 'Alvenaria de bloco de concreto', unidade: 'm²', observacao: '', insumos: [
    { id: 'bl', ordem: 1, tipo: 'material', descricao: 'Bloco de concreto', unidade: 'un', coef: 12.5, preco: 3.2, moeda: 'BRL', perda: 0.05, fonte: '' },
    { id: 'ar', ordem: 2, tipo: 'material', descricao: 'Argamassa de assentamento', unidade: 'm³', coef: 0.03, preco: 450, moeda: 'BRL', perda: 0.1, fonte: '' },
    { id: 'pe', ordem: 3, tipo: 'mao_de_obra', descricao: 'Pedreiro', unidade: 'h', coef: 0.9, preco: 38, moeda: 'BRL', perda: 0, fonte: '' },
    { id: 'se', ordem: 4, tipo: 'mao_de_obra', descricao: 'Servente', unidade: 'h', coef: 0.9, preco: 24, moeda: 'BRL', perda: 0, fonte: '' },
  ] };
  it('CPU da alvenaria: bloco 42,00 + argamassa 14,85 + pedreiro 34,20 + servente 21,60 = R$ 112,65 por m²; 850 m² = R$ 95.752,50', () => {
    const r = calcularCpu(CPU_ALV, { BRL: 1 });
    expect(r.problemas).toEqual([]);
    expect(r.porInsumo.bl).toBeCloseTo(42, 6);
    expect(r.porInsumo.ar).toBeCloseTo(14.85, 6);
    expect(r.porInsumo.pe).toBeCloseTo(34.2, 6);
    expect(r.porInsumo.se).toBeCloseTo(21.6, 6);
    expect(r.total).toBeCloseTo(112.65, 6);
    expect(r.porTipo.material).toBeCloseTo(56.85, 6);
    expect(r.porTipo.mao_de_obra).toBeCloseTo(55.8, 6);
    expect(precoNaMoeda(r.total, 'BRL', { BRL: 1 })).toBeCloseTo(112.65, 6);
    expect(850 * 112.65).toBeCloseTo(95752.5, 6);
  });
  it('escalation por insumo: material a 4% e mão de obra a 8% por 3 anos → média dos fatores ponderada pelo custo de cada insumo (≈ 1,1917)', () => {
    const taxas = [
      { id: 'mat', nome: 'Materiais 4%', taxa: 0.04, observacao: '' },
      { id: 'mo', nome: 'Mão de obra 8%', taxa: 0.08, observacao: '' },
    ];
    const cpu: Cpu = { ...CPU_ALV, insumos: CPU_ALV.insumos.map(i => ({ ...i, esc: i.tipo === 'material' ? 'mat' : 'mo' })) };
    const e = escalationDaLinha({ esc: 'mat', dbase: '2026-01-01', dgasto: '2029-01-01', cpu: 'c' }, taxas, null, { cpus: [cpu], cambio: { BRL: 1 } });
    const anos = 1096 / 365.25;   // 01/01/2026 a 01/01/2029 (2028 é bissexto)
    const esperado = (56.85 * Math.pow(1.04, anos) + 55.8 * Math.pow(1.08, anos)) / 112.65;
    expect(e.fator).toBeCloseTo(esperado, 9);
    expect(e.fator!).toBeGreaterThan(Math.pow(1.04, 3));      // acima do que o material sozinho daria
    expect(e.fator!).toBeLessThan(Math.pow(1.08, 3));         // abaixo do que a mão de obra sozinha daria
    expect(e.fator!).toBeCloseTo(1.1917, 3);
  });
  it('exercício 12: reboco 0,025 m³ de argamassa (10% de perda) + pedreiro 0,6 h + servente 0,6 h → R$ 49,575 por m²; 400 m² = R$ 19.830,00', () => {
    const cpu: Cpu = { id: 'r', nome: 'Reboco', unidade: 'm²', observacao: '', insumos: [
      { id: 'a', ordem: 1, tipo: 'material', descricao: 'Argamassa', unidade: 'm³', coef: 0.025, preco: 450, moeda: 'BRL', perda: 0.1, fonte: '' },
      { id: 'p', ordem: 2, tipo: 'mao_de_obra', descricao: 'Pedreiro', unidade: 'h', coef: 0.6, preco: 38, moeda: 'BRL', perda: 0, fonte: '' },
      { id: 's', ordem: 3, tipo: 'mao_de_obra', descricao: 'Servente', unidade: 'h', coef: 0.6, preco: 24, moeda: 'BRL', perda: 0, fonte: '' },
    ] };
    const r = calcularCpu(cpu, { BRL: 1 });
    expect(r.total).toBeCloseTo(49.575, 6);
    expect(400 * r.total!).toBeCloseTo(19830, 6);
  });
});
