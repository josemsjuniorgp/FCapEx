// Texto do resumo da exclusão automática e leitura dos limites (sem dependência de Deno: o mesmo arquivo é testado pelo vitest).

export interface Excluida { empresa: string; arquivos: number; contas: number }
export interface Falha { empresa: string; motivo: string }

/** Quantas empresas apagar por execução: padrão 3, mínimo 1, máximo 20 (limita o estrago se algo estiver errado). */
export function maximoPorExecucao(valor: string | null | undefined): number {
  const n = Math.floor(Number(valor));
  return Number.isFinite(n) && n >= 1 ? Math.min(n, 20) : 3;
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Resumo para o responsável pelo sistema. Devolve null quando não há nada a contar. */
export function montarRelatorio(excluidas: Excluida[], falhas: Falha[]): { assunto: string; texto: string } | null {
  if (!excluidas.length && !falhas.length) return null;
  const linhas: string[] = ['Exclusão automática dos dados vencidos (plano Individual vencido e conta Grátis inativa).', ''];
  if (excluidas.length) {
    linhas.push(`${plural(excluidas.length, 'empresa excluída', 'empresas excluídas')}:`);
    for (const e of excluidas) linhas.push(`- ${e.empresa}: ${plural(e.arquivos, 'arquivo', 'arquivos')} da biblioteca e ${plural(e.contas, 'conta de acesso', 'contas de acesso')} apagados`);
    linhas.push('');
  }
  if (falhas.length) {
    linhas.push(`${plural(falhas.length, 'falha', 'falhas')} (a exclusão será tentada de novo no próximo dia, se a empresa ainda estiver vencida):`);
    for (const f of falhas) linhas.push(`- ${f.empresa}: ${f.motivo}`);
    linhas.push('');
  }
  linhas.push('Cada exclusão fica registrada na tabela exclusoes_plano.');
  const assunto = `[FCapEx] Exclusão automática: ${excluidas.length} empresa(s) excluída(s)${falhas.length ? `, ${falhas.length} falha(s)` : ''}`;
  return { assunto, texto: linhas.join('\n') };
}
