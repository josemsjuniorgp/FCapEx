/**
 * Termos de Uso e Política de Privacidade: versão vigente e dados do responsável.
 * Os campos "PENDENTE" aparecem destacados nas páginas até serem preenchidos aqui (CNPJ, endereço, encarregado, foro).
 * Ao mudar o texto (de qualquer forma que altere direitos ou deveres), troque `VERSAO_TERMOS` e `RESUMO_MUDANCAS`:
 * quem aceitou outra versão vê a tela de novo aceite no próximo acesso e só continua depois de aceitar.
 */
export const VERSAO_TERMOS = '2026-12-29';
export const PENDENTE = '[a preencher]';

export const RESPONSAVEL = {
  razaoSocial: 'NTEC Educação e Treinamentos Ltda',  // razão social da empresa que opera o FCapEx (no CNPJ: NTEC EDUCACAO E TREINAMENTOS LTDA)
  cnpj: '50.959.187/0001-23',
  endereco: 'Av. Tedinho Alvim, 90, salas 409 e 410, bairro Liberdade, Divinópolis/MG, CEP 35.502-634',
  emailContato: 'contato@fcapex.com.br',          // atendimento e suporte
  emailPrivacidade: 'privacidade@fcapex.com.br',  // encarregado pelo tratamento de dados pessoais (LGPD)
  encarregado: 'pessoa designada pela NTEC Educação e Treinamentos Ltda',  // encarregado: a NTEC designa a pessoa; ao designar, trocar por "Nome Completo, designado(a) pela NTEC…" (a ANPD pede divulgar a identidade)
  foro: 'Divinópolis/MG',       // comarca para eventuais disputas (sede da empresa; confirmar na revisão jurídica)
};

/** O que mudou nesta versão, em poucas linhas (aparece na tela de novo aceite). Troque junto com `VERSAO_TERMOS`. */
export const RESUMO_MUDANCAS = [
  'Os seus dados passam a ficar guardados em servidores no Brasil (São Paulo). Alguns prestadores, como o envio de e-mails e a hospedagem do site, ainda operam no exterior, e a Política de Privacidade explica as garantias.',
  'O plano Individual passa a ser só para pessoa física, com 4 usuários (um por papel) e renovação automática no cartão a cada 12 meses.',
  'Renovação automática no cartão nos planos Individual e Empresa (a cada 12 meses ou todo mês): antes de você cadastrar o cartão, informamos o valor, a periodicidade e a data da primeira cobrança.',
  'Você pode cancelar a renovação automática a qualquer momento; o plano continua até o fim do período já pago.',
  'Renovação cobrada por engano (depois do cancelamento ou por valor diferente do informado) é devolvida.',
  'Se o cartão for recusado na renovação, o plano não é estendido; você regulariza trocando o cartão ou pagando por link.',
];

/** Metadados gravados na conta ao criar o cadastro: qual versão dos Termos foi aceita e quando. */
export const metadadosAceite = (agora: Date = new Date()) => ({ termos_versao: VERSAO_TERMOS, termos_aceito_em: agora.toISOString() });

/** A conta já aceitou a versão vigente dos Termos? Contas sem aceite gravado (por exemplo, convidadas por e-mail) também precisam aceitar. */
export const aceitouVersaoAtual = (meta: Record<string, unknown> | null | undefined): boolean => meta?.termos_versao === VERSAO_TERMOS;

/** "2026-12-11" → "11 de dezembro de 2026". */
export function dataPorExtenso(iso: string): string {
  const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const [a, m, d] = iso.split('-').map(Number);
  return `${d} de ${meses[m - 1]} de ${a}`;
}

/** Campos do responsável que ainda estão pendentes (para avisar antes de publicar de verdade). */
export const camposPendentes = () => Object.entries(RESPONSAVEL).filter(([, v]) => v === PENDENTE).map(([k]) => k);
