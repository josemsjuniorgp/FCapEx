/**
 * Confere os números do Módulo 6 do curso (docs/curso/06-planejamento-e-cronograma.md).
 * Rede de exercício: A(120) → B(200) e C(90); D(240) espera B e C; E(60) espera D. Partida em 01/07/2027.
 * A Planta de Britagem (530 dias) é a do manual, capítulo 14.
 */
import { describe, expect, it } from 'vitest';
import {
  calcularCronograma, criaCiclo, desembolsoPorAno, emMeses, fracaoTransicaoDe, resumoParaEstudo, somarDias, diasEntre,
  type DepCrono, type ItemCrono,
} from './cronograma';

let pos = 0;
const A = (id: string, duracao: number, custo = 0): ItemCrono => ({
  id, posicao: ++pos, nivel: 1, tipo: 'atividade', nome: id, duracao, custoModo: custo ? 'valor' : 'nenhum', custoValor: custo || null, mapaId: null, area: '', pct: 1,
});
const D = (atividade: string, predecessora: string, defasagem = 0): DepCrono => ({ id: atividade + '<' + predecessora, atividade, predecessora, defasagem });
const base = () => [A('A', 120, 600000), A('B', 200, 3200000), A('C', 90, 900000), A('D', 240, 4800000), A('E', 60, 500000)];
const deps = [D('B', 'A'), D('C', 'A'), D('D', 'B'), D('D', 'C'), D('E', 'D')];
const com = (mud: Record<string, Partial<ItemCrono>>) => base().map(i => ({ ...i, ...(mud[i.id] ?? {}) }));
const L = (r: ReturnType<typeof calcularCronograma>, id: string) => r.linhas.get(id)!;
const NAO_AREAS = {};

describe('curso — módulo 6: caminho crítico e folga (ida e volta)', () => {
  const r = calcularCronograma(base(), deps);
  it('prazo total: 620 dias (A → B → D → E = 120 + 200 + 240 + 60); 20,4 meses', () => {
    expect(r.ciclo).toBe(false);
    expect(r.total).toBe(620);
    expect(emMeses(620)).toBeCloseTo(20.37, 2);
  });
  it('ida (mais cedo): A 0–120 · B 120–320 · C 120–210 · D 320–560 · E 560–620', () => {
    expect([L(r, 'A').es, L(r, 'A').ef]).toEqual([0, 120]);
    expect([L(r, 'B').es, L(r, 'B').ef]).toEqual([120, 320]);
    expect([L(r, 'C').es, L(r, 'C').ef]).toEqual([120, 210]);
    expect([L(r, 'D').es, L(r, 'D').ef]).toEqual([320, 560]);   // D espera a mais lenta das predecessoras (B, no dia 320)
    expect([L(r, 'E').es, L(r, 'E').ef]).toEqual([560, 620]);
  });
  it('volta (mais tarde): C pode começar até o dia 230 e terminar até o 320; folga de 110 dias', () => {
    expect([L(r, 'C').ls, L(r, 'C').lf]).toEqual([230, 320]);
    expect(L(r, 'C').folga).toBe(110);
    expect(320 - 210).toBe(110);
  });
  it('críticas: A, B, D e E (folga zero); C não é crítica', () => {
    expect(['A', 'B', 'D', 'E'].map(i => L(r, i).folga)).toEqual([0, 0, 0, 0]);
    expect(['A', 'B', 'D', 'E'].every(i => L(r, i).critico)).toBe(true);
    expect(L(r, 'C').critico).toBe(false);
    expect(r.nCriticas).toBe(4);
  });
  it('atrasar C em até 110 dias não mexe no prazo; com 111 dias o prazo sobe 1 dia', () => {
    expect(calcularCronograma(com({ C: { duracao: 90 + 110 } }), deps).total).toBe(620);
    expect(calcularCronograma(com({ C: { duracao: 90 + 111 } }), deps).total).toBe(621);
  });
  it('atrasar C em 130 dias: prazo +20 (630 → 640), C vira crítica e B ganha folga de 20', () => {
    const x = calcularCronograma(com({ C: { duracao: 90 + 130 } }), deps);
    expect(x.total).toBe(640);
    expect(L(x, 'C').critico).toBe(true);
    expect(L(x, 'B').folga).toBe(20);
    expect(L(x, 'B').critico).toBe(false);
    expect(x.nCriticas).toBe(4);       // A, C, D, E
  });
  it('atrasar um item crítico (B) em 30 dias atrasa o prazo em 30 dias', () => {
    expect(calcularCronograma(com({ B: { duracao: 230 } }), deps).total).toBe(650);
  });
  it('acelerar B em 30 dias adianta o prazo em 30 dias (C ainda tem folga: 80 dias)', () => {
    const x = calcularCronograma(com({ B: { duracao: 170 } }), deps);
    expect(x.total).toBe(590);
    expect(L(x, 'C').folga).toBe(80);
  });
  it('acelerar B em 120 dias adianta só 110: C passa a ser a crítica e o ganho para por aí', () => {
    const x = calcularCronograma(com({ B: { duracao: 80 } }), deps);
    expect(x.total).toBe(510);
    expect(L(x, 'C').critico).toBe(true);
    expect(L(x, 'B').folga).toBe(10);
    expect(620 - 510).toBe(110);
  });
  it('defasagem de +30 dias entre D e E: o prazo sobe 30 dias (650) e a defasagem negativa antecipa', () => {
    expect(calcularCronograma(base(), deps.map(d => (d.atividade === 'E' ? { ...d, defasagem: 30 } : d))).total).toBe(650);
    expect(calcularCronograma(base(), deps.map(d => (d.atividade === 'E' ? { ...d, defasagem: -20 } : d))).total).toBe(600);
  });
  it('somar as durações dá 710 dias, mas a obra dura 620: a diferença é o caminho que corre em paralelo (C, 90 dias)', () => {
    expect(120 + 200 + 90 + 240 + 60).toBe(710);
    expect(710 - 620).toBe(90);
  });
  it('dependência em círculo é recusada', () => {
    expect(criaCiclo(deps, 'A', 'E')).toBe(true);
    expect(criaCiclo(deps, 'E', 'A')).toBe(false);
    expect(calcularCronograma(base(), [...deps, D('A', 'E')]).ciclo).toBe(true);
  });
});

describe('curso — módulo 6: gabarito dos exercícios', () => {
  it('ex. 2a: C com +120 dias (210) termina no dia 330, 10 dias depois de B: prazo 630', () => {
    const x = calcularCronograma(com({ C: { duracao: 210 } }), deps);
    expect(L(x, 'C').ef).toBe(330);
    expect(x.total).toBe(630);
  });
  it('ex. 3c: reduzir C em 50 dias não muda o prazo (620) e a folga de C vai de 110 a 160', () => {
    const x = calcularCronograma(com({ C: { duracao: 40 } }), deps);
    expect(x.total).toBe(620);
    expect(L(x, 'C').folga).toBe(160);
  });
  it('ex. 4: defasagem +30 entre D e E: E começa em 590; −20: E começa em 540', () => {
    const x = calcularCronograma(base(), deps.map(d => (d.atividade === 'E' ? { ...d, defasagem: 30 } : d)));
    const y = calcularCronograma(base(), deps.map(d => (d.atividade === 'E' ? { ...d, defasagem: -20 } : d)));
    expect([L(x, 'E').es, L(x, 'E').ef]).toEqual([590, 650]);
    expect([L(y, 'E').es, L(y, 'E').ef]).toEqual([540, 600]);
  });
});

describe('curso — módulo 6: datas', () => {
  it('partida 01/07/2027 + 620 dias = 12/03/2029 (início da operação)', () => {
    expect(somarDias('2027-07-01', 620)).toBe('2029-03-12');
    expect(diasEntre('2027-07-01', '2029-03-12')).toBe(620);
  });
  it('B começa em 29/10/2027 e D em 16/05/2028', () => {
    expect(somarDias('2027-07-01', 120)).toBe('2027-10-29');
    expect(somarDias('2027-07-01', 320)).toBe('2028-05-16');
  });
  it('os anos de obra são janelas de 365 dias: o dia 365 cai em 30/06/2028', () => {
    expect(somarDias('2027-07-01', 365)).toBe('2028-06-30');
  });
});

describe('curso — módulo 6: desembolso por ano de obra', () => {
  const itens = base();
  const r = calcularCronograma(itens, deps);
  const d = desembolsoPorAno(itens, r, NAO_AREAS);
  it('custo total R$ 10.000.000; 2 anos de obra', () => {
    expect(d.total).toBe(10000000);
    expect(d.anosObra).toBe(2);
  });
  it('ano 1 (dias 0 a 364): R$ 5.600.000 (56%); ano 2: R$ 4.400.000 (44%)', () => {
    expect(d.anos[0]).toBeCloseTo(5600000, 2);
    expect(d.anos[1]).toBeCloseTo(4400000, 2);
    expect(d.fracoes[0]).toBeCloseTo(0.56, 10);
    expect(d.fracoes[1]).toBeCloseTo(0.44, 10);
  });
  it('conta à mão: A 600.000 + B 3.200.000 + C 900.000 + parte de D (45 de 240 dias no ano 1 = 900.000) = 5.600.000', () => {
    expect(600000 + 3200000 + 900000 + 4800000 * 45 / 240).toBe(5600000);
    expect(365 - 320).toBe(45);
    expect(4800000 * 195 / 240 + 500000).toBe(4400000);
  });
  it('se B demorar 60 dias a mais (260 dias), D só começa no dia 380: o ano 1 recebe 45,2% em vez de 56% e o prazo vai a 680 dias', () => {
    const it2 = com({ B: { duracao: 260 } });                      // B 120–380; D 380–620; E 620–680
    const r2 = calcularCronograma(it2, deps);
    expect(r2.total).toBe(680);
    const d2 = desembolsoPorAno(it2, r2, NAO_AREAS);
    expect(d2.anos[0]).toBeCloseTo(600000 + 3200000 * 245 / 260 + 900000, 2);     // A + B (245 de 260 dias no ano 1) + C
    expect(d2.anos[0]).toBeCloseTo(4515384.62, 2);
    expect(d2.fracoes[0]).toBeCloseTo(0.4515, 4);
  });
  it('desembolso uniforme dentro da atividade: B (200 dias, R$ 3,2 mi) custa R$ 16.000 por dia', () => {
    expect(3200000 / 200).toBe(16000);
  });
});

describe('curso — módulo 6: ano de transição', () => {
  it('620 dias = 1 ano + 255 dias de obra no ano 2; a operação ocupa 110 dias do ano 2 = 30,1%', () => {
    expect(620 - 365).toBe(255);
    expect(365 - 255).toBe(110);
    expect(fracaoTransicaoDe(620)).toBeCloseTo(110 / 365, 12);
    expect(fracaoTransicaoDe(620)).toBeCloseTo(0.3014, 4);
  });
  it('530 dias (Planta de Britagem): 54,8% · 400 dias: 90,4% · 365 e 730 dias: sem transição · 100 dias: 1 ano de obra, 73,6%', () => {
    expect(fracaoTransicaoDe(530)).toBeCloseTo(0.5479, 4);
    expect(fracaoTransicaoDe(400)).toBeCloseTo(0.9041, 4);
    expect(fracaoTransicaoDe(365)).toBe(0);
    expect(fracaoTransicaoDe(730)).toBe(0);
    expect(fracaoTransicaoDe(100)).toBeCloseTo(0.7260, 4);
  });
  it('anos de obra = dias ÷ 365 arredondado para cima (620 → 2 · 730 → 2 · 731 → 3 · 365 → 1)', () => {
    const anos = (dias: number) => desembolsoPorAno([A('X', dias, 100)], calcularCronograma([A('X', dias, 100)], []), NAO_AREAS).anosObra;
    expect([620, 730, 731, 365, 366, 100].map(anos)).toEqual([2, 2, 3, 1, 2, 1]);
  });
  it('receita do ano de transição: com R$ 20 milhões/ano em operação plena, o ano 2 rende R$ 6,03 milhões', () => {
    expect(20000000 * fracaoTransicaoDe(620)).toBeCloseTo(6027397.26, 2);
  });
  it('o resumo para o estudo herda anos de obra, ano 1 e fração de transição', () => {
    const s = resumoParaEstudo(base(), deps, NAO_AREAS, '2027-07-01')!;
    expect(s.anosObra).toBe(2);
    expect(s.anoBase).toBe(2027);
    expect(s.totalDias).toBe(620);
    expect(s.fracaoTransicao).toBeCloseTo(0.3014, 4);
    expect(s.custoTotal).toBe(10000000);
  });
  it('o desembolso por ano-calendário (partida em 01/07/2027) soma os R$ 10 mi e cobre 2027, 2028 e 2029', () => {
    const s = resumoParaEstudo(base(), deps, NAO_AREAS, '2027-07-01')!;
    const total = Object.values(s.calendario).reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(10000000, 2);
    expect(Object.keys(s.calendario).map(Number)).toEqual([2027, 2028, 2029]);
  });
});

describe('curso — módulo 6: um mesmo prazo, dois cronogramas', () => {
  it('partida em março ou em julho não muda a duração (620 dias), só o ano-calendário', () => {
    const a = resumoParaEstudo(base(), deps, NAO_AREAS, '2027-03-01')!, b = resumoParaEstudo(base(), deps, NAO_AREAS, '2027-07-01')!;
    expect(a.totalDias).toBe(b.totalDias);
    expect(somarDias('2027-03-01', 620)).toBe('2028-11-10');
  });
});
