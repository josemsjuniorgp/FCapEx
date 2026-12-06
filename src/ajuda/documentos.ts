/**
 * Manual e curso dentro do app: os textos vêm dos arquivos Markdown de docs/manual e docs/curso
 * (um único lugar para editar, o mesmo que vira PDF). Este módulo só é carregado quando alguém abre a Ajuda.
 */
import { normTxt } from '../dominio/normalizacao';

export type Tipo = 'manual' | 'curso';

const brutos = import.meta.glob('../../docs/{manual,curso}/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const imagens = import.meta.glob('../../docs/manual/img/*.png', { query: '?url', import: 'default', eager: true }) as Record<string, string>;

/** Imagem do manual pelo nome do arquivo (ex.: "02-01-entrar.png"). */
export const urlImagem = (nome: string): string | undefined =>
  Object.entries(imagens).find(([k]) => k.endsWith('/' + nome))?.[1];

export interface Doc {
  tipo: Tipo;
  slug: string;        // nome do arquivo sem ".md"
  titulo: string;      // "2. Primeiros passos"
  parte: string;       // grupo no índice
  md: string | null;   // null = ainda não escrito ("em breve")
}

/** Planejado: ordem, partes e títulos (os mesmos dos índices aprovados). Só aparece como "em breve" se o arquivo ainda não existe. */
const PLANO: Record<Tipo, [string, string, string][]> = {
  manual: [
    ['A. Começando', '01-o-que-e-o-fcapex', 'O que é o FCapEx e como ele pensa'],
    ['A. Começando', '02-primeiros-passos', 'Primeiros passos'],
    ['A. Começando', '03-equipe-e-permissoes', 'Equipe e permissões'],
    ['A. Começando', '04-clientes-e-projetos', 'Clientes e projetos'],
    ['A. Começando', '05-padroes-e-parametros', 'Padrões da empresa e parâmetros do projeto'],
    ['B. CapEx (Mapas de Preços)', '06-biblioteca-e-importacao', 'Biblioteca e importação da PQ'],
    ['B. CapEx (Mapas de Preços)', '07-criar-um-mapa-de-precos', 'Criar um Mapa de Preços'],
    ['B. CapEx (Mapas de Preços)', '08-a-grade-de-trabalho', 'A grade de trabalho'],
    ['B. CapEx (Mapas de Preços)', '09-do-preco-ao-total-geral', 'Do preço unitário ao total geral'],
    ['B. CapEx (Mapas de Preços)', '10-maturidade-e-classe-aace', 'Maturidade e classe AACE'],
    ['B. CapEx (Mapas de Preços)', '11-revisoes-comparacao-e-saidas', 'Revisões, comparação e saídas'],
    ['C. OpEx e cronograma', '12-opex-do-projeto', 'OpEx do projeto'],
    ['C. OpEx e cronograma', '13-montadores', 'Os montadores'],
    ['C. OpEx e cronograma', '14-cronograma', 'Cronograma'],
    ['D. Decisão de investimento', '15-criar-o-estudo', 'Criar o estudo (Modelo de Negócio)'],
    ['D. Decisão de investimento', '16-capex-receitas-e-opex-do-estudo', 'CapEx, receitas e OpEx do estudo'],
    ['D. Decisão de investimento', '17-resultados', 'Resultados'],
    ['D. Decisão de investimento', '18-risco-e-cenarios', 'Risco e cenários'],
    ['D. Decisão de investimento', '19-incentivo-e-paradas', 'Incentivo fiscal e paradas de manutenção'],
    ['D. Decisão de investimento', '20-carteira-de-investimentos', 'Carteira de Investimentos'],
    ['D. Decisão de investimento', '21-exportar-e-apresentar', 'Exportar e apresentar'],
    ['E. Apoio', '22-roteiros-e-boas-praticas', 'Roteiros e boas práticas'],
    ['E. Apoio', '23-perguntas-frequentes', 'Perguntas frequentes e solução de problemas'],
    ['E. Apoio', '24-glossario-e-atalhos', 'Glossário e atalhos'],
    ['Anexos', 'anexo-a-caso-completo', 'Anexo A. Caso completo passo a passo'],
    ['Anexos', 'anexo-b-formulas', 'Anexo B. Fórmulas do sistema'],
    ['Anexos', 'anexo-c-limites', 'Anexo C. Limites do modelo'],
  ],
  curso: [
    ['Nivelamento', '00-nivelamento', 'Nivelamento e como usar o curso'],
    ['Parte 1. Orçamento de investimento (CapEx)', '01-estimativa-e-maturidade', 'Estimativa de custos e classes de maturidade'],
    ['Parte 1. Orçamento de investimento (CapEx)', '02-estrutura-do-orcamento', 'Estrutura do orçamento'],
    ['Parte 1. Orçamento de investimento (CapEx)', '03-do-preco-ao-custo-total', 'Do preço ao custo total'],
    ['Parte 1. Orçamento de investimento (CapEx)', '04-analisar-um-orcamento', 'Analisar um orçamento'],
    ['Parte 2. Custos de operação e planejamento', '05-custos-operacionais', 'Custos operacionais (OpEx)'],
    ['Parte 2. Custos de operação e planejamento', '06-planejamento-e-cronograma', 'Planejamento e cronograma'],
    ['Parte 3. Análise de investimento', '07-matematica-financeira', 'Matemática financeira de projetos'],
    ['Parte 3. Análise de investimento', '08-fluxo-de-caixa', 'Fluxo de caixa do projeto'],
    ['Parte 3. Análise de investimento', '09-incerteza-e-risco', 'Incerteza e risco'],
    ['Parte 3. Análise de investimento', '10-decisao-em-portfolio', 'Decisão em portfólio'],
    ['Parte 4. Integração', '11-estudo-de-caso-integrado', 'Estudo de caso integrado'],
    ['Anexos', 'anexo-formulas', 'Anexo. Fórmulas em uma página'],
    ['Anexos', 'anexo-glossario', 'Anexo. Glossário do curso'],
    ['Anexos', 'anexo-banco-de-exercicios', 'Anexo. Banco de exercícios'],
    ['Anexos', 'anexo-leituras', 'Anexo. Leituras sugeridas'],
  ],
};

/** Título de um arquivo Markdown: a primeira linha "# …" (sem o aviso de rascunho). */
const tituloDoMd = (md: string) => md.match(/^#\s+(.+)$/m)?.[1].trim() ?? '';

export const DOCS: Record<Tipo, Doc[]> = {
  manual: lista('manual'), curso: lista('curso'),
};

function lista(tipo: Tipo): Doc[] {
  return PLANO[tipo].map(([parte, slug, planejado]) => {
    const md = Object.entries(brutos).find(([k]) => k.endsWith(`/docs/${tipo}/${slug}.md`))?.[1] ?? null;
    return { tipo, slug, parte, md, titulo: (md && tituloDoMd(md)) || planejado };
  });
}

export const docDe = (tipo: Tipo, slug: string | undefined) => DOCS[tipo].find(d => d.slug === slug) ?? null;
export const primeiroDisponivel = (tipo: Tipo) => DOCS[tipo].find(d => d.md);

export interface Achado { doc: Doc; trecho: string }

/** Busca simples (sem acento e sem diferenciar maiúsculas) no texto dos documentos disponíveis. */
export function buscar(tipo: Tipo, consulta: string): Achado[] {
  const q = normTxt(consulta).toLowerCase().trim();
  if (q.length < 2) return [];
  const out: Achado[] = [];
  for (const doc of DOCS[tipo]) {
    if (!doc.md) continue;
    const texto = doc.md.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`>#|]/g, ' ').replace(/\s+/g, ' ').trim();
    const plano = normTxt(texto).toLowerCase();
    const i = plano.indexOf(q);
    if (i < 0 && !normTxt(doc.titulo).toLowerCase().includes(q)) continue;
    const ini = Math.max(0, i - 50);
    out.push({ doc, trecho: i < 0 ? '' : (ini > 0 ? '… ' : '') + texto.slice(ini, i + q.length + 90).trim() + ' …' });
  }
  return out;
}
