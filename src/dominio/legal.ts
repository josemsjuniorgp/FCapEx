/**
 * Termos de Uso e Política de Privacidade: versão vigente e dados do responsável.
 * Os campos "PENDENTE" aparecem destacados nas páginas até serem preenchidos aqui (CNPJ, endereço, encarregado, foro).
 * Ao mudar o texto de forma relevante, troque `VERSAO_TERMOS`: o aceite de cada conta guarda a versão aceita.
 */
export const VERSAO_TERMOS = '2026-12-11';
export const PENDENTE = '[a preencher]';

export const RESPONSAVEL = {
  razaoSocial: 'NTEC Educação e Treinamentos Ltda',  // razão social da empresa que opera o FCapEx (no CNPJ: NTEC EDUCACAO E TREINAMENTOS LTDA)
  cnpj: '50.959.187/0001-23',
  endereco: 'Av. Tedinho Alvim, 90, salas 409 e 410, bairro Liberdade, Divinópolis/MG, CEP 35.502-634',
  emailContato: 'contato@fcapex.com.br',          // atendimento e suporte
  emailPrivacidade: 'privacidade@fcapex.com.br',  // encarregado pelo tratamento de dados pessoais (LGPD)
  encarregado: 'Equipe de Privacidade da NTEC Educação e Treinamentos Ltda',  // encarregado como área da empresa, sem nome de pessoa (confirmar na revisão jurídica)
  foro: 'Divinópolis/MG',       // comarca para eventuais disputas (sede da empresa; confirmar na revisão jurídica)
};

/** Metadados gravados na conta ao criar o cadastro: qual versão dos Termos foi aceita e quando. */
export const metadadosAceite = (agora: Date = new Date()) => ({ termos_versao: VERSAO_TERMOS, termos_aceito_em: agora.toISOString() });

/** "2026-12-11" → "11 de dezembro de 2026". */
export function dataPorExtenso(iso: string): string {
  const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const [a, m, d] = iso.split('-').map(Number);
  return `${d} de ${meses[m - 1]} de ${a}`;
}

/** Campos do responsável que ainda estão pendentes (para avisar antes de publicar de verdade). */
export const camposPendentes = () => Object.entries(RESPONSAVEL).filter(([, v]) => v === PENDENTE).map(([k]) => k);
