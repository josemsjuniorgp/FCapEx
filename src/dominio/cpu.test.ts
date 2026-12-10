import { describe, expect, it } from 'vitest';
import { calcularCpu, cambioDe, precoNaMoeda, precosDesatualizados, statusCpuDoItem, type Cpu, type CpuInsumo } from './cpu';

const CAMBIO = { BRL: 1, USD: 5, EUR: 6 };
const ins = (o: Partial<CpuInsumo> & { id: string }): CpuInsumo => ({
  ordem: 0, tipo: 'material', descricao: 'x', unidade: 'un', coef: 1, preco: 1, moeda: 'BRL', perda: 0, fonte: '', ...o,
});

/** Concreto: 7 sc × 38 + 0,6 m³ × 120 + 0,9 m³ × 110 + 3 h × 28 + 0,5 h × 45 = 266 + 72 + 99 + 84 + 22,5 = 543,5 */
const concreto = (): Cpu => ({
  id: 'c1', nome: 'Concreto fck 30', unidade: 'm³', observacao: '',
  insumos: [
    ins({ id: 'a', descricao: 'Cimento', coef: 7, preco: 38 }),
    ins({ id: 'b', descricao: 'Areia', coef: 0.6, preco: 120 }),
    ins({ id: 'c', descricao: 'Brita', coef: 0.9, preco: 110 }),
    ins({ id: 'd', descricao: 'Pedreiro', tipo: 'mao_de_obra', coef: 3, preco: 28 }),
    ins({ id: 'e', descricao: 'Betoneira', tipo: 'equipamento', coef: 0.5, preco: 45 }),
  ],
});

describe('calcularCpu', () => {
  it('soma coeficiente × preço de cada insumo e separa por tipo', () => {
    const r = calcularCpu(concreto(), CAMBIO);
    expect(r.problemas).toEqual([]);
    expect(r.total).toBeCloseTo(543.5, 9);
    expect(r.porTipo.material).toBeCloseTo(437, 9);
    expect(r.porTipo.mao_de_obra).toBeCloseTo(84, 9);
    expect(r.porTipo.equipamento).toBeCloseTo(22.5, 9);
    expect(r.porInsumo.a).toBeCloseTo(266, 9);
  });

  it('aplica a perda sobre o insumo', () => {
    const r = calcularCpu({ insumos: [ins({ id: 'a', coef: 10, preco: 20, perda: 0.05 })] }, CAMBIO);
    expect(r.total).toBeCloseTo(210, 9);   // 10 × 20 × 1,05
  });

  it('converte cada insumo pelo câmbio da sua moeda (dólar, euro e real na mesma CPU)', () => {
    const r = calcularCpu({
      insumos: [
        ins({ id: 'a', coef: 2, preco: 100, moeda: 'USD' }),                // 2 × 100 × 5 = 1000
        ins({ id: 'b', coef: 1, preco: 50, moeda: 'EUR', perda: 0.1 }),     // 1 × 50 × 6 × 1,1 = 330
        ins({ id: 'c', coef: 4, preco: 25 }),                               // 100
      ],
    }, CAMBIO);
    expect(r.total).toBeCloseTo(1430, 9);
  });

  it('moeda sem câmbio deixa a CPU com problema (total nulo) mas mostra o parcial', () => {
    const r = calcularCpu({ insumos: [ins({ id: 'a', coef: 1, preco: 10 }), ins({ id: 'b', descricao: 'Peça', coef: 1, preco: 3, moeda: 'GBP' })] }, CAMBIO);
    expect(r.total).toBeNull();
    expect(r.parcial).toBeCloseTo(10, 9);
    expect(r.problemas).toEqual(['Peça: sem câmbio para GBP']);
  });

  it('câmbio nulo ou zero também é problema; BRL vale 1 mesmo sem estar na tabela', () => {
    expect(calcularCpu({ insumos: [ins({ id: 'a', moeda: 'USD' })] }, { USD: null }).total).toBeNull();
    expect(calcularCpu({ insumos: [ins({ id: 'a', moeda: 'USD' })] }, { USD: 0 }).total).toBeNull();
    expect(calcularCpu({ insumos: [ins({ id: 'a', coef: 3, preco: 2 })] }, {}).total).toBe(6);
  });

  it('insumo preenchido pela metade é problema; linha em branco é ignorada', () => {
    const r = calcularCpu({ insumos: [
      ins({ id: 'a', descricao: 'Cimento', coef: 7, preco: null }),
      ins({ id: 'b', descricao: '', coef: null, preco: null }),
      ins({ id: 'c', descricao: 'Areia', coef: null, preco: 120 }),
    ] }, CAMBIO);
    expect(r.total).toBeNull();
    expect(r.problemas).toEqual(['Cimento: falta o preço', 'Areia: falta o coeficiente']);
  });

  it('CPU sem insumos não tem total', () => {
    const r = calcularCpu({ insumos: [ins({ id: 'a', descricao: '', coef: null, preco: null })] }, CAMBIO);
    expect(r.total).toBeNull();
    expect(r.problemas).toEqual(['A CPU ainda não tem insumos']);
  });
});

describe('precoNaMoeda', () => {
  it('converte o total em R$ para a moeda da linha, arredondando como o banco guarda (6 casas)', () => {
    expect(precoNaMoeda(543.5, 'BRL', CAMBIO)).toBe(543.5);
    expect(precoNaMoeda(1000, 'USD', CAMBIO)).toBe(200);
    expect(precoNaMoeda(100, 'EUR', CAMBIO)).toBe(16.666667);
  });
  it('sem total ou sem câmbio da moeda: nulo; moeda vazia vale BRL', () => {
    expect(precoNaMoeda(null, 'BRL', CAMBIO)).toBeNull();
    expect(precoNaMoeda(100, 'GBP', CAMBIO)).toBeNull();
    expect(precoNaMoeda(100, '', CAMBIO)).toBe(100);
  });
});

describe('statusCpuDoItem e precosDesatualizados', () => {
  const cpus = [concreto()];
  const item = (o: Partial<{ id: string; cpu: string | null; preco: number | null; moeda: string }> = {}) => ({ id: 'i1', cpu: 'c1', preco: 543.5, moeda: 'BRL', ...o });

  it('sem CPU: não há status', () => expect(statusCpuDoItem(item({ cpu: null }), cpus, CAMBIO)).toBeNull());

  it('preço igual ao da CPU: atual', () => {
    expect(statusCpuDoItem(item(), cpus, CAMBIO)).toEqual({ situacao: 'atual', novo: 543.5 });
  });

  it('a CPU mudou: desatualizada, com o preço novo', () => {
    const mudou = concreto(); mudou.insumos[0].preco = 40;   // +14 → 557,5
    const s = statusCpuDoItem(item(), [mudou], CAMBIO);
    expect(s).toEqual({ situacao: 'desatualizada', novo: 557.5 });
  });

  it('o câmbio mudou numa linha em dólar: desatualizada', () => {
    const it = item({ moeda: 'USD', preco: 543.5 / 5 });
    expect(statusCpuDoItem(it, cpus, CAMBIO)?.situacao).toBe('atual');
    expect(statusCpuDoItem(it, cpus, { ...CAMBIO, USD: 5.5 })?.situacao).toBe('desatualizada');
  });

  it('CPU excluída, incompleta ou moeda da linha sem câmbio: não dá para atualizar', () => {
    expect(statusCpuDoItem(item({ cpu: 'zzz' }), cpus, CAMBIO)?.situacao).toBe('cpu-excluida');
    const inc = concreto(); inc.insumos[1].preco = null;
    expect(statusCpuDoItem(item(), [inc], CAMBIO)?.situacao).toBe('cpu-incompleta');
    expect(statusCpuDoItem(item({ moeda: 'GBP' }), cpus, CAMBIO)?.situacao).toBe('sem-cambio');
  });

  it('linha vinculada sem preço: desatualizada (a CPU preenche)', () => {
    expect(statusCpuDoItem(item({ preco: null }), cpus, CAMBIO)?.situacao).toBe('desatualizada');
  });

  it('lista só as linhas que podem ser atualizadas, com o antes e o depois', () => {
    const mudou = concreto(); mudou.insumos[0].preco = 40;
    const lista = precosDesatualizados([
      item({ id: 'a' }), item({ id: 'b', preco: 557.5 }), item({ id: 'c', cpu: null }), item({ id: 'd', cpu: 'zzz' }), item({ id: 'e', preco: 100 }),
    ], [mudou], CAMBIO);
    expect(lista).toEqual([{ id: 'a', de: 543.5, para: 557.5 }, { id: 'e', de: 100, para: 557.5 }]);
  });
});

describe('cambioDe', () => {
  it('ignora caixa e devolve nulo sem câmbio', () => {
    expect(cambioDe({ USD: 5 }, 'usd')).toBe(5);
    expect(cambioDe({}, 'USD')).toBeNull();
    expect(cambioDe({}, 'BRL')).toBe(1);
  });
});
