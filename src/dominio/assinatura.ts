/**
 * Renovação no cartão (Mercado Pago "Assinaturas"), para o plano Individual e o Empresa: automática (a cada 12 meses) ou mensal.
 * Regras puras do painel, sem rede. O banco repete as conferências (criar_renovacao): aqui é só para avisar cedo e escrever tudo em português.
 */
import { MINIMO_USUARIOS_EMPRESA } from './contrato';
import type { CompradorForm } from './notaFiscal';

export type SituacaoAssinatura = 'aguardando' | 'ativa' | 'pausada' | 'cancelada';

export type PlanoDaRenovacao = 'individual' | 'empresa';
/** automatica = renova sozinha a cada 12 meses até cancelar; mensal = o cartão é cobrado todo mês até cancelar. */
export type TipoDeRenovacao = 'automatica' | 'mensal';

export interface AssinaturaDoPainel {
  id: string; criado_em: string; descricao: string; plano: PlanoDaRenovacao; meses: 1 | 12; inicio_previsto: string | null; valor_centavos: number;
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
/** Pode perguntar a situação ao Mercado Pago na hora: a assinatura já existe lá (tem link) e não está cancelada. */
export const podeAtualizarSituacao = (a: Pick<AssinaturaDoPainel, 'status' | 'link_assinatura'>) => a.status !== 'cancelada' && !!a.link_assinatura;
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

/** "por mês" ou "por ano" conforme o período da assinatura. */
export const periodoDaAssinatura = (a: Pick<AssinaturaDoPainel, 'meses'>) => (a.meses === 12 ? 'por ano' : 'por mês');
/** "Renovação automática" ou "Renovação mensal". */
export const nomeDaRenovacao = (a: Pick<AssinaturaDoPainel, 'meses'>) => (a.meses === 12 ? 'Renovação automática' : 'Renovação mensal');

/** Primeiro problema do pedido de renovação (ou null): vagas só contam no Empresa. */
export function erroDaRenovacao(o: { plano: PlanoDaRenovacao; padrao: number; premium: number; valorCentavos: number | null; email: string; primeiraCobranca?: string | null; agora?: number }): string | null {
  if (o.plano === 'empresa') {
    if (o.padrao < 0 || o.premium < 0) return 'Informe as vagas de usuário padrão e premium.';
    if (o.padrao + o.premium < MINIMO_USUARIOS_EMPRESA) return `O plano Empresa precisa de no mínimo ${MINIMO_USUARIOS_EMPRESA} usuários (padrão + premium).`;
  }
  if (o.valorCentavos === null || o.valorCentavos <= 0) return 'Informe um valor válido (por exemplo 1.990,00).';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email.trim()) || o.email.trim().length > 200) return 'Informe o e-mail da conta do Mercado Pago de quem vai pagar.';
  if (o.primeiraCobranca) {   // a mesma janela do banco: de amanhã até 800 dias
    const dias = (new Date(o.primeiraCobranca).getTime() - (o.agora ?? Date.now())) / 86400000;
    if (dias > 800) return 'A primeira cobrança no cartão ficaria a mais de 2 anos daqui. Desmarque "Renovação: somar ao plano atual" ou crie a renovação mais perto do fim do plano.';
  }
  return null;
}

const reais = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ');
const dataPt = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

export interface DadosDoAviso {
  plano: PlanoDaRenovacao; tipo: TipoDeRenovacao;
  valorPrimeiroAno: number | null;       // automática: valor do pagamento do primeiro ano (link)
  parcelas: number;                       // parcelas do primeiro ano
  valorRenovacao: number | null;         // valor cobrado no cartão em cada renovação
  primeiraCobranca: string | null;       // ISO: data da primeira cobrança no cartão (nulo = ao confirmar o cartão)
}

/** Aviso claro para o operador, na tela, ANTES de gerar os links: o que o cliente vai pagar, quando e como. */
export function avisoDaRenovacao(d: DadosDoAviso): { titulo: string; linhas: string[] } {
  const nome = d.plano === 'individual' ? 'Individual' : 'Empresa';
  const quando = d.primeiraCobranca ? `em ${dataPt(d.primeiraCobranca)}` : 'assim que o cliente confirmar o cartão';
  const valor = d.valorRenovacao ? reais(d.valorRenovacao) : 'o valor informado';
  if (d.tipo === 'automatica') {
    return {
      titulo: 'Renovação automática: o cliente recebe 2 links',
      linhas: [
        `1) Primeiro ano${d.valorPrimeiroAno ? ` (${reais(d.valorPrimeiroAno)})` : ''}: o cliente paga pelo link, com cartão${d.parcelas > 1 ? ` em até ${d.parcelas}x` : ' à vista'}, Pix ou boleto.`,
        `2) Renovação: em outro link ele cadastra o cartão. O plano ${nome} renova por mais 12 meses, e assim por diante, até cancelar.`,
        `A renovação é cobrada ${valor} À VISTA no cartão (sem parcelas), ${quando} e depois a cada 12 meses.`,
        'Avise o cliente antes: depois de gerar, a tela mostra uma mensagem pronta para enviar a ele com os dois links e essas condições.',
      ],
    };
  }
  return {
    titulo: 'Renovação mensal: o cartão é cobrado todo mês',
    linhas: [
      `O cliente cadastra o cartão no link e o plano ${nome} é cobrado ${valor} por mês, ${quando}, até alguém cancelar. Não há parcelamento.`,
      'Cada mensalidade paga soma um mês ao plano e a nota fiscal sai sozinha.',
      'Avise o cliente antes: depois de gerar, a tela mostra uma mensagem pronta para enviar a ele com o link e essas condições.',
    ],
  };
}

/** Mensagem pronta para o operador copiar e enviar ao cliente (e-mail ou WhatsApp), com os links e as condições da renovação. */
export function mensagemParaCliente(d: DadosDoAviso & { linkPrimeiroAno: string | null; linkRenovacao: string | null; emailMercadoPago: string }): string {
  const nome = d.plano === 'individual' ? 'Individual' : 'Empresa';
  const valor = d.valorRenovacao ? reais(d.valorRenovacao) : 'o valor combinado';
  const quando = d.primeiraCobranca ? `em ${dataPt(d.primeiraCobranca)}` : 'assim que você confirmar o cartão';
  const conta = `Use a conta do Mercado Pago com o e-mail ${d.emailMercadoPago}.`;
  const cancelar = 'Para cancelar a renovação, é só avisar a nossa equipe: a cobrança seguinte deixa de acontecer.';
  if (d.tipo === 'automatica') {
    return [
      `Olá! Para ativar o seu plano FCapEx ${nome} são dois passos.`,
      '',
      `1) Pagamento do primeiro ano${d.valorPrimeiroAno ? ` (${reais(d.valorPrimeiroAno)})` : ''}: ${d.linkPrimeiroAno ?? '(link a gerar)'}`,
      `   Você escolhe cartão${d.parcelas > 1 ? ` (em até ${d.parcelas}x)` : ''}, Pix ou boleto.`,
      '',
      `2) Renovação automática: ${d.linkRenovacao ?? '(link a gerar)'}`,
      `   Você cadastra o cartão e o plano renova por mais 12 meses, e assim por diante, até você cancelar. O cartão é cobrado ${valor} à vista (sem parcelas), ${quando} e depois a cada 12 meses.`,
      `   ${conta}`,
      '',
      cancelar,
    ].join('\n');
  }
  return [
    `Olá! Para ativar o seu plano FCapEx ${nome} com renovação mensal:`,
    '',
    `Assinatura no cartão: ${d.linkRenovacao ?? '(link a gerar)'}`,
    `Você cadastra o cartão e ele é cobrado ${valor} por mês, ${quando}, até você cancelar. Cada mensalidade paga mantém o plano ativo por mais um mês.`,
    conta,
    '',
    cancelar,
  ].join('\n');
}
