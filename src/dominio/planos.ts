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
  /** fim do prazo (ISO): daí em diante a empresa fica em somente leitura; nulo = sem prazo. Ausente em banco sem a atualização. */
  plano_fim?: string | null;
  somente_leitura?: boolean;
  /** só no Individual: quando os dados serão excluídos (3 meses depois do fim do prazo) */
  exclusao_prevista?: string | null;
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Tira o prefixo técnico das mensagens de limite do banco. */
export const limpaMensagemDeLimite = (msg: string) => msg.replace(/^.*?(?:LIMITE_PLANO|PLANO_ENCERRADO):\s*/s, '');
/** Mensagem escrita pelo banco para o usuário: limite do plano ou plano encerrado (somente leitura). */
export const ehMensagemDeLimite = (msg: string) => /(?:LIMITE_PLANO|PLANO_ENCERRADO):/.test(msg);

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

// ---------------------------------------------------------------
// Fim do plano: faixa de aviso (30 dias antes) e somente leitura
// ---------------------------------------------------------------

/** Dias de antecedência a partir dos quais a faixa avisa que o plano vai terminar. */
export const DIAS_DE_AVISO = 30;

export type EstadoDoPlano =
  | { tipo: 'sem_prazo' }
  | { tipo: 'ativo'; fim: Date; dias: number }
  | { tipo: 'aviso'; fim: Date; dias: number }
  | { tipo: 'leitura'; fim: Date; exclusao: Date | null; diasParaExclusao: number | null };

const DIA = 86_400_000;
/** Dias inteiros (arredondando para cima) de `de` até `ate`. */
const diasAte = (de: Date, ate: Date) => Math.ceil((ate.getTime() - de.getTime()) / DIA);

/** Em que ponto do prazo a empresa está. O servidor é quem manda (somente_leitura); aqui só se descobre o texto a mostrar. */
export function estadoDoPlano(s: SituacaoPlano | null, agora: Date = new Date()): EstadoDoPlano {
  if (!s || !s.plano_fim) return { tipo: 'sem_prazo' };
  const fim = new Date(s.plano_fim);
  if (Number.isNaN(fim.getTime())) return { tipo: 'sem_prazo' };
  if (s.somente_leitura || fim.getTime() <= agora.getTime()) {
    const exclusao = s.exclusao_prevista ? new Date(s.exclusao_prevista) : null;
    return { tipo: 'leitura', fim, exclusao, diasParaExclusao: exclusao ? Math.max(0, diasAte(agora, exclusao)) : null };
  }
  const dias = diasAte(agora, fim);
  return dias <= DIAS_DE_AVISO ? { tipo: 'aviso', fim, dias } : { tipo: 'ativo', fim, dias };
}

export const dataCurta = (d: Date) => d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const diasTexto = (n: number) => (n === 1 ? '1 dia' : `${n} dias`);

/** Texto da faixa que aparece em todas as telas; nulo = não há o que avisar. */
export function textoDaFaixa(e: EstadoDoPlano, s: SituacaoPlano): string | null {
  const individual = s.plano === 'individual';
  if (e.tipo === 'aviso') {
    return `Seu plano ${s.nome} termina em ${dataCurta(e.fim)} (${diasTexto(e.dias)}). Depois dessa data a empresa passa a somente leitura: você ainda consulta e baixa tudo em Excel, mas não edita.`
      + (individual ? ' Os dados ficam 3 meses em somente leitura e depois são excluídos.' : '')
      + ' Para renovar, escreva para contato@fcapex.com.br.';
  }
  if (e.tipo === 'leitura') {
    return `O plano ${s.nome} terminou em ${dataCurta(e.fim)}: a empresa está em somente leitura. Você pode consultar e baixar tudo em Excel.`
      + (e.exclusao ? ` Os dados serão excluídos em ${dataCurta(e.exclusao)}${e.diasParaExclusao !== null ? ` (${diasTexto(e.diasParaExclusao)})` : ''}.` : '')
      + ' Para voltar a editar, renove o plano: contato@fcapex.com.br.';
  }
  return null;
}
