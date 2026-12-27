/**
 * Assinatura mensal no cartão (Mercado Pago "Assinaturas"; plano Empresa, ciclo mensal): regras puras do painel, sem rede.
 * O banco repete as conferências (criar_assinatura): aqui é só para avisar cedo e escrever a situação em português.
 */
import { MINIMO_USUARIOS_EMPRESA } from './contrato';
import type { CompradorForm } from './notaFiscal';

export type SituacaoAssinatura = 'aguardando' | 'ativa' | 'pausada' | 'cancelada';

export interface AssinaturaDoPainel {
  id: string; criado_em: string; descricao: string; valor_centavos: number;
  usuarios_admin: number; usuarios_padrao: number; usuarios_premium: number; pagador_email: string;
  comprador: CompradorForm | { nome?: string } | null; status: SituacaoAssinatura; link_assinatura: string | null;
  inicio_em: string | null; ativada_em: string | null; cancelada_em: string | null; proxima_cobranca: string | null; ultima_cobranca_em: string | null;
  ultima_falha: string | null; pendencia: string | null; mensalidades_pagas: number;
}

const dataBr = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

/** Situação em português, com a classe do selo (p-ok, p-warn, p-err, p-mut) e uma frase do que fazer ou esperar. */
export function situacaoDaAssinatura(a: Pick<AssinaturaDoPainel, 'status' | 'link_assinatura' | 'proxima_cobranca' | 'inicio_em' | 'ultima_falha' | 'mensalidades_pagas'>): { texto: string; cls: string; detalhe: string } {
  switch (a.status) {
    case 'aguardando':
      return a.link_assinatura
        ? { texto: 'Aguardando o cartão do cliente', cls: 'p-warn', detalhe: 'O cliente precisa abrir o link, entrar na conta do Mercado Pago com o e-mail informado e confirmar o cartão.' }
        : { texto: 'Falta gerar o link', cls: 'p-warn', detalhe: 'Gere o link e envie ao cliente.' };
    case 'ativa': {
      const prox = a.proxima_cobranca ? `Próxima cobrança em ${dataBr(a.proxima_cobranca)}.` : (a.inicio_em ? `A primeira cobrança é em ${dataBr(a.inicio_em)}.` : 'Aguardando a primeira cobrança.');
      const falha = a.ultima_falha ? ` Atenção: ${a.ultima_falha}` : '';
      return { texto: 'Assinatura ativa', cls: a.ultima_falha ? 'p-warn' : 'p-ok', detalhe: `${prox}${falha}` };
    }
    case 'pausada':
      return { texto: 'Assinatura pausada', cls: 'p-err', detalhe: 'O Mercado Pago pausou as cobranças (em geral por falha no cartão). Enquanto estiver pausada o plano não é estendido; o cliente pode atualizar o cartão no Mercado Pago.' };
    case 'cancelada':
      return { texto: 'Assinatura cancelada', cls: 'p-mut', detalhe: 'Não há novas cobranças. O plano já pago vale até o fim do período.' };
  }
}

/** Pode pedir o link ao Mercado Pago (ainda aguardando e sem link). */
export const podeGerarLinkAssinatura = (a: Pick<AssinaturaDoPainel, 'status' | 'link_assinatura'>) => a.status === 'aguardando' && !a.link_assinatura;
/** Pode cancelar (qualquer assinatura que não esteja cancelada). */
export const podeCancelarAssinatura = (a: Pick<AssinaturaDoPainel, 'status'>) => a.status !== 'cancelada';
/** Em andamento: ocupa o lugar da única assinatura da empresa. */
export const assinaturaEmAndamento = (a: Pick<AssinaturaDoPainel, 'status'>) => a.status !== 'cancelada';

/** Primeiro problema do pedido de assinatura (ou null). */
export function erroDaAssinatura(o: { padrao: number; premium: number; valorCentavos: number | null; email: string }): string | null {
  if (o.padrao < 0 || o.premium < 0) return 'Informe as vagas de usuário padrão e premium.';
  if (o.padrao + o.premium < MINIMO_USUARIOS_EMPRESA) return `O plano Empresa precisa de no mínimo ${MINIMO_USUARIOS_EMPRESA} usuários (padrão + premium).`;
  if (o.valorCentavos === null || o.valorCentavos <= 0) return 'Informe um valor mensal válido (por exemplo 3.500,00).';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email.trim()) || o.email.trim().length > 200) return 'Informe o e-mail da conta do Mercado Pago de quem vai pagar.';
  return null;
}
