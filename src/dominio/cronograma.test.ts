import { describe, expect, it } from 'vitest';
import {
  calcularCronograma, capexPorAnoCalendario, criaCiclo, custoDoItem, dataBr, desembolsoPorAno, desembolsoPorAnoCalendario, estrutura, fracaoTransicaoDe,
  gastoPorArea, nivelMaximo, resumoParaEstudo, somarDias,
  type AreasDosMapas, type DepCrono, type ItemCrono,
} from './cronograma';

let pos = 0;
const I = (id: string, nivel: number, tipo: ItemCrono['tipo'], nome: string, duracao = 0, extra: Partial<ItemCrono> = {}): ItemCrono => ({
  id, posicao: ++pos, nivel, tipo, nome, duracao, custoModo: 'nenhum', custoValor: null, mapaId: null, area: '', pct: 1, ...extra,
});
const D = (atividade: string, predecessora: string, defasagem = 0): DepCrono => ({ id: atividade + '<' + predecessora, atividade, predecessora, defasagem });
const v = (n: number): Partial<ItemCrono> => ({ custoModo: 'valor', custoValor: n });

// o mesmo exemplo do modelo visual (planta com engenharia, suprimentos, obras civis, montagem e comissionamento)
const itens: ItemCrono[] = [
  I('R', 1, 'pacote', 'Planta Nova'),
  I('eng', 2, 'pacote', 'Engenharia'), I('b', 3, 'atividade', 'Projeto básico', 60, v(1.2e6)), I('x', 3, 'atividade', 'Projeto executivo', 90, v(2.8e6)),
  I('sup', 2, 'pacote', 'Suprimentos'), I('lic', 3, 'atividade', 'Licitação', 45, v(0.2e6)), I('fab', 3, 'atividade', 'Fabricação', 180, v(17e6)), I('tr', 3, 'atividade', 'Transporte', 30, v(1.8e6)),
  I('civ', 2, 'pacote', 'Obras civis'), I('terra', 3, 'atividade', 'Terraplenagem', 60, v(2.5e6)), I('fund', 3, 'atividade', 'Fundações', 75, v(3.6e6)), I('estr', 3, 'atividade', 'Estruturas', 120, v(6.4e6)),
  I('mon', 2, 'pacote', 'Montagem'), I('em', 3, 'atividade', 'Montagem eletromecânica', 150, v(8.5e6)), I('ia', 3, 'atividade', 'Instrumentação', 60, v(2e6)),
  I('com', 2, 'pacote', 'Comissionamento'), I('cf', 3, 'atividade', 'Comissionamento a frio', 30, v(1.2e6)), I('st', 3, 'atividade', 'Partida', 20, v(0.8e6)), I('op', 3, 'marco', 'Início da operação'),
];
const deps: DepCrono[] = [
  D('x', 'b'), D('lic', 'b'), D('fab', 'lic'), D('tr', 'fab'), D('terra', 'b', 15), D('fund', 'terra'), D('fund', 'x'), D('estr', 'fund'),
  D('em', 'estr'), D('em', 'tr'), D('ia', 'em'), D('cf', 'ia'), D('st', 'cf'), D('op', 'st'),
];

describe('EAP', () => {
  const e = estrutura(itens);
  it('numera pacotes, atividades e marcos', () => {
    expect(e.codigo.get('R')).toBe('1');
    expect(e.codigo.get('eng')).toBe('1.1');
    expect(e.codigo.get('x')).toBe('1.1.2');
    expect(e.codigo.get('civ')).toBe('1.3');
    expect(e.codigo.get('fund')).toBe('1.3.2');
    expect(e.codigo.get('op')).toBe('1.5.3');
  });
  it('acha o pai e os descendentes de cada pacote', () => {
    expect(e.pai.get('fund')).toBe('civ');
    expect(e.pai.get('civ')).toBe('R');
    expect(e.pai.get('R')).toBeNull();
    expect(e.filhos.get('civ')).toEqual(['terra', 'fund', 'estr']);
    expect(e.filhos.get('R')!.length).toBe(18);
  });
  it('limita o nível de uma linha ao do pacote acima (+1) ou ao da atividade acima', () => {
    const o = e.ordem;
    expect(nivelMaximo(o, 0)).toBe(1);
    expect(nivelMaximo(o, 1)).toBe(2);   // logo após o pacote "Planta Nova" (nível 1)
    expect(nivelMaximo(o, 2)).toBe(3);   // logo após o pacote "Engenharia" (nível 2)
    expect(nivelMaximo(o, 3)).toBe(3);   // após a atividade "Projeto básico" (nível 3): no máximo o mesmo nível
  });
});

describe('caminho crítico (CPM)', () => {
  const r = calcularCronograma(itens, deps);
  it('duração total, datas mais cedo e atividades críticas do exemplo', () => {
    expect(r.ciclo).toBe(false);
    expect(r.total).toBe(605);
    expect(r.nCriticas).toBe(8);
    const l = (id: string) => r.linhas.get(id)!;
    expect([l('b').es, l('b').ef]).toEqual([0, 60]);
    expect([l('fund').es, l('fund').ef]).toEqual([150, 225]);     // espera o projeto executivo (150), não a terraplenagem (135)
    expect([l('em').es, l('em').ef]).toEqual([345, 495]);
    expect(l('op').es).toBe(605);
    for (const c of ['b', 'x', 'fund', 'estr', 'em', 'ia', 'cf', 'st', 'op']) expect(l(c).critico).toBe(true);
  });
  it('folgas das atividades fora do caminho crítico', () => {
    const l = (id: string) => r.linhas.get(id)!;
    expect(l('terra').folga).toBe(15);
    expect([l('lic').folga, l('fab').folga, l('tr').folga]).toEqual([30, 30, 30]);
    expect(l('terra').critico).toBe(false);
  });
  it('pacote resume o período e a criticidade dos descendentes', () => {
    const p = r.linhas.get('civ')!;
    expect([p.es, p.ef]).toEqual([75, 345 + 0]);
    expect(p.critico).toBe(true);
    expect(r.linhas.get('R')!.ef).toBe(605);
  });
  it('defasagem positiva atrasa e negativa adianta (início nunca antes do dia 0)', () => {
    const a = [I('p', 1, 'atividade', 'A', 10), I('q', 1, 'atividade', 'B', 5)];
    expect(calcularCronograma(a, [D('q', 'p', 4)]).linhas.get('q')!.es).toBe(14);
    expect(calcularCronograma(a, [D('q', 'p', -3)]).linhas.get('q')!.es).toBe(7);
    expect(calcularCronograma(a, [D('q', 'p', -30)]).linhas.get('q')!.es).toBe(0);
  });
  it('sem dependências: todas começam no dia 0; só a mais longa é crítica', () => {
    const a = [I('p', 1, 'atividade', 'A', 10), I('q', 1, 'atividade', 'B', 5)];
    const x = calcularCronograma(a, []);
    expect(x.total).toBe(10);
    expect([x.linhas.get('p')!.critico, x.linhas.get('q')!.critico, x.linhas.get('q')!.folga]).toEqual([true, false, 5]);
  });
  it('dependência em círculo é detectada', () => {
    const a = [I('p', 1, 'atividade', 'A', 10), I('q', 1, 'atividade', 'B', 5)];
    expect(calcularCronograma(a, [D('q', 'p'), D('p', 'q')]).ciclo).toBe(true);
  });
  it('cronograma vazio', () => {
    expect(calcularCronograma([], [])).toMatchObject({ total: 0, ciclo: false, nCriticas: 0 });
  });
  it('criaCiclo avisa antes de gravar', () => {
    expect(criaCiclo(deps, 'b', 'op')).toBe(true);        // projeto básico depender do início da operação fecharia o ciclo
    expect(criaCiclo(deps, 'op', 'b')).toBe(false);
    expect(criaCiclo(deps, 'b', 'b')).toBe(true);
  });
});

describe('desembolso do CapEx', () => {
  const r = calcularCronograma(itens, deps);
  const d = desembolsoPorAno(itens, r, {});
  it('48 milhões em 2 anos de obra (605 dias): 76% / 24%', () => {
    expect(d.total).toBeCloseTo(48e6, 0);
    expect(d.anosObra).toBe(2);
    expect(d.anos.length).toBe(2);
    expect(d.anos[0] / 1e6).toBeCloseTo(36.633, 2);
    expect(d.fracoes[0]).toBeCloseTo(0.7632, 3);
    expect(d.fracoes.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 10);
  });
  it('atividade que atravessa a virada do ano divide o custo pelos dias de cada ano', () => {
    const a = [I('p', 1, 'atividade', 'A', 100, v(1000))];
    const x = desembolsoPorAno(a, calcularCronograma(a, []), {});
    expect(x.anos).toEqual([1000]);
    const b = [I('s', 1, 'atividade', 'Espera', 300), I('p', 1, 'atividade', 'A', 100, v(1000))];
    const y = desembolsoPorAno(b, calcularCronograma(b, [D('p', 's', 0)]), {});   // dias 300–400: 65 no ano 1 e 35 no ano 2
    expect(y.anos[0]).toBeCloseTo(650, 6);
    expect(y.anos[1]).toBeCloseTo(350, 6);
    expect(y.anosObra).toBe(2);
  });
  it('momento médio do gasto em cada ano de obra (anos desde a partida)', () => {
    const a = [I('s', 1, 'atividade', 'Espera', 300), I('p', 1, 'atividade', 'A', 100, v(1000))];
    const x = desembolsoPorAno(a, calcularCronograma(a, [D('p', 's', 0)]), {});      // dias 300–400: 65 no ano 1 (dia 332,5), 35 no ano 2 (dia 382,5)
    expect(x.tempos[0]).toBeCloseTo(332.5 / 365, 9);
    expect(x.tempos[1]).toBeCloseTo(382.5 / 365, 9);
    const y = desembolsoPorAno([I('p', 1, 'atividade', 'A', 10, v(100))], calcularCronograma([I('p', 1, 'atividade', 'A', 10, v(100))], []), {});
    expect(y.tempos).toEqual([5 / 365]);
    const z = [I('s', 1, 'atividade', 'Espera', 400), I('p', 1, 'atividade', 'A', 10, v(100))];
    expect(desembolsoPorAno(z, calcularCronograma(z, [D('p', 's', 0)]), {}).tempos[0]).toBeNull();   // ano 1 sem custo
    const r = resumoParaEstudo(a, [D('p', 's', 0)], {}, '2027-03-01')!;
    expect(r.partida).toBe('2027-03-01');
    expect(r.tempos[0]).toBeCloseTo(332.5 / 365, 9);
  });
  it('custo que vem da área de um Mapa: total da área × parte da atividade', () => {
    const areas: AreasDosMapas = { m1: { 'Obras civis': 12.5e6 } };
    const it = I('f', 1, 'atividade', 'Fundações', 75, { custoModo: 'mapa', mapaId: 'm1', area: 'Obras civis', pct: 0.288 });
    expect(custoDoItem(it, areas)).toBeCloseTo(3.6e6, 0);
    expect(custoDoItem({ ...it, area: 'Outra' }, areas)).toBe(0);
    expect(custoDoItem({ ...it, custoModo: 'nenhum' }, areas)).toBe(0);
    expect(custoDoItem(I('t', 1, 'pacote', 'P'), areas)).toBe(0);
  });
  it('marco com custo cai no dia dele; sem custo não há frações', () => {
    const a = [I('p', 1, 'atividade', 'A', 10), I('m', 1, 'marco', 'M', 0, v(500))];
    const x = desembolsoPorAno(a, calcularCronograma(a, [D('m', 'p')]), {});
    expect(x.total).toBe(500);
    const y = desembolsoPorAno([I('p', 1, 'atividade', 'A', 10)], calcularCronograma([I('p', 1, 'atividade', 'A', 10)], []), {});
    expect(y.fracoes).toEqual([]);
  });
});

describe('datas', () => {
  it('soma dias e formata sem depender do fuso', () => {
    expect(somarDias('2027-03-01', 605)).toBe('2028-10-26');
    expect(somarDias('2027-03-01', 59)).toBe('2027-04-29');
    expect(dataBr('2028-10-26')).toBe('26/10/28');
  });
});

describe('transição e calendário', () => {
  const r = calcularCronograma(itens, deps);
  it('fração de transição: parte do último ano de obra em que a operação já roda', () => {
    expect(fracaoTransicaoDe(605)).toBeCloseTo((730 - 605) / 365, 12);   // 34,2% do ano 2
    expect(fracaoTransicaoDe(730)).toBe(0);                              // obra em anos inteiros
    expect(fracaoTransicaoDe(365)).toBe(0);
    expect(fracaoTransicaoDe(366)).toBeCloseTo(364 / 365, 12);
    expect(fracaoTransicaoDe(0)).toBe(0);
  });
  it('resumo para o estudo traz anos de obra, transição, ano 1 e custo', () => {
    const s = resumoParaEstudo(itens, deps, {}, '2027-03-01')!;
    expect(s.anosObra).toBe(2);
    expect(s.anoBase).toBe(2027);
    expect(s.fracaoTransicao).toBeCloseTo(0.3425, 3);
    expect(s.custoTotal).toBeCloseTo(48e6, 0);
    expect(Object.values(s.calendario).reduce((a, b) => a + b, 0)).toBeCloseTo(48e6, 0);
  });
  it('CapEx por ano-calendário exato: março/2027 a outubro/2028', () => {
    const c = desembolsoPorAnoCalendario(itens, r, {}, '2027-03-01');
    expect(Object.keys(c).sort()).toEqual(['2027', '2028']);
    expect(c[2027] / 1e6).toBeCloseTo(32.9, 1);
    expect(c[2028] / 1e6).toBeCloseTo(15.1, 1);
  });
  it('desembolso por ano de obra, proporcional aos dias do calendário', () => {
    // 100 no ano de obra 1 (01/03/2027 a 28/02/2028): 306 dias de 2027 e 59 de 2028
    const c = capexPorAnoCalendario([100], '2027-03-01');
    expect(c[2027]).toBeCloseTo(100 * 306 / 365, 9);
    expect(c[2028]).toBeCloseTo(100 * 59 / 365, 9);
    const d = capexPorAnoCalendario([60, 40], '2027-01-01');       // anos de obra coincidem com 2027 e 2028
    expect(d[2027]).toBeCloseTo(60, 9); expect(d[2028]).toBeCloseTo(40, 9);
  });
  it('custo de marco (duração 0) cai no ano-calendário do dia dele', () => {
    const a = [I('p', 1, 'atividade', 'A', 400), I('m', 1, 'marco', 'M', 0, v(500))];
    const c = desembolsoPorAnoCalendario(a, calcularCronograma(a, [D('m', 'p')]), {}, '2027-03-01');   // dia 400 = abril/2028
    expect(c[2028]).toBe(500);
  });
});

describe('data do gasto por Área, lida do Cronograma (Escalation)', () => {
  const MAPA = 'mapa-1';
  const A = (id: string, nome: string, duracao: number, area: string, pct = 1, mapa = MAPA): ItemCrono =>
    I(id, 1, 'atividade', nome, duracao, { custoModo: 'mapa', mapaId: mapa, area, pct });
  const PARTIDA = '2027-01-01';

  it('usa o início, o meio ou o fim da atividade ligada à Área', () => {
    const its = [A('a', 'Civil', 100, '10')];
    expect(gastoPorArea(its, [], MAPA, PARTIDA, 'inicio')).toEqual({ '10': '2027-01-01' });
    expect(gastoPorArea(its, [], MAPA, PARTIDA, 'meio')).toEqual({ '10': somarDias(PARTIDA, 50) });
    expect(gastoPorArea(its, [], MAPA, PARTIDA, 'fim')).toEqual({ '10': somarDias(PARTIDA, 100) });
  });
  it('respeita as dependências: a atividade seguinte só começa depois da anterior', () => {
    const its = [A('a', 'Civil', 100, '10'), A('b', 'Montagem', 60, '20')];
    const r = gastoPorArea(its, [D('b', 'a', 10)], MAPA, PARTIDA, 'inicio');
    expect(r).toEqual({ '10': '2027-01-01', '20': somarDias(PARTIDA, 110) });
  });
  it('Área em várias atividades: média ponderada pelo percentual', () => {
    // 75% da Área na atividade que começa no dia 0 (meio = 50) e 25% na que começa no dia 100 (meio = 130): 0,75*50 + 0,25*130 = 70
    const its = [A('a', 'Parte 1', 100, '10', 0.75), A('b', 'Parte 2', 60, '10', 0.25)];
    expect(gastoPorArea(its, [D('b', 'a')], MAPA, PARTIDA, 'meio')).toEqual({ '10': somarDias(PARTIDA, 70) });
  });
  it('percentual zero em todas: média simples; pacote e atividade sem Área ou de outro Mapa ficam de fora', () => {
    const its = [A('a', 'Zero 1', 40, '10', 0), A('b', 'Zero 2', 40, '10', 0), A('c', 'Sem área', 40, ''), A('d', 'Outro mapa', 40, '30', 1, 'outro'),
      I('p', 1, 'pacote', 'Pacote'), I('v', 2, 'atividade', 'Valor fixo', 30, v(1000))];
    const r = gastoPorArea(its, [D('b', 'a')], MAPA, PARTIDA, 'inicio');
    expect(Object.keys(r)).toEqual(['10']);
    expect(r['10']).toBe(somarDias(PARTIDA, 20));   // inícios nos dias 0 e 40
  });
  it('dependências em círculo, partida inválida ou Mapa vazio: nenhuma data', () => {
    const its = [A('a', 'A', 10, '10'), A('b', 'B', 10, '20')];
    expect(gastoPorArea(its, [D('b', 'a'), D('a', 'b')], MAPA, PARTIDA, 'meio')).toEqual({});
    expect(gastoPorArea(its, [], MAPA, '', 'meio')).toEqual({});
    expect(gastoPorArea(its, [], '', PARTIDA, 'meio')).toEqual({});
  });
  it('o nome da Área ignora espaços nas pontas', () => {
    expect(gastoPorArea([A('a', 'Civil', 10, ' 10 ')], [], MAPA, PARTIDA, 'inicio')).toEqual({ '10': '2027-01-01' });
  });
});
