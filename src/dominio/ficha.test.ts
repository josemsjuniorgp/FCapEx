import { describe, expect, it } from 'vitest';
import { colunasCompletas } from './colunas';
import { itemComRascunho, mesmasEscolhas, mudancas, rascunhoDoItem, textoDoCampo, valorDoTexto } from './ficha';
import { itemVazio } from './pq';
import type { Item } from './tipos';

const cols = colunasCompletas([{ id: 'pis', nome: 'PIS' }]);
const col = (k: string) => cols.find(c => c.k === k)!;
const base = (): Item => ({
  ...itemVazio('i1', 1), desc: 'Bomba', un: 'un', qtd: 1234.5, prov: 0.1, preco: 987.654, hh: 8, tipo: 'F', orig: 'N', moeda: 'BRL', bdi: 'b1', fnac: null,
});

describe('ficha da linha', () => {
  it('mostra os números como na grade (casas decimais e %)', () => {
    expect(textoDoCampo(base(), col('qtd'))).toBe('1.234,50');
    expect(textoDoCampo(base(), col('prov'))).toBe('10,0');
    expect(textoDoCampo(base(), col('hh'))).toBe('8');
    expect(textoDoCampo(base(), col('fnac'))).toBe('');
  });

  it('converte o texto digitado de volta para valor', () => {
    expect(valorDoTexto(col('qtd'), '2.000,5')).toBe(2000.5);
    expect(valorDoTexto(col('prov'), '15%')).toBeCloseTo(0.15);
    expect(valorDoTexto(col('prov'), '')).toBeNull();
    expect(valorDoTexto(col('qtd'), 'abc')).toBeNull();
    expect(valorDoTexto(col('desc'), '  Motor  ')).toBe('Motor');
    expect(valorDoTexto(col('bdi'), '')).toBeNull();
    expect(valorDoTexto(col('fnac'), 'f1')).toBe('f1');
  });

  it('sem edição não há mudança (mesmo com número mostrado arredondado)', () => {
    const it0 = base();           // preço 987,654 aparece como 987,65
    expect(mudancas(it0, cols, rascunhoDoItem(it0, cols))).toEqual({});
  });

  it('só entram os campos alterados', () => {
    const it0 = base();
    const r = rascunhoDoItem(it0, cols);
    r.campos.desc = 'Bomba centrífuga'; r.campos.qtd = '10'; r.campos.bdi = '';
    expect(mudancas(it0, cols, r)).toEqual({ desc: 'Bomba centrífuga', qtd: 10, bdi: null });
  });

  it('voltar ao valor original desfaz a mudança', () => {
    const it0 = base();
    const r = rascunhoDoItem(it0, cols);
    r.campos.desc = 'Outra'; r.campos.desc = 'Bomba';
    expect(mudancas(it0, cols, r)).toEqual({});
  });

  it('espaços nas pontas não contam como mudança', () => {
    const it0 = base();
    const r = rascunhoDoItem(it0, cols);
    r.campos.desc = 'Bomba  ';
    expect(mudancas(it0, cols, r)).toEqual({});
  });

  it('limpar um número grava nulo; limpar um texto grava vazio', () => {
    const it0 = base();
    const r = rascunhoDoItem(it0, cols);
    r.campos.qtd = ''; r.campos.un = '';
    expect(mudancas(it0, cols, r)).toEqual({ qtd: null, un: '' });
  });

  it('escolha de tributo por linha entra como mudança e independe da ordem', () => {
    const it0 = { ...base(), tribLigados: { pis: true, ipi: false } };
    const r = rascunhoDoItem(it0, cols);
    r.tribLigados = { ipi: false, pis: true };
    expect(mudancas(it0, cols, r)).toEqual({});
    r.tribLigados = { ...r.tribLigados, pis: false };
    expect(mudancas(it0, cols, r)).toEqual({ tribLigados: { ipi: false, pis: false } });
    expect(mesmasEscolhas(undefined, {})).toBe(true);
    expect(mesmasEscolhas({ a: true }, {})).toBe(false);
  });

  it('item com o rascunho aplicado serve para recalcular sem gravar', () => {
    const it0 = base();
    const r = rascunhoDoItem(it0, cols); r.campos.qtd = '5';
    const novo = itemComRascunho(it0, cols, r);
    expect(novo.qtd).toBe(5);
    expect(it0.qtd).toBe(1234.5);
  });
});
