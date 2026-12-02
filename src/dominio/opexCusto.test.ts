import { describe, expect, it } from 'vitest';
import { quadroCusto, sugestoes, valorAnoCheio, SEM_AREA, SEM_GRUPO } from './opexCusto';
import type { LinhaEstudo } from './viabilidade';

const L = (o: Partial<LinhaEstudo>): LinhaEstudo => ({
  id: Math.random().toString(36), secao: 'opex', posicao: 0, titulo: false, item: '', descricao: '', comportamento: 'fixo', unidade: '',
  quantidade: 1, preco: 0, moeda: 'BRL', anoInicio: null, anoFim: null, reajuste: 0, deducao: 0, origem: '', grupo: '', area: '', montador: '', ...o,
});
const CAMBIO = { BRL: 1, USD: 5 };

describe('valorAnoCheio', () => {
  it('quantidade × preço × câmbio; título, sem quantidade ou sem preço não contam', () => {
    expect(valorAnoCheio(L({ quantidade: 10, preco: 3, moeda: 'USD' }), CAMBIO)).toBe(150);
    expect(valorAnoCheio(L({ titulo: true }), CAMBIO)).toBeNull();
    expect(valorAnoCheio(L({ quantidade: null }), CAMBIO)).toBeNull();
    expect(valorAnoCheio(L({ preco: null }), CAMBIO)).toBeNull();
    expect(valorAnoCheio(L({ quantidade: 2, preco: 5, moeda: 'EUR' }), CAMBIO)).toBe(0);   // moeda sem câmbio: não soma
  });
});

describe('quadroCusto', () => {
  const linhas = [
    L({ grupo: 'Combustíveis e energia térmica', area: 'Processo principal', comportamento: 'variavel', quantidade: 100, preco: 10 }),   // 1.000
    L({ grupo: 'combustíveis e energia térmica', area: 'Processo principal', comportamento: 'variavel', quantidade: 1, preco: 500 }),    // 500 (mesmo grupo, outra grafia)
    L({ grupo: 'Energia elétrica', area: 'Processo principal', comportamento: 'variavel', quantidade: 1, preco: 200 }),
    L({ grupo: 'Mão de obra própria', area: 'Administração', comportamento: 'fixo', quantidade: 1, preco: 300, montador: 'mo_proprio' }),
    L({ grupo: 'Mão de obra própria', area: 'Processo principal', comportamento: 'fixo', quantidade: 1, preco: 100, montador: 'mo_proprio' }),
    L({ grupo: 'Frete e logística', area: 'Expedição e logística', comportamento: 'variavel', quantidade: 1, preco: 700 }),
    L({ grupo: '', area: '', comportamento: 'fixo', quantidade: 1, preco: 50 }),
    L({ titulo: true, descricao: 'PESSOAL' }),
  ];
  const q = quadroCusto(linhas, CAMBIO);

  it('separa variável, fixo e destino e soma os totais', () => {
    expect(q.totalVariavel).toBe(1000 + 500 + 200);
    expect(q.totalFixo).toBe(300 + 100 + 50);
    expect(q.industrial).toBe(1700 + 450);
    expect(q.totalDestino).toBe(700);
    expect(q.ateODestino).toBe(2150 + 700);
  });
  it('o frete (grupo de destino) não entra no custo industrial nem nas áreas', () => {
    expect(q.destino.map(g => g.grupo)).toEqual(['Frete e logística']);
    expect(q.porArea.some(a => a.area === 'Expedição e logística')).toBe(false);
    expect(q.porArea.reduce((s, a) => s + a.total, 0)).toBe(q.industrial);
  });
  it('linhas sem grupo/área aparecem como "Sem grupo" / "Sem área", no fim', () => {
    expect(q.fixo[q.fixo.length - 1]).toMatchObject({ grupo: SEM_GRUPO, valor: 50, linhas: 1 });
    expect(q.porArea[q.porArea.length - 1]).toMatchObject({ area: SEM_AREA, fixo: 50 });
    expect(q.semGrupo).toBe(50);
  });
  it('ordena os grupos pela lista padrão e marca grupos 100% vindos do montador', () => {
    expect(q.fixo.map(g => g.grupo)).toEqual(['Mão de obra própria', SEM_GRUPO]);
    expect(q.fixo[0]).toMatchObject({ valor: 400, linhas: 2, montador: true, tipoMontador: 'mao_de_obra' });
    expect(q.variavel[0].montador).toBe(false);
  });
  it('por área: fixo e variável separados, na ordem sugerida', () => {
    const proc = q.porArea.find(a => a.area === 'Processo principal')!;
    expect(proc).toMatchObject({ variavel: 1700, fixo: 100, total: 1800 });
    expect(q.porArea.map(a => a.area)).toEqual(['Processo principal', 'Administração', SEM_AREA]);
  });
  it('grupos com a mesma grafia, só com outras maiúsculas, viram um só', () => {
    const c = q.variavel.find(g => g.grupo.toLowerCase().startsWith('combust'))!;
    expect(c).toMatchObject({ grupo: 'Combustíveis e energia térmica', valor: 1500, linhas: 2 });
    expect(q.variavel).toHaveLength(2);
  });
  it('lista vazia dá quadro zerado', () => {
    const v = quadroCusto([], CAMBIO);
    expect(v.industrial).toBe(0); expect(v.ateODestino).toBe(0); expect(v.porArea).toEqual([]);
  });
});

describe('sugestoes', () => {
  it('lista padrão primeiro, depois os valores já usados (sem repetir)', () => {
    const s = sugestoes([L({ grupo: 'Seguros', area: 'Mina' }), L({ grupo: 'seguros', area: 'Britagem e preparação' }), L({ grupo: 'Energia elétrica' })]);
    expect(s.grupos[0]).toBe('Matérias-primas');
    expect(s.grupos.filter(g => g.toLowerCase() === 'seguros')).toEqual(['Seguros']);
    expect(s.grupos.filter(g => g === 'Energia elétrica')).toHaveLength(1);
    expect(s.areas).toContain('Mina');
    expect(s.areas.filter(a => a === 'Britagem e preparação')).toHaveLength(1);
  });
});
