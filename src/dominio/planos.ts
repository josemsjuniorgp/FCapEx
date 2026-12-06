/**
 * Planos e limites (espelha as travas do banco; o banco é quem manda, isto serve para avisar ANTES de o limite estourar).
 * Os números vêm do banco (tabela limites_plano), nunca daqui: este arquivo só interpreta o que o servidor devolve.
 */

export type PlanoId = 'gratis' | 'individual' | 'empresa' | 'ilimitado';

/** Resposta de situacao_plano(): plano, limites (nulo = sem limite) e uso atual. */
export interface SituacaoPlano {
  plano: PlanoId;
  nome: string;
  max_projetos: number | null;
  max_linhas_mapa: number | null;
  max_usuarios: number | null;
  um_por_papel: boolean;
  projetos: number;
  usuarios: number;
  /** maior número de linhas entre os Mapas em edição */
  maior_mapa: number;
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Tira o prefixo técnico das mensagens de limite do banco. */
export const limpaMensagemDeLimite = (msg: string) => msg.replace(/^.*?LIMITE_PLANO:\s*/s, '');
export const ehMensagemDeLimite = (msg: string) => /LIMITE_PLANO:/.test(msg);

/** Pode criar mais um projeto? Devolve o motivo se não. */
export function motivoSemProjeto(s: SituacaoPlano | null): string | null {
  if (!s || s.max_projetos === null || s.projetos < s.max_projetos) return null;
  return `O plano ${s.nome} permite ${plural(s.max_projetos, 'projeto', 'projetos')} nesta empresa. Para criar mais, contrate um plano maior.`;
}

/** Pode incluir mais uma pessoa na equipe? Devolve o motivo se não. */
export function motivoSemVaga(s: SituacaoPlano | null): string | null {
  if (!s || s.max_usuarios === null || s.usuarios < s.max_usuarios) return null;
  return `O plano ${s.nome} permite ${plural(s.max_usuarios, 'usuário', 'usuários')} na empresa. Para incluir mais pessoas, contrate um plano maior.`;
}

/**
 * Uma importação de linhas cabe no Mapa? `existentes` = linhas hoje no Mapa; `substitui` = a importação apaga as atuais.
 * Devolve o motivo se não couber (a importação nem começa: no modo "Substituir" nada é apagado antes).
 */
export function motivoImportacaoNaoCabe(s: SituacaoPlano | null, existentes: number, novas: number, substitui: boolean): string | null {
  if (!s || s.max_linhas_mapa === null) return null;
  const total = (substitui ? 0 : existentes) + novas;
  if (total <= s.max_linhas_mapa) return null;
  const maximo = s.max_linhas_mapa;
  return substitui
    ? `O plano ${s.nome} permite até ${maximo} linhas por Mapa de Preços e esta importação tem ${novas}. Nada foi alterado. Reduza a planilha ou contrate um plano maior.`
    : `O plano ${s.nome} permite até ${maximo} linhas por Mapa de Preços. O Mapa já tem ${existentes} e a importação traria mais ${novas} (total ${total}). Nada foi alterado. Reduza a planilha ou contrate um plano maior.`;
}

/** Pode inserir mais uma linha? */
export function motivoSemLinha(s: SituacaoPlano | null, existentes: number): string | null {
  if (!s || s.max_linhas_mapa === null || existentes < s.max_linhas_mapa) return null;
  return `O plano ${s.nome} permite até ${s.max_linhas_mapa} linhas por Mapa de Preços. Para ter mais linhas, contrate um plano maior.`;
}

/** Linhas de uso para a tela "Plano": rótulo, usado e limite (nulo = sem limite). */
export function usoDoPlano(s: SituacaoPlano): { rotulo: string; usado: number; limite: number | null; texto: string }[] {
  const linha = (rotulo: string, usado: number, limite: number | null, un: string, uns: string) => ({
    rotulo, usado, limite, texto: limite === null ? `${usado} (sem limite)` : `${usado} de ${plural(limite, un, uns)}`,
  });
  return [
    linha('Projetos', s.projetos, s.max_projetos, 'projeto', 'projetos'),
    linha('Pessoas na empresa', s.usuarios, s.max_usuarios, 'pessoa', 'pessoas'),
    linha('Maior Mapa de Preços (linhas)', s.maior_mapa, s.max_linhas_mapa, 'linha', 'linhas'),
  ];
}

/** Fração de uso (0 a 1) para a barra; sem limite não há barra. */
export const fracaoDeUso = (usado: number, limite: number | null) => (limite === null ? null : Math.min(1, usado / limite));
