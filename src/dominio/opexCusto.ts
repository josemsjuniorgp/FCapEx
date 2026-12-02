/**
 * OpEx por grupo de custo e por área: o "quadro executivo" de custo por tonelada.
 * Parte das linhas de OpEx do estudo (orçamentos marcados + OpEx adicional), em valores de ano cheio (quantidade × preço × câmbio,
 * sem rampa nem reajuste). Grupos marcados como "destino" (frete, portos, SG&A) ficam fora do custo industrial.
 */
import type { LinhaEstudo } from './viabilidade';

export const SEM_GRUPO = 'Sem grupo';
export const SEM_AREA = 'Sem área';

/** Grupos de custo sugeridos (a ordem é a do quadro). `destino`: custo depois do portão da planta (logística e SG&A). */
export const GRUPOS_CUSTO: { nome: string; destino?: boolean }[] = [
  { nome: 'Matérias-primas' }, { nome: 'Combustíveis e energia térmica' }, { nome: 'Energia elétrica' },
  { nome: 'Diesel (equipamentos móveis)' }, { nome: 'Peças de desgaste' }, { nome: 'Materiais de produção' },
  { nome: 'Transporte por terceiros' }, { nome: 'Mão de obra própria' }, { nome: 'Mão de obra terceirizada' },
  { nome: 'Locação de equipamentos' }, { nome: 'Contratos de manutenção' }, { nome: 'Materiais de manutenção' },
  { nome: 'Frete e logística', destino: true }, { nome: 'Portos e terminais', destino: true }, { nome: 'SG&A / overhead', destino: true },
];
export const AREAS_SUGERIDAS = [
  'Carga e transporte', 'Britagem e preparação', 'Processo principal', 'Expedição e logística', 'Utilidades e apoio', 'Administração',
];
export const GRUPO_MO_PROPRIA = 'Mão de obra própria';
export const GRUPO_LOCACAO = 'Locação de equipamentos';
export const GRUPO_DIESEL = 'Diesel (equipamentos móveis)';
export const GRUPO_ENERGIA = 'Energia elétrica';
export const GRUPO_MO_TERCEIRA = 'Mão de obra terceirizada';

const norm = (t: string) => t.trim().toLocaleLowerCase('pt-BR');
const ehDestino = (grupo: string) => GRUPOS_CUSTO.some(g => g.destino && norm(g.nome) === norm(grupo));
const ordemGrupo = (nome: string) => { const i = GRUPOS_CUSTO.findIndex(g => norm(g.nome) === norm(nome)); return i < 0 ? 1000 : i; };
const ordemArea = (nome: string) => { const i = AREAS_SUGERIDAS.findIndex(a => norm(a) === norm(nome)); return i < 0 ? 1000 : i; };

export type TipoMontador = 'mao_de_obra' | 'frota' | 'energia';
export interface GrupoQuadro { grupo: string; valor: number; linhas: number; montador: boolean; tipoMontador: TipoMontador | null }
export const tipoDoMontador = (m: string | undefined): TipoMontador | null => (m === 'mo_proprio' || m === 'mo_terceiro' ? 'mao_de_obra' : m === 'frota_locacao' || m === 'frota_diesel' ? 'frota' : m === 'energia' ? 'energia' : null);
export interface AreaQuadro { area: string; fixo: number; variavel: number; total: number }
export interface QuadroCusto {
  variavel: GrupoQuadro[]; fixo: GrupoQuadro[]; destino: GrupoQuadro[];
  totalVariavel: number; totalFixo: number; industrial: number; totalDestino: number; ateODestino: number;
  porArea: AreaQuadro[];
  semGrupo: number;                 // valor das linhas sem grupo (já incluído nos totais, no grupo "Sem grupo")
}

/** Valor de ano cheio da linha em R$; null quando a linha não conta (título, sem quantidade/preço). */
export function valorAnoCheio(l: LinhaEstudo, cambio: Record<string, number | null>): number | null {
  if (l.titulo || l.quantidade === null || l.preco === null) return null;
  return l.quantidade * l.preco * (cambio[l.moeda] ?? (l.moeda === 'BRL' ? 1 : 0));
}

export function quadroCusto(linhas: LinhaEstudo[], cambio: Record<string, number | null>): QuadroCusto {
  type Acc = Map<string, GrupoQuadro>;
  const variavel: Acc = new Map(), fixo: Acc = new Map(), destino: Acc = new Map();
  const areas = new Map<string, AreaQuadro>();
  let semGrupo = 0;
  const somar = (m: Acc, grupo: string, v: number, montador: TipoMontador | null) => {
    const chave = norm(grupo);     // "Energia elétrica" e "energia elétrica" são o mesmo grupo (vale o primeiro escrito)
    const g = m.get(chave) ?? { grupo, valor: 0, linhas: 0, montador: true, tipoMontador: montador };
    g.valor += v; g.linhas += 1; g.montador = g.montador && !!montador; if (g.tipoMontador !== montador) g.tipoMontador = null; m.set(chave, g);
  };
  for (const l of linhas) {
    const v = valorAnoCheio(l, cambio);
    if (v === null) continue;
    const grupo = (l.grupo ?? '').trim() || SEM_GRUPO;
    if (grupo === SEM_GRUPO) semGrupo += v;
    const montador = tipoDoMontador(l.montador);
    if (ehDestino(grupo)) { somar(destino, grupo, v, montador); continue; }
    somar(l.comportamento === 'variavel' ? variavel : fixo, grupo, v, montador);
    const area = (l.area ?? '').trim() || SEM_AREA;
    const a = areas.get(area) ?? { area, fixo: 0, variavel: 0, total: 0 };
    if (l.comportamento === 'variavel') a.variavel += v; else a.fixo += v;
    a.total += v; areas.set(area, a);
  }
  const ordenaGrupos = (m: Acc) => [...m.values()].sort((x, y) =>
    (x.grupo === SEM_GRUPO ? 1 : 0) - (y.grupo === SEM_GRUPO ? 1 : 0) || ordemGrupo(x.grupo) - ordemGrupo(y.grupo) || x.grupo.localeCompare(y.grupo, 'pt-BR'));
  const soma = (l: GrupoQuadro[]) => l.reduce((s, g) => s + g.valor, 0);
  const v = ordenaGrupos(variavel), f = ordenaGrupos(fixo), d = ordenaGrupos(destino);
  const totalVariavel = soma(v), totalFixo = soma(f), totalDestino = soma(d);
  return {
    variavel: v, fixo: f, destino: d, totalVariavel, totalFixo, industrial: totalVariavel + totalFixo, totalDestino,
    ateODestino: totalVariavel + totalFixo + totalDestino,
    porArea: [...areas.values()].sort((x, y) =>
      (x.area === SEM_AREA ? 1 : 0) - (y.area === SEM_AREA ? 1 : 0) || ordemArea(x.area) - ordemArea(y.area) || x.area.localeCompare(y.area, 'pt-BR')),
    semGrupo,
  };
}

/** Sugestões para os campos de grupo e área: as da lista padrão + as já usadas nas linhas. */
export function sugestoes(linhas: LinhaEstudo[]) {
  const unicos = (base: string[], usados: string[]) => {
    const vistos = new Set(base.map(norm)); const extra: string[] = [];
    for (const u of usados.map(x => x.trim()).filter(Boolean)) if (!vistos.has(norm(u))) { vistos.add(norm(u)); extra.push(u); }
    return [...base, ...extra.sort((a, b) => a.localeCompare(b, 'pt-BR'))];
  };
  return {
    grupos: unicos(GRUPOS_CUSTO.map(g => g.nome), linhas.map(l => l.grupo ?? '')),
    areas: unicos(AREAS_SUGERIDAS, linhas.map(l => l.area ?? '')),
  };
}
