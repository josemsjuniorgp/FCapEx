/**
 * Ficha da linha: a janela que mostra todos os campos de um item e deixa editar vários de uma vez.
 * Aqui fica só a lógica pura: texto de cada campo, conversão de volta para valor e o que mudou.
 */
import type { Coluna } from './colunas';
import { parseNum } from './normalizacao';
import type { Item } from './tipos';

type Reg = Record<string, unknown>;

export const fmt = (n: number, d: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

/** Campos de escolha (lista) guardados como id/código; vazio = nenhum. */
export const CAMPOS_ESCOLHA = ['fnac', 'fint', 'bdi', 'tipo', 'orig', 'moeda', 'origem', 'cpu', 'esc'];

/** A coluna é um campo editável do item (não é calculada nem o Nº). */
export const campoEditavel = (c: Coluna) => c.t === 'in';

/** Texto de um campo como aparece na ficha (e na grade). */
export function textoDoCampo(it: Item, c: Coluna): string {
  const v = (it as unknown as Reg)[c.k];
  if (c.num) {
    const n = v as number | null;
    return n === null || n === undefined ? '' : c.pct ? fmt(n * 100, 1) : fmt(n, c.dec ?? 2);
  }
  return v === null || v === undefined ? '' : String(v);
}

/** Valor guardado no item para o texto digitado. Número inválido ou vazio vira nulo. */
export function valorDoTexto(c: Coluna, txt: string): string | number | null {
  const t = txt.trim();
  if (c.num) {
    const x = parseNum(t.replace('%', ''));
    return Number.isNaN(x) ? null : c.pct ? x / 100 : x;
  }
  if (c.k === 'fnac' || c.k === 'fint' || c.k === 'bdi' || c.k === 'cpu' || c.k === 'esc' || c.k === 'dbase' || c.k === 'dgasto') return t || null;
  return t;
}

/** Escolhas de tributo (id → ligado) iguais, sem importar a ordem das chaves. */
export function mesmasEscolhas(a: Record<string, boolean> | undefined, b: Record<string, boolean> | undefined) {
  const x = a ?? {}, y = b ?? {};
  const ks = new Set([...Object.keys(x), ...Object.keys(y)]);
  for (const k of ks) if (x[k] !== y[k]) return false;
  return true;
}

export interface Rascunho {
  /** texto de cada campo editável, pela chave da coluna */
  campos: Record<string, string>;
  tribLigados: Record<string, boolean>;
}

/** Rascunho com os valores atuais do item. */
export function rascunhoDoItem(it: Item, colunas: Coluna[]): Rascunho {
  const campos: Record<string, string> = {};
  for (const c of colunas) if (campoEditavel(c)) campos[c.k] = textoDoCampo(it, c);
  return { campos, tribLigados: { ...(it.tribLigados ?? {}) } };
}

/**
 * O que mudou no rascunho em relação ao item, pronto para gravar.
 * Só entra o campo cujo texto foi alterado (assim um número mostrado arredondado não vira mudança por si só).
 */
export function mudancas(it: Item, colunas: Coluna[], r: Rascunho): Partial<Item> {
  const out: Reg = {};
  for (const c of colunas) {
    if (!campoEditavel(c)) continue;
    const atual = textoDoCampo(it, c), novo = r.campos[c.k] ?? atual;
    if (novo === atual) continue;
    const v = valorDoTexto(c, novo);
    // texto que só difere por espaços nas pontas não é mudança
    if (v === ((it as unknown as Reg)[c.k] ?? (typeof v === 'string' ? '' : null))) continue;
    out[c.k] = v;
  }
  if (!mesmasEscolhas(it.tribLigados, r.tribLigados)) out.tribLigados = { ...r.tribLigados };
  return out as Partial<Item>;
}

/** Item com as mudanças do rascunho aplicadas (para recalcular os totais ao vivo, sem gravar). */
export const itemComRascunho = (it: Item, colunas: Coluna[], r: Rascunho): Item => ({ ...it, ...mudancas(it, colunas, r) });
