export type TipoColuna = 'seq' | 'in' | 'calc' | 'tax';

export interface Coluna {
  k: string;
  h: string;          // cabeçalho
  g: string;          // grupo
  t: TipoColuna;
  req?: boolean;      // obrigatória para o cálculo
  lock?: boolean;     // não pode ser ocultada
  num?: boolean;
  pct?: boolean;
  dec?: number;
  w?: number;         // largura mínima (px)
  f?: string;         // fórmula (texto de ajuda)
}

export const COLUNAS: Coluna[] = [
  { k: 'seq', h: 'Nº', g: 'Identificação', t: 'seq', lock: true },
  { k: 'pqdoc', h: 'Documento de Origem', g: 'Identificação', t: 'in', w: 170 },
  { k: 'item', h: 'Item PQ', g: 'Identificação', t: 'in', w: 96 },
  { k: 'area', h: 'Área', g: 'Código EAP', t: 'in', w: 70 },
  { k: 'subarea', h: 'Subárea', g: 'Código EAP', t: 'in', w: 80 },
  { k: 'ativo', h: 'Ativo', g: 'Código EAP', t: 'in', w: 110 },
  { k: 'desc', h: 'Descrição', g: 'Item', t: 'in', req: true, lock: true, w: 340 },
  { k: 'un', h: 'Unid', g: 'Item', t: 'in', w: 60 },
  { k: 'qtd', h: 'Quantidade', g: 'Quantidades', t: 'in', num: true, req: true, dec: 2 },
  { k: 'prov', h: 'Provisão eng.', g: 'Quantidades', t: 'in', num: true, pct: true },
  { k: 'hh', h: 'HH', g: 'Quantidades', t: 'in', num: true, dec: 0 },
  { k: 'pacote', h: 'Pacote', g: 'Contratação', t: 'in' },
  { k: 'tipo', h: 'Tipo de Trabalho', g: 'Contratação', t: 'in', req: true, w: 160 },
  { k: 'orig', h: 'Natureza', g: 'Contratação', t: 'in', req: true, w: 130 },
  { k: 'moeda', h: 'Moeda', g: 'Contratação', t: 'in', req: true, w: 130 },
  { k: 'fnac', h: 'Frete nacional', g: 'Frete', t: 'in', w: 190 },
  { k: 'fnacv', h: 'Frete nacional (R$)', g: 'Frete', t: 'calc', f: 'valor do frete (por linha) ou % do valor líquido' },
  { k: 'fint', h: 'Frete internacional', g: 'Frete', t: 'in', w: 190 },
  { k: 'fintv', h: 'Frete internacional (R$)', g: 'Frete', t: 'calc', f: 'valor do frete × câmbio da moeda do frete, ou % do valor líquido' },
  { k: 'origem', h: 'Origem do preço', g: 'Cotação', t: 'in', w: 230 },
  { k: 'cpu', h: 'CPU', g: 'Cotação', t: 'in', w: 220 },
  { k: 'preco', h: 'Preço unit.', g: 'Preço', t: 'in', num: true, req: true, dec: 2 },
  { k: 'bdi', h: 'BDI', g: 'Preço', t: 'in', w: 190 },
  { k: 'bdiv', h: 'BDI (R$)', g: 'Preço', t: 'calc', f: 'valor líquido (qtd × preço × câmbio) × BDI da linha' },
  { k: 'base', h: 'Preço total s/ trib. (R$)', g: 'Preço', t: 'calc', f: 'valor líquido + BDI + fretes' },
  { k: 'trib', h: 'Tributos (R$)', g: 'Tributos', t: 'calc', f: 'parcial − base (soma dos tributos ligados na linha)' },
  { k: 'parc', h: 'Total parcial (R$)', g: 'Totais', t: 'calc', f: 'base + tributos' },
  { k: 'ger', h: 'Total geral (R$)', g: 'Totais', t: 'calc', f: 'parcial × (1 + provisão)', lock: true },
  { k: 'chk', h: 'Check', g: 'Totais', t: 'calc', lock: true },
  { k: 'esc', h: 'Taxa de escalation', g: 'Escalation', t: 'in', w: 190 },
  { k: 'dbase', h: 'Data-base do preço', g: 'Escalation', t: 'in', w: 140 },
  { k: 'dgasto', h: 'Data do gasto', g: 'Escalation', t: 'in', w: 140 },
  { k: 'escv', h: 'Escalation (R$)', g: 'Escalation', t: 'calc', f: 'total geral × ((1 + taxa)^anos − 1), anos entre a data-base e a data do gasto' },
  { k: 'camv', h: 'Efeito cambial (R$)', g: 'Escalation', t: 'calc', f: 'total geral × fator do escalation × (câmbio previsto no ano do gasto ÷ câmbio atual − 1); só moeda com câmbio por ano' },
  { k: 'totesc', h: 'Total com escalation (R$)', g: 'Escalation', t: 'calc', f: 'total geral + escalation + efeito cambial' },
];

export const coluna = (k: string) => COLUNAS.find(c => c.k === k);

/** Colunas com o conteúdo centralizado (na grade e no Excel). */
export const CENTRALIZADAS = ['seq', 'item', 'area', 'subarea', 'ativo', 'un', 'pacote'];

/** Colunas que todo modelo precisa ter. */
export const OBRIGATORIAS = ['seq', 'desc', 'qtd', 'preco', 'ger', 'chk'];

export const OPCOES = {
  tipo: [['F', 'Fornecimento'], ['C', 'Construção'], ['S', 'Serviços'], ['T', 'Turn-key'], ['M', 'Montagem']],
  orig: [['N', 'Nacional'], ['I', 'Importado']],
} as const;

/** Valor usado no cálculo quando a coluna não faz parte do modelo da PX. */
export const PADROES = { un: '', prov: 0, hh: 0, pacote: 'N/A', tipo: 'F', orig: 'N', moeda: 'BRL', bdi: null, fnac: null, fint: null, origem: '', cpu: null, esc: null, dbase: null, dgasto: null } as const;

/** Chave da coluna de um tributo da empresa. */
export const chaveTributo = (id: string) => 'tx:' + id;
export const idDoTributo = (k: string) => (k.startsWith('tx:') ? k.slice(3) : null);

/** Todas as colunas possíveis: as fixas + uma coluna por tributo da empresa (no grupo Tributos, antes do total). */
export function colunasCompletas(tributos: { id: string; nome: string }[]): Coluna[] {
  const out: Coluna[] = [];
  for (const c of COLUNAS) {
    if (c.k === 'trib') for (const t of tributos)
      out.push({ k: chaveTributo(t.id), h: `${t.nome} (R$)`, g: 'Tributos', t: 'tax', w: 120, f: `parcial × alíquota do ${t.nome}, se ligado na linha` });
    out.push(c);
  }
  return out;
}
