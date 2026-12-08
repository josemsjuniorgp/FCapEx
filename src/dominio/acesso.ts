/**
 * Acesso por projeto (planos Empresa e Sem limites). O banco é quem manda (RLS); isto espelha as regras
 * para esconder o que a pessoa não pode usar e para montar a tela da Equipe.
 *
 * - Administrador: sempre vê e edita tudo.
 * - "Acesso total" (quem já estava na equipe, ou liberado pelo administrador): vale o papel da empresa em todos os projetos.
 * - Acesso restrito: vale o papel definido para cada projeto liberado; fora deles, nada.
 */
import type { PlanoId } from './planos';

export type PapelAcesso = 'admin' | 'orcamentista' | 'gerencia' | 'leitura';

export interface AcessoMembro {
  papel: PapelAcesso;
  acessoTotal: boolean;
  /** projeto → papel naquele projeto (só vale quando o acesso é restrito) */
  projetos: Record<string, PapelAcesso>;
}

/** O plano permite restringir pessoas a projetos? */
export const planoTemAcessoPorProjeto = (plano: PlanoId | null | undefined) => plano === 'empresa' || plano === 'ilimitado';

export const ehRestrito = (a: AcessoMembro) => a.papel !== 'admin' && !a.acessoTotal;

/** Papel da pessoa dentro do projeto; nulo = não enxerga o projeto. */
export function papelNoProjeto(a: AcessoMembro, projetoId: string): PapelAcesso | null {
  if (a.papel === 'admin') return 'admin';
  if (a.acessoTotal) return a.papel;
  return a.projetos[projetoId] ?? null;
}

export const veProjeto = (a: AcessoMembro, projetoId: string) => papelNoProjeto(a, projetoId) !== null;

export function podeEditarNoProjeto(a: AcessoMembro, projetoId: string): boolean {
  const p = papelNoProjeto(a, projetoId);
  return p === 'admin' || p === 'orcamentista';
}

/** Edita ao menos um projeto? (para mostrar "Novo estudo", por exemplo) */
export function podeEditarAlgumProjeto(a: AcessoMembro): boolean {
  if (a.papel === 'admin') return true;
  if (a.acessoTotal) return a.papel === 'orcamentista';
  return Object.values(a.projetos).includes('orcamentista');
}

/** A Carteira reúne todos os projetos: só Administrador e Gerência com acesso total. */
export const veCarteira = (a: AcessoMembro) => (a.papel === 'admin' || a.papel === 'gerencia') && !ehRestrito(a);

export interface ProjetoDoAcesso { id: string; nome: string }

/** Texto curto para a lista da Equipe. */
export function resumoDoAcesso(m: { papel: PapelAcesso; acesso_total: boolean }, projetosLiberados: number): string {
  if (m.papel === 'admin' || m.acesso_total) return 'Todos os projetos';
  if (projetosLiberados === 0) return 'Nenhum projeto';
  return projetosLiberados === 1 ? '1 projeto' : `${projetosLiberados} projetos`;
}

export interface LinhaAcesso { projeto_id: string; papel: PapelAcesso }

/** Monta o que a tela envia ao banco a partir das caixas marcadas. */
export function listaParaSalvar(marcados: Record<string, PapelAcesso | null>): LinhaAcesso[] {
  return Object.entries(marcados)
    .filter((e): e is [string, PapelAcesso] => !!e[1] && e[1] !== 'admin')
    .map(([projeto_id, papel]) => ({ projeto_id, papel }));
}
