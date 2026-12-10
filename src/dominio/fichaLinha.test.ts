import { describe, expect, it } from 'vitest';
import { camposDaLinha, mudancasDaLinha, rascunhoDaLinha, textoDaLinha, valorDaLinha } from './fichaLinha';
import { valorBaseLinha, type LinhaEstudo } from './viabilidade';

const base = (): LinhaEstudo => ({
  id: 'l1', secao: 'opex', posicao: 1, titulo: false, item: '1', descricao: 'Revestimentos', comportamento: 'fixo', unidade: 'jogo',
  quantidade: 40, preco: 9000, moeda: 'USD', anoInicio: null, anoFim: 5, reajuste: 0.02, deducao: 0, origem: '', grupo: 'Peças', area: 'Britagem',
});
const campo = (secao: 'opex' | 'receita' | 'economia', k: string) => camposDaLinha(secao, false).find(c => c.k === k)!;

describe('ficha da linha (OpEx, receitas, economias)', () => {
  it('cada seção mostra os seus campos; título só tem Item e Descrição', () => {
    const ks = (s: 'opex' | 'receita' | 'economia', t = false) => camposDaLinha(s, t).map(c => c.k);
    expect(ks('opex')).toContain('grupo');
    expect(ks('opex')).not.toContain('deducao');
    expect(ks('receita')).toContain('deducao');
    expect(ks('receita')).not.toContain('grupo');
    expect(ks('economia')).not.toContain('area');
    expect(ks('opex', true)).toEqual(['item', 'descricao']);
  });

  it('mostra os números como na grade', () => {
    expect(textoDaLinha(base(), campo('opex', 'quantidade'))).toBe('40,00');
    expect(textoDaLinha(base(), campo('opex', 'reajuste'))).toBe('2,0%');
    expect(textoDaLinha(base(), campo('opex', 'anoFim'))).toBe('5');
    expect(textoDaLinha(base(), campo('opex', 'anoInicio'))).toBe('');
  });

  it('converte o texto digitado: vazio vira nulo (quantidade, preço, anos) ou zero (reajuste, dedução)', () => {
    expect(valorDaLinha(campo('opex', 'preco'), '1.250,5')).toBe(1250.5);
    expect(valorDaLinha(campo('opex', 'preco'), '')).toBeNull();
    expect(valorDaLinha(campo('opex', 'anoFim'), '7,4')).toBe(7);
    expect(valorDaLinha(campo('opex', 'anoInicio'), 'x')).toBeNull();
    expect(valorDaLinha(campo('opex', 'reajuste'), '3%')).toBeCloseTo(0.03);
    expect(valorDaLinha(campo('opex', 'reajuste'), '')).toBe(0);
    expect(valorDaLinha(campo('opex', 'descricao'), '  Motor ')).toBe('Motor');
  });

  it('sem edição não há mudança; só entram os campos alterados', () => {
    const l = base(), campos = camposDaLinha('opex', false);
    const r = rascunhoDaLinha(l, campos);
    expect(mudancasDaLinha(l, campos, r)).toEqual({});
    r.descricao = 'Revestimentos importados'; r.quantidade = '50'; r.comportamento = 'variavel'; r.anoFim = '';
    expect(mudancasDaLinha(l, campos, r)).toEqual({ descricao: 'Revestimentos importados', quantidade: 50, comportamento: 'variavel', anoFim: null });
  });

  it('voltar ao valor original, ou só mexer em espaços, não é mudança', () => {
    const l = base(), campos = camposDaLinha('opex', false);
    const r = rascunhoDaLinha(l, campos);
    r.descricao = 'Outra'; r.descricao = 'Revestimentos';
    r.unidade = 'jogo  ';
    expect(mudancasDaLinha(l, campos, r)).toEqual({});
  });

  it('campos que a linha não tem ainda (grupo, área) contam como vazios', () => {
    const l = { ...base(), grupo: undefined, area: undefined }, campos = camposDaLinha('opex', false);
    const r = rascunhoDaLinha(l, campos);
    expect(mudancasDaLinha(l, campos, r)).toEqual({});
    r.grupo = 'Energia';
    expect(mudancasDaLinha(l, campos, r)).toEqual({ grupo: 'Energia' });
  });

  it('o valor base muda com o rascunho (recálculo ao vivo)', () => {
    const l = base(), campos = camposDaLinha('opex', false);
    const cambio = { USD: 5.2, BRL: 1 };
    expect(valorBaseLinha(l, cambio)).toBeCloseTo(40 * 9000 * 5.2);
    const r = rascunhoDaLinha(l, campos); r.quantidade = '10';
    expect(valorBaseLinha({ ...l, ...mudancasDaLinha(l, campos, r) }, cambio)).toBeCloseTo(10 * 9000 * 5.2);
    expect(valorBaseLinha({ ...l, secao: 'receita', deducao: 0.1 }, cambio)).toBeCloseTo(40 * 9000 * 5.2 * 0.9);
    expect(valorBaseLinha({ ...l, preco: null }, cambio)).toBeNull();
  });
});
