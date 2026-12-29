// Texto do resumo diário das empresas vencidas (sem dependência de Deno: o mesmo arquivo é testado pelo vitest).

export interface EmpresaVencida {
  empresa_nome: string;
  plano: string;
  /** data (AAAA-MM-DD) em que o plano terminou, no horário de Brasília */
  vencida_desde: string;
  dias_vencida: number;
  /** só no plano Individual: fim do prazo de 3 meses em somente leitura (AAAA-MM-DD) */
  exclusao_prevista: string | null;
  avisos_enviados: number;
}

/** Quantas empresas aparecem por extenso no e-mail (o resto vira "e mais N"). */
export const LIMITE_NO_EMAIL = 30;

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const NOMES_PLANO: Record<string, string> = { individual: 'Individual', empresa: 'Empresa', gratis: 'Grátis', ilimitado: 'Ilimitado' };

/** "2026-12-23" vira "23/12/2026". */
export function dataBR(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

/**
 * Resumo para o responsável pelo sistema. Devolve null quando não há empresa aguardando decisão (nesse caso não se manda e-mail).
 * Nada é apagado por esta rotina: o texto diz isso e aponta as três decisões possíveis.
 */
export function montarResumoVencidas(vencidas: EmpresaVencida[]): { assunto: string; texto: string } | null {
  if (!vencidas.length) return null;
  const linhas: string[] = [
    `${vencidas.length === 1 ? 'Há 1 empresa com o plano terminado aguardando' : `Há ${vencidas.length} empresas com o plano terminado aguardando`} a sua decisão na aba "Vencidas" do painel (www.fcapex.com.br). Nada foi apagado.`,
    '',
  ];
  for (const v of vencidas.slice(0, LIMITE_NO_EMAIL)) {
    const partes = [
      `venceu em ${dataBR(v.vencida_desde)} (${v.dias_vencida === 0 ? 'hoje' : `há ${plural(v.dias_vencida, 'dia', 'dias')}`})`,
      ...(v.exclusao_prevista ? [`os 3 meses em somente leitura terminam em ${dataBR(v.exclusao_prevista)}`] : []),
      `${plural(v.avisos_enviados, 'aviso enviado', 'avisos enviados')} por e-mail`,
    ];
    linhas.push(`- ${v.empresa_nome} (plano ${NOMES_PLANO[v.plano] ?? v.plano}): ${partes.join('; ')}`);
  }
  if (vencidas.length > LIMITE_NO_EMAIL) linhas.push(`- e mais ${vencidas.length - LIMITE_NO_EMAIL} no painel`);
  linhas.push(
    '',
    'Para cada uma, você decide:',
    '- Restaurar: renove o contrato (nova data de fim do plano) e a empresa volta para Ativas;',
    '- Mover para Excluídas: a equipe perde o acesso, mas nada é apagado e dá para restaurar;',
    '- Apagar de vez: só com o nome da empresa digitado; não tem volta.',
    '',
    'Este resumo chega uma vez por dia enquanto houver empresas aguardando a sua decisão.',
  );
  const assunto = `[FCapEx] ${plural(vencidas.length, 'empresa vencida aguarda', 'empresas vencidas aguardam')} a sua decisão`;
  return { assunto, texto: linhas.join('\n') };
}
