// Compatibilidade do painel de empresas com um banco que ainda NÃO recebeu a migração 44 (empresas excluídas).
// O site é publicado antes de o banco ser atualizado; sem isto o painel inteiro quebrava nesse intervalo.

/** O banco ainda não recebeu a migração 44: a seção Excluídas e a exclusão com restauração não existem. */
export const MSG_SEM_EXCLUIDAS = 'A seção Excluídas ainda não está ativa no banco de dados (falta aplicar a migração 44 no Supabase).';

/** O banco ainda não recebeu a migração 56: a aba Vencidas e o "Apagar de vez" de empresa vencida não existem. */
export const MSG_SEM_VENCIDAS = 'A aba Vencidas ainda não está ativa no banco de dados (falta aplicar a migração 56 no Supabase).';

/** O banco ainda não recebeu a migração 45: contrato por tipo de usuário e congelar empresa não existem. */
export const MSG_SEM_CONTRATO = 'O contrato por tipo de usuário e o congelamento ainda não estão ativos no banco de dados (falta aplicar a migração 45 no Supabase).';

/** O banco ainda não recebeu a migração 46: chamados e o marcador de pessoa física não existem. */
export const MSG_SEM_CHAMADOS = 'Os chamados ainda não estão ativos (falta aplicar a migração 46 no Supabase e publicar a função "chamado").';
/** O banco ainda não recebeu a migração 47: auditoria do operador e visão geral não existem. */
export const MSG_SEM_AUDITORIA = 'A auditoria e a visão geral ainda não estão ativas (falta aplicar a migração 47 no Supabase).';
/** O banco ainda não recebeu a migração 49 (ou a função de link não foi publicada): a cobrança pelo Mercado Pago não existe. */
export const MSG_SEM_COBRANCA = 'A cobrança ainda não está ativa (falta aplicar a migração 49 no Supabase e publicar as funções "cobranca-link" e "cobranca-webhook").';
/** A função "cobranca-estorno" ou a migração 51 ainda não estão no ar: o botão de devolver não funciona. */
export const MSG_SEM_DEVOLUCAO = 'A devolução pelo painel ainda não está ativa (falta aplicar a migração 51 no Supabase e publicar a função "cobranca-estorno").';
/** A migração 52 ou a função "nota-fiscal" ainda não estão no ar: a nota fiscal não funciona. */
export const MSG_SEM_NOTA = 'A nota fiscal ainda não está ativa (falta aplicar a migração 52 no Supabase e publicar a função "nota-fiscal").';
export const MSG_SEM_ASSINATURA = 'A renovação no cartão ainda não está ativa (falta aplicar a migração 54 no Supabase e publicar a função "assinatura").';
export const MSG_SEM_PESSOA_FISICA = 'O marcador de pessoa física ainda não está ativo no banco de dados (falta aplicar a migração 46 no Supabase).';

/** A mensagem de erro diz que a tabela não existe (PostgREST: "Could not find the table…"; Postgres: "relation … does not exist"). */
export function tabelaAusente(msg: string, nome: string): boolean {
  return msg.includes(nome) && (/could not find the table/i.test(msg) || /relation .* does not exist/i.test(msg));
}

/** A mensagem de erro diz que a função do banco não existe (PostgREST: "Could not find the function…"; Postgres: "function … does not exist"). */
export function funcaoAusente(msg: string, nome: string): boolean {
  return msg.includes(nome) && (/could not find the function/i.test(msg) || /function .* does not exist/i.test(msg));
}

interface CardAntigo { excluida_em?: string | null }
interface PainelAntigo<C extends CardAntigo> { itens: C[]; total_excluidas?: number }

/** Resposta da versão anterior de painel_empresas, completada com o que a versão nova traz. */
export function painelDaVersaoAntiga<C extends CardAntigo, P extends PainelAntigo<C>>(r: P): P & { total_excluidas: number; excluidas_indisponivel: true; itens: (C & { excluida_em: string | null })[] } {
  return { ...r, total_excluidas: 0, excluidas_indisponivel: true, itens: r.itens.map(i => ({ ...i, excluida_em: i.excluida_em ?? null })) };
}
