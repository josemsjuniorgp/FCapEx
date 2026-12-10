/**
 * Ficha da linha do OpEx, das Receitas e das Economias: a janela com todos os campos de uma linha da grade do estudo.
 * Aqui fica só a lógica pura: quais campos existem em cada seção, o texto de cada um, a conversão de volta para valor e o que mudou.
 */
import { fmt } from './ficha';
import { parseNum } from './normalizacao';
import type { LinhaEstudo, Secao } from './viabilidade';

export type TipoCampoLinha = 'texto' | 'sugestao' | 'fixovar' | 'num' | 'int' | 'pct' | 'moeda' | 'origem';
export type ChaveCampoLinha = 'item' | 'descricao' | 'grupo' | 'area' | 'comportamento' | 'unidade' | 'quantidade' | 'preco' | 'moeda' | 'deducao' | 'anoInicio' | 'anoFim' | 'reajuste' | 'origem';

export interface CampoLinha { k: ChaveCampoLinha; rot: string; grupo: string; tipo: TipoCampoLinha; larga?: boolean }

/** Rótulos da grade por seção (a descrição e o valor mudam conforme é custo, receita ou economia). */
export const ROTULO_SECAO: Record<Secao, { desc: string; valor: string; vazio: string }> = {
  opex: { desc: 'Descrição do custo', valor: 'Custo anual base (R$)', vazio: 'Nenhum custo de operação ainda. Use "Inserir linha".' },
  receita: { desc: 'Produto ou serviço vendido', valor: 'Receita líquida anual base (R$)', vazio: 'Nenhuma receita ainda. Use "Inserir linha".' },
  economia: { desc: 'Custo atual evitado (sem o projeto)', valor: 'Economia anual base (R$)', vazio: 'Nenhuma economia ainda. Use "Inserir linha".' },
};

/** Campos da ficha de uma linha, na ordem e nos grupos da grade. Título: só Item e Descrição. */
export function camposDaLinha(secao: Secao, titulo: boolean): CampoLinha[] {
  const desc: CampoLinha = { k: 'descricao', rot: ROTULO_SECAO[secao].desc, grupo: 'Identificação', tipo: 'texto', larga: true };
  const item: CampoLinha = { k: 'item', rot: 'Item', grupo: 'Identificação', tipo: 'texto' };
  if (titulo) return [item, desc];
  return [
    item, desc,
    ...(secao === 'opex' ? [
      { k: 'grupo', rot: 'Grupo de custo', grupo: 'Identificação', tipo: 'sugestao' },
      { k: 'area', rot: 'Área', grupo: 'Identificação', tipo: 'sugestao' },
    ] as CampoLinha[] : []),
    { k: 'comportamento', rot: 'Fixo / Variável', grupo: 'Valor', tipo: 'fixovar' },
    { k: 'unidade', rot: 'Unid', grupo: 'Valor', tipo: 'texto' },
    { k: 'quantidade', rot: 'Quantidade por ano', grupo: 'Valor', tipo: 'num' },
    { k: 'preco', rot: 'Preço unit.', grupo: 'Valor', tipo: 'num' },
    { k: 'moeda', rot: 'Moeda', grupo: 'Valor', tipo: 'moeda' },
    ...(secao === 'receita' ? [{ k: 'deducao', rot: 'Dedução s/ venda', grupo: 'Valor', tipo: 'pct' }] as CampoLinha[] : []),
    { k: 'anoInicio', rot: 'Ano inicial', grupo: 'Período e reajuste', tipo: 'int' },
    { k: 'anoFim', rot: 'Ano final', grupo: 'Período e reajuste', tipo: 'int' },
    { k: 'reajuste', rot: 'Reajuste real a.a.', grupo: 'Período e reajuste', tipo: 'pct' },
    { k: 'origem', rot: 'Origem do preço', grupo: 'Cotação', tipo: 'origem' },
  ];
}

const valorDe = (l: LinhaEstudo, k: ChaveCampoLinha) => (l as unknown as Record<string, unknown>)[k];

/** Texto de um campo como aparece na grade (números no formato brasileiro, percentuais com %). */
export function textoDaLinha(l: LinhaEstudo, c: CampoLinha): string {
  const v = valorDe(l, c.k);
  if (c.tipo === 'num' || c.tipo === 'int' || c.tipo === 'pct') {
    if (v === null || v === undefined) return '';
    const n = v as number;
    return c.tipo === 'pct' ? fmt(n * 100, 1) + '%' : fmt(n, c.tipo === 'int' ? 0 : 2);
  }
  return v === null || v === undefined ? '' : String(v);
}

/** Valor guardado para o texto digitado. Quantidade, preço e anos vazios viram nulo; reajuste e dedução vazios viram zero. */
export function valorDaLinha(c: CampoLinha, txt: string): string | number | null {
  if (c.tipo === 'num' || c.tipo === 'int' || c.tipo === 'pct') {
    const t = txt.trim(), x = parseNum(t.replace('%', ''));
    if (c.tipo === 'pct') return t === '' || Number.isNaN(x) ? 0 : x / 100;
    if (t === '' || Number.isNaN(x)) return null;
    return c.tipo === 'int' ? Math.round(x) : x;
  }
  return c.tipo === 'texto' || c.tipo === 'sugestao' ? txt.trim() : txt;
}

/** Rascunho com os valores atuais da linha (texto de cada campo). */
export function rascunhoDaLinha(l: LinhaEstudo, campos: CampoLinha[]): Record<string, string> {
  const r: Record<string, string> = {};
  for (const c of campos) r[c.k] = textoDaLinha(l, c);
  return r;
}

/**
 * O que mudou no rascunho em relação à linha, pronto para gravar.
 * Só entra o campo cujo texto foi alterado (um número mostrado arredondado não vira mudança por si só).
 */
export function mudancasDaLinha(l: LinhaEstudo, campos: CampoLinha[], r: Record<string, string>): Partial<LinhaEstudo> {
  const out: Record<string, unknown> = {};
  for (const c of campos) {
    const atual = textoDaLinha(l, c), novo = r[c.k] ?? atual;
    if (novo === atual) continue;
    const v = valorDaLinha(c, novo), guardado = valorDe(l, c.k);
    if (v === (guardado === undefined ? (typeof v === 'string' ? '' : null) : guardado)) continue;
    out[c.k] = v;
  }
  return out as Partial<LinhaEstudo>;
}
