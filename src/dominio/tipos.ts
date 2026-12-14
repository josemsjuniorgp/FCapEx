import type { Cpu } from './cpu';
import type { Escalation } from './escalation';

/** Item da grade da PX. As chaves seguem as colunas do modelo (ver colunas.ts). */
export interface Item {
  id: string;
  seq: number;          // Nº: ordem de entrada na PX, nunca muda
  titulo: boolean;      // linha de título (agrupador)
  pqdoc: string;        // Documento de Origem
  item: string;         // Item PQ (só visualização)
  area: string;
  subarea: string;
  ativo: string;
  desc: string;
  un: string;
  qtd: number | null;
  prov: number | null;  // fração: 0,10 = 10%
  hh: number | null;
  pacote: string;
  tipo: string;         // F C S T M
  orig: string;         // Natureza: N I
  moeda: string;        // código ISO: BRL, USD, EUR…
  preco: number | null;
  bdi: string | null;   // id do BDI cadastrado (null = "-", sem BDI)
  /** escolha manual por tributo nesta linha (id do tributo → ligado/desligado); ausente = regra do tributo */
  tribLigados: Record<string, boolean>;
  fnac: string | null;  // id do frete nacional escolhido
  fint: string | null;  // id do frete internacional escolhido
  origem: string;       // origem do preço (ver maturidade.ts); '' = não informada
  cpu: string | null;   // id da CPU (composição de preços unitários) que deu o preço; null = preço digitado
  esc: string | null;   // id da taxa de escalation escolhida; null = sem escalation
  dbase: string | null; // data-base do preço (AAAA-MM-DD); null = usa a do Mapa
  dgasto: string | null; // data prevista do gasto (AAAA-MM-DD); null = usa a do Mapa
}

/** Tributo da empresa: alíquota e onde se aplica. */
export interface Tributo {
  id: string;
  nome: string;
  aliquota: number;      // fração: 0,0165 = 1,65%
  fornecimento: boolean; // aplica-se a Tipo F
  servico: boolean;      // aplica-se a Tipos C, S, T, M
  nacional: boolean;     // aplica-se a Natureza N
  importado: boolean;    // aplica-se a Natureza I
}

/** Frete cadastrado pela empresa. */
export interface Frete {
  id: string;
  tipo: 'nacional' | 'internacional';
  nome: string;
  local: string;                      // UF (nacional) ou país de origem (internacional)
  criterio: 'valor' | 'percentual';   // valor único por linha, ou % do valor líquido do item
  valor: number;                      // valor na moeda do frete, ou fração (0,03 = 3%)
  moeda: string;                      // moeda do valor (nacional = BRL)
}

/** Parcela personalizada da composição do BDI (soma-se a AC + S + G + R). */
export interface ParcelaBdi { nome: string; pct: number }

/** BDI cadastrado pela empresa (frações: 0,04 = 4%). */
export interface Bdi {
  id: string;
  nome: string;
  administracao: number; // AC
  seguros: number;       // S
  garantias: number;     // G
  riscos: number;        // R
  financeiras: number;   // DF
  lucro: number;         // L
  extras: ParcelaBdi[];
}

/** Parâmetros de cálculo de cada empresa (vêm do banco). */
export interface Parametros {
  /** câmbio para R$ por código de moeda; moeda ausente ou nula = sem câmbio */
  cambio: Record<string, number | null>;
  tributos: Tributo[];
  fretes: Frete[];
  bdis: Bdi[];
  /** composições de preços unitários (CPU); ausente = nenhuma */
  cpus?: Cpu[];
  /** taxas de escalation; ausente = nenhuma */
  escalations?: Escalation[];
  /** câmbio projetado para R$ por moeda e ano ("USD" → {"2027": 5,9}); ausente = sem projeção (vale o câmbio atual) */
  cambioPorAno?: Record<string, Record<string, number>>;
}

export type Check = 'OK' | 'INCOMPLETO' | 'ERRO' | 'TITULO';

export interface Resultado {
  chk: Check;
  liq: number | null;   // líquido: quantidade × preço × câmbio (R$), sem BDI, tributos e provisão
  fnacv: number | null; // frete nacional (R$)
  fintv: number | null; // frete internacional (R$)
  bdiv: number | null;  // valor do BDI (R$) = líquido × BDI da linha
  base: number | null;  // preço total s/ tributos (R$), com fretes
  trib: number | null;  // soma dos tributos ligados (R$)
  parc: number | null;
  ger: number | null;
  /** fator de escalation (1 + taxa)^anos; null = a linha não tem escalation calculado */
  fesc: number | null;
  /** escalation (R$) = total geral × (fator − 1); null = sem escalation */
  escv: number | null;
  /** fator cambial (câmbio projetado do ano do gasto ÷ câmbio atual); null = moeda sem projeção ou linha sem data do gasto */
  fcamb: number | null;
  /** efeito cambial (R$) = total geral × fator do escalation × (fator cambial − 1); null = sem efeito cambial */
  camv: number | null;
  /** total com escalation e efeito cambial (R$) = total geral + escalation + efeito cambial (igual ao total geral quando não há nenhum) */
  totesc: number | null;
  /** tributos ligados nesta linha (id → ligado) */
  ligados: Record<string, boolean>;
  /** valor de cada tributo ligado (R$) */
  tribs: Record<string, number>;
  /** soma das alíquotas ligadas */
  aliquota: number;
}
