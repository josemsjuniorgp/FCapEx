/**
 * Ajuda contextual: para cada tela (ou aba, ou janela) do app, o capítulo do manual que a explica.
 * O "?" ao lado do título abre esse capítulo em outra aba, sem tirar o usuário do que está fazendo.
 * Os slugs são os nomes dos arquivos em docs/manual; um teste garante que todos existem.
 * (Não importa src/ajuda/documentos.ts de propósito: ele carrega todos os textos e só deve ser baixado ao abrir a Ajuda.)
 */
export interface TopicoAjuda { slug: string; rotulo: string }

const T = (slug: string, rotulo: string): TopicoAjuda => ({ slug, rotulo });

export const AJUDA = {
  // telas
  projetos: T('04-clientes-e-projetos', 'Clientes e projetos'),
  biblioteca: T('06-biblioteca-e-importacao', 'Biblioteca e importação da PQ'),
  carteira: T('20-carteira-de-investimentos', 'Carteira de Investimentos'),
  equipe: T('03-equipe-e-permissoes', 'Equipe e permissões'),
  padroes: T('05-padroes-e-parametros', 'Padrões da empresa e parâmetros do projeto'),
  comparar: T('11-revisoes-comparacao-e-saidas', 'Revisões, comparação e saídas'),
  mapa: T('08-a-grade-de-trabalho', 'A grade de trabalho'),
  // abas do projeto
  projetoVisao: T('04-clientes-e-projetos', 'Clientes e projetos'),
  projetoCapex: T('07-criar-um-mapa-de-precos', 'Criar um Mapa de Preços'),
  projetoOpex: T('12-opex-do-projeto', 'OpEx do projeto'),
  projetoCronograma: T('14-cronograma', 'Cronograma'),
  projetoBdi: T('05-padroes-e-parametros', 'Padrões da empresa e parâmetros do projeto'),
  projetoCpu: T('05-padroes-e-parametros', 'Padrões da empresa e parâmetros do projeto'),
  projetoEscalation: T('05-padroes-e-parametros', 'Padrões da empresa e parâmetros do projeto'),
  projetoParametros: T('05-padroes-e-parametros', 'Padrões da empresa e parâmetros do projeto'),
  projetoMaturidade: T('10-maturidade-e-classe-aace', 'Maturidade e classe AACE'),
  projetoNegocio: T('15-criar-o-estudo', 'Criar o estudo (Modelo de Negócio)'),
  // abas do estudo
  estudoPremissas: T('15-criar-o-estudo', 'Criar o estudo (Modelo de Negócio)'),
  estudoCapex: T('16-capex-receitas-e-opex-do-estudo', 'CapEx, receitas e OpEx do estudo'),
  estudoOpex: T('16-capex-receitas-e-opex-do-estudo', 'CapEx, receitas e OpEx do estudo'),
  estudoReceitas: T('16-capex-receitas-e-opex-do-estudo', 'CapEx, receitas e OpEx do estudo'),
  estudoResultados: T('17-resultados', 'Resultados'),
  estudoRisco: T('18-risco-e-cenarios', 'Risco e cenários'),
  estudoRelatorio: T('21-exportar-e-apresentar', 'Exportar e apresentar'),
  // janelas
  novoMapa: T('07-criar-um-mapa-de-precos', 'Criar um Mapa de Preços'),
  importarPq: T('06-biblioteca-e-importacao', 'Biblioteca e importação da PQ'),
  excluirPq: T('06-biblioteca-e-importacao', 'Biblioteca e importação da PQ'),
  copiarDeProjeto: T('05-padroes-e-parametros', 'Padrões da empresa e parâmetros do projeto'),
  novoOrcamentoOpex: T('13-montadores', 'Os montadores'),
  novoEstudo: T('15-criar-o-estudo', 'Criar o estudo (Modelo de Negócio)'),
} as const;

export type ChaveAjuda = keyof typeof AJUDA;

/** Endereço do capítulo no app (a Ajuda só abre com login, como o resto). */
export const rotaAjuda = (c: ChaveAjuda) => `/ajuda/${AJUDA[c].slug}`;
