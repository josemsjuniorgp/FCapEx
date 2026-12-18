/**
 * Termos de Uso e Política de Privacidade: versão vigente e dados do responsável.
 * Os campos "PENDENTE" aparecem destacados nas páginas até serem preenchidos aqui (CNPJ, endereço, encarregado, foro).
 * Ao mudar o texto (de qualquer forma que altere direitos ou deveres), troque `VERSAO_TERMOS` e `RESUMO_MUDANCAS`:
 * quem aceitou outra versão vê a tela de novo aceite no próximo acesso e só continua depois de aceitar.
 */
export const VERSAO_TERMOS = '2026-12-18';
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
  'Plano Empresa com três tipos de usuário: Administrador, usuário premium (vários projetos) e usuário padrão (um único projeto), com vagas definidas em contrato e no mínimo 10 usuários.',
  'Renovação do plano a qualquer momento pelo Administrador; na assinatura mensal, renovação automática (quando a cobrança automática estiver ativa) e cancelamento a qualquer momento.',
  'Quem contrata como pessoa física só exporta em Excel depois dos 7 dias de desistência.',
  'Avisos de fim de plano: 30, 7 e 1 dia no plano anual; 7 e 1 dia no mensal; e um lembrete diário no sistema para baixar as informações antes da exclusão dos dados.',
  'Congelamento da empresa: os dados ficam visíveis, mas nada é alterado, convidado nem baixado até a regularização.',
  'Chamados de suporte abertos dentro do sistema.',
  'A responsabilidade pelo uso dos dados é inteiramente do usuário e da sua empresa.',
  'O plano Individual passa a poder ser contratado por pessoa física, com o direito de desistir em 7 dias (CDC, art. 49).',
  'Deixamos claro que o FCapEx é um sistema: os dados e os resultados são de responsabilidade de quem os cadastra e usa.',
  'Novas cláusulas: capacidade e idade, suspensão e encerramento, suporte e disponibilidade, confidencialidade, licença de uso, incidentes de segurança e nota fiscal.',
  'Registro dos acessos (data, hora e IP) por 6 meses, como manda o Marco Civil da Internet (art. 15).',
  'A Política de Privacidade passa a explicar quando somos controladores e quando somos operadores dos dados.',
  'Os pedidos de contato enviados pelo site são guardados por 30 dias e depois excluídos automaticamente.',
  'Reembolso: depois dos 7 dias de desistência, não há reembolso do período já contratado, salvo falha do serviço ou obrigação legal.',
  'A conta do plano Grátis sem nenhum acesso por 30 dias passa a ser excluída, com aviso por e-mail 7 dias antes; entrar no sistema cancela a exclusão.',
  'O encarregado pelo tratamento de dados pessoais é uma pessoa designada pela NTEC, com contato em privacidade@fcapex.com.br.',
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
