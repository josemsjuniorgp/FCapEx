/**
 * CPU: Composição de Preços Unitários.
 * Um preço unitário que o orçamentista compõe a partir de insumos. O total da CPU é em R$ por unidade da CPU:
 *   Σ coeficiente × preço do insumo × câmbio da moeda do insumo × (1 + perda).
 * O item da grade guarda o preço gravado e o vínculo com a CPU; atualizar o preço a partir da CPU é uma ação do usuário.
 */

export type TipoInsumo = 'material' | 'mao_de_obra' | 'equipamento' | 'servico' | 'outros';
export const TIPOS_INSUMO: { k: TipoInsumo; nome: string }[] = [
  { k: 'material', nome: 'Material' },
  { k: 'mao_de_obra', nome: 'Mão de obra' },
  { k: 'equipamento', nome: 'Equipamento' },
  { k: 'servico', nome: 'Serviço' },
  { k: 'outros', nome: 'Outros' },
];
export const nomeTipoInsumo = (k: string) => TIPOS_INSUMO.find(t => t.k === k)?.nome ?? k;

export interface CpuInsumo {
  id: string;
  ordem: number;
  tipo: TipoInsumo;
  descricao: string;
  unidade: string;
  coef: number | null;   // consumo por unidade da CPU
  preco: number | null;  // preço unitário do insumo, na moeda dele
  moeda: string;
  perda: number;         // fração: 0,05 = 5%
  fonte: string;         // de onde veio o preço (cotação, histórico…)
  /** taxa de escalation própria do insumo (id); em branco = vale a taxa da linha */
  esc?: string | null;
}

export interface Cpu {
  id: string;
  nome: string;
  unidade: string;
  observacao: string;
  insumos: CpuInsumo[];
}

export interface ResultadoCpu {
  /** R$ por unidade da CPU; null quando há problema (insumo incompleto ou sem câmbio) ou não há insumos */
  total: number | null;
  /** soma dos insumos que já dá para calcular (mostra o andamento de uma CPU incompleta) */
  parcial: number;
  /** R$ por unidade da CPU de cada insumo calculável (id do insumo → valor) */
  porInsumo: Record<string, number>;
  /** R$ por tipo de insumo (só os calculáveis) */
  porTipo: Record<TipoInsumo, number>;
  problemas: string[];
}

/** Casas decimais gravadas no preço do item (numeric(20,6)). */
const CASAS = 6;
export const arredondaPreco = (n: number) => Math.round(n * 10 ** CASAS) / 10 ** CASAS;

/** Insumo sem nada preenchido: ignorado (é a linha em branco que o usuário acabou de inserir). */
const emBranco = (i: CpuInsumo) => !i.descricao.trim() && i.coef === null && i.preco === null;

/** Câmbio da moeda para R$; moeda sem câmbio → null. BRL vale 1 mesmo que a tabela não traga. */
export const cambioDe = (cambio: Record<string, number | null>, moeda: string): number | null => {
  const m = (moeda || '').toUpperCase();
  const c = cambio[m] ?? (m === 'BRL' ? 1 : null);
  return c === null || !(c > 0) ? null : c;
};

export function calcularCpu(cpu: Pick<Cpu, 'insumos'>, cambio: Record<string, number | null>): ResultadoCpu {
  const r: ResultadoCpu = {
    total: null, parcial: 0, porInsumo: {},
    porTipo: { material: 0, mao_de_obra: 0, equipamento: 0, servico: 0, outros: 0 }, problemas: [],
  };
  let usados = 0;
  cpu.insumos.forEach((i, n) => {
    if (emBranco(i)) return;
    usados++;
    const nome = i.descricao.trim() || `insumo ${n + 1}`;
    if (i.coef === null) { r.problemas.push(`${nome}: falta o coeficiente`); return; }
    if (i.preco === null) { r.problemas.push(`${nome}: falta o preço`); return; }
    const fx = cambioDe(cambio, i.moeda);
    if (fx === null) { r.problemas.push(`${nome}: sem câmbio para ${i.moeda || 'a moeda'}`); return; }
    const v = i.coef * i.preco * fx * (1 + (i.perda || 0));
    r.porInsumo[i.id] = v; r.porTipo[i.tipo] += v; r.parcial += v;
  });
  if (!usados) r.problemas.push('A CPU ainda não tem insumos');
  else r.total = r.problemas.length ? null : r.parcial;
  return r;
}

/** Preço da CPU na moeda da linha (arredondado como é gravado); null se a CPU tem problema ou a moeda não tem câmbio. */
export function precoNaMoeda(total: number | null, moeda: string, cambio: Record<string, number | null>): number | null {
  if (total === null) return null;
  const fx = cambioDe(cambio, moeda || 'BRL');
  return fx === null ? null : arredondaPreco(total / fx);
}

export type SituacaoCpu = 'atual' | 'desatualizada' | 'cpu-excluida' | 'cpu-incompleta' | 'sem-cambio';

export interface ItemComCpu { id: string; cpu: string | null; preco: number | null; moeda: string }
export interface StatusCpuItem {
  situacao: SituacaoCpu;
  /** preço que a CPU dá hoje, na moeda da linha */
  novo: number | null;
}

/** A linha está de acordo com a CPU? Compara o preço gravado com o que a CPU dá hoje. */
export function statusCpuDoItem(it: ItemComCpu, cpus: Cpu[], cambio: Record<string, number | null>): StatusCpuItem | null {
  if (!it.cpu) return null;
  const cpu = cpus.find(c => c.id === it.cpu);
  if (!cpu) return { situacao: 'cpu-excluida', novo: null };
  const res = calcularCpu(cpu, cambio);
  if (res.total === null) return { situacao: 'cpu-incompleta', novo: null };
  const novo = precoNaMoeda(res.total, it.moeda, cambio);
  if (novo === null) return { situacao: 'sem-cambio', novo: null };
  const igual = it.preco !== null && Math.abs(arredondaPreco(it.preco) - novo) < 5e-7;
  return { situacao: igual ? 'atual' : 'desatualizada', novo };
}

export interface PrecoDesatualizado { id: string; de: number | null; para: number }

/** Linhas cujo preço gravado difere do que a CPU dá hoje (só as que podem ser atualizadas). */
export function precosDesatualizados(itens: ItemComCpu[], cpus: Cpu[], cambio: Record<string, number | null>): PrecoDesatualizado[] {
  const out: PrecoDesatualizado[] = [];
  for (const it of itens) {
    const s = statusCpuDoItem(it, cpus, cambio);
    if (s?.situacao === 'desatualizada' && s.novo !== null) out.push({ id: it.id, de: it.preco, para: s.novo });
  }
  return out;
}

export const ROTULO_SITUACAO_CPU: Record<SituacaoCpu, string> = {
  atual: 'Preço de acordo com a CPU',
  desatualizada: 'A CPU mudou: o preço da linha está desatualizado',
  'cpu-excluida': 'A CPU foi excluída: o preço continua gravado, sem vínculo',
  'cpu-incompleta': 'A CPU está incompleta: não dá para atualizar o preço',
  'sem-cambio': 'A moeda da linha não tem câmbio: não dá para atualizar o preço',
};
