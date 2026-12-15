// Texto dos avisos de fim de plano (sem dependência de Deno: o mesmo arquivo é testado pelo vitest).

export interface AvisoPlano {
  empresa_nome: string;
  plano: string;                 // 'individual' | 'empresa'
  tipo: 'leitura' | 'exclusao' | 'inatividade';  // começo do somente leitura | exclusão dos dados | conta Grátis sem acesso (exclusão em breve)
  dias: number;                  // marco do aviso: 30, 7 ou 1
  dias_restantes: number;        // dias que realmente faltam
  data_evento: string;           // AAAA-MM-DD (inatividade: o último dia para entrar)
  dias_sem_acesso?: number;      // só no aviso de inatividade
}

export const CONTATO = 'contato@fcapex.com.br';

const esc = (t: string) => t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
/** AAAA-MM-DD -> DD/MM/AAAA */
export const dataBr = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
const prazo = (n: number) => (n === 1 ? '1 dia' : `${n} dias`);
const nomePlano = (p: string) => (p === 'individual' ? 'Individual' : p === 'empresa' ? 'Empresa' : p === 'gratis' ? 'Grátis' : p);

/** Assunto, texto e HTML do e-mail para os administradores da empresa. */
export function montarMensagem(a: AvisoPlano): { assunto: string; texto: string; html: string } {
  const data = dataBr(a.data_evento);
  const nome = a.empresa_nome;
  let assunto: string;
  const par: string[] = [];
  if (a.tipo === 'inatividade') {
    assunto = `[FCapEx] Sua conta Grátis será excluída se você não entrar até ${data}`;
    par.push(`A conta da empresa ${nome} (plano Grátis) está há ${a.dias_sem_acesso ?? 23} dias sem acesso ao FCapEx.`);
    par.push(`Contas do plano Grátis sem acesso por 30 dias são excluídas. Se você não entrar até ${data} (${prazo(a.dias_restantes)}), os dados da conta (projetos, Mapas de Preços, estudos, arquivos da Biblioteca e o seu acesso) serão excluídos de forma definitiva, sem como recuperar.`);
    par.push('Para manter a conta, basta entrar no sistema (www.fcapex.com.br) antes dessa data: qualquer acesso reinicia a contagem. Para guardar o seu trabalho, abra cada Mapa e use Exportar Excel.');
    par.push(`Se você não quer mais usar o FCapEx, não precisa fazer nada. Dúvidas: responda a este e-mail ou escreva para ${CONTATO}.`);
  } else if (a.tipo === 'leitura') {
    assunto = `[FCapEx] Seu plano termina em ${prazo(a.dias_restantes)}: o acesso passará a somente leitura em ${data}`;
    par.push(`O plano ${nomePlano(a.plano)} da empresa ${nome} termina em ${data} (${prazo(a.dias_restantes)}).`);
    par.push('Depois dessa data você continua podendo consultar tudo e baixar os orçamentos em Excel, mas não poderá mais editar nem criar nada.');
    if (a.plano === 'individual') {
      par.push('Os dados ficam disponíveis em somente leitura por 3 meses; depois disso são excluídos. Antes da exclusão avisaremos de novo, 30, 7 e 1 dia antes.');
    } else {
      par.push('Nenhum dado é apagado sem aviso prévio por e-mail e sem a chance de baixá-lo.');
    }
    par.push(`Para renovar ou contratar um novo plano, responda a este e-mail ou escreva para ${CONTATO}.`);
  } else {
    assunto = `[FCapEx] Seus dados serão excluídos em ${prazo(a.dias_restantes)} (${data})`;
    par.push(`O acesso da empresa ${nome} está em somente leitura desde o fim do plano ${nomePlano(a.plano)}. Em ${data} (${prazo(a.dias_restantes)}) os dados da empresa serão excluídos.`);
    par.push('Para guardar o seu trabalho, abra cada Mapa e use Exportar Excel; as revisões emitidas estão em Dados do Mapa, na lista de revisões.');
    par.push(`Para manter os dados, renove o plano antes dessa data: responda a este e-mail ou escreva para ${CONTATO}.`);
  }
  const texto = ['Olá,', '', ...par.flatMap(p => [p, '']), 'Equipe FCapEx'].join('\n');
  const html = `<p>Olá,</p>${par.map(p => `<p>${esc(p)}</p>`).join('')}<p>Equipe FCapEx</p>`;
  return { assunto, texto, html };
}
