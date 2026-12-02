/**
 * Montador de mão de obra: cargos × turnos × salário × fator de encargos → efetivo e custo anual.
 * Regime de turno recebe a cobertura de férias e a reserva (afastamentos e rotatividade); o administrativo não.
 * Os custos viram linhas fixas do orçamento de OpEx, uma por vínculo e área (grupo "Mão de obra própria" / "terceirizada").
 */
import { GRUPO_MO_PROPRIA, GRUPO_MO_TERCEIRA } from './opexCusto';

export type Vinculo = 'proprio' | 'terceiro';
export type Regime = 'turno' | 'adm';
export interface CargoMO {
  id: string; funcao: string; vinculo: Vinculo; area: string; regime: Regime;
  posicoes: number;     // pessoas por turno (ou total, no regime administrativo)
  turnos: number;       // quantidade de turnos (turmas); no administrativo vale sempre 1
  salario: number;      // salário base mensal (R$)
}
export interface ParamsMO { turnosPadrao: number; ferias: number; reserva: number; fatorProprio: number; fatorTerceiro: number }
export interface MontadorMO { tipo: 'mao_de_obra'; params: ParamsMO; cargos: CargoMO[] }

export const PARAMS_MO_PADRAO: ParamsMO = { turnosPadrao: 4, ferias: 1 / 12, reserva: 0.05, fatorProprio: 2.4, fatorTerceiro: 3.2 };
export const MONTADOR_MO_PADRAO: MontadorMO = { tipo: 'mao_de_obra', params: PARAMS_MO_PADRAO, cargos: [] };

const num = (v: unknown, p: number) => (typeof v === 'number' && Number.isFinite(v) ? v : p);
const nn = (v: unknown, p: number) => Math.max(0, num(v, p));

/** Completa a configuração vinda do banco (campos ausentes ou inválidos = padrão). */
export function normalizarMontador(raw: unknown): MontadorMO | null {
  if (!raw || typeof raw !== 'object' || (raw as { tipo?: unknown }).tipo !== 'mao_de_obra') return null;
  const r = raw as { params?: Partial<ParamsMO>; cargos?: unknown };
  const p = r.params ?? {};
  const cargos: CargoMO[] = Array.isArray(r.cargos) ? r.cargos.filter(c => c && typeof c === 'object').map((c, i) => {
    const x = c as Partial<CargoMO>;
    const regime: Regime = x.regime === 'adm' ? 'adm' : 'turno';
    return {
      id: typeof x.id === 'string' && x.id ? x.id : `c${i}`, funcao: String(x.funcao ?? '').slice(0, 120),
      vinculo: x.vinculo === 'terceiro' ? 'terceiro' : 'proprio', area: String(x.area ?? '').slice(0, 80), regime,
      posicoes: nn(x.posicoes, 1), turnos: regime === 'adm' ? 1 : Math.max(1, Math.round(nn(x.turnos, 1))), salario: nn(x.salario, 0),
    };
  }) : [];
  return {
    tipo: 'mao_de_obra',
    params: {
      turnosPadrao: Math.max(1, Math.round(nn(p.turnosPadrao, PARAMS_MO_PADRAO.turnosPadrao))),
      ferias: Math.min(1, nn(p.ferias, PARAMS_MO_PADRAO.ferias)), reserva: Math.min(1, nn(p.reserva, PARAMS_MO_PADRAO.reserva)),
      fatorProprio: nn(p.fatorProprio, PARAMS_MO_PADRAO.fatorProprio), fatorTerceiro: nn(p.fatorTerceiro, PARAMS_MO_PADRAO.fatorTerceiro),
    },
    cargos,
  };
}

export interface ResCargo { cargo: CargoMO; base: number; efetivo: number; mensal: number; anual: number }
export interface ResMO {
  cargos: ResCargo[];
  efetivo: number; anual: number;
  proprio: { efetivo: number; anual: number }; terceiro: { efetivo: number; anual: number };
  porArea: { area: string; turno: number; adm: number; total: number; anual: number }[];
}

export function calcularMaoDeObra(m: MontadorMO): ResMO {
  const cob = m.params.ferias + m.params.reserva;
  const cargos: ResCargo[] = m.cargos.map(cargo => {
    const base = cargo.posicoes * (cargo.regime === 'adm' ? 1 : cargo.turnos);
    const efetivo = cargo.regime === 'turno' ? Math.ceil(base * (1 + cob) - 1e-9) : Math.ceil(base - 1e-9);
    const fator = cargo.vinculo === 'proprio' ? m.params.fatorProprio : m.params.fatorTerceiro;
    const mensal = efetivo * cargo.salario * fator;
    return { cargo, base, efetivo, mensal, anual: mensal * 12 };
  });
  const por = (v: Vinculo) => cargos.filter(c => c.cargo.vinculo === v).reduce((s, c) => ({ efetivo: s.efetivo + c.efetivo, anual: s.anual + c.anual }), { efetivo: 0, anual: 0 });
  const areas = new Map<string, { area: string; turno: number; adm: number; total: number; anual: number }>();
  for (const c of cargos) {
    const area = c.cargo.area.trim() || 'Sem área';
    const a = areas.get(area) ?? { area, turno: 0, adm: 0, total: 0, anual: 0 };
    if (c.cargo.regime === 'turno') a.turno += c.efetivo; else a.adm += c.efetivo;
    a.total += c.efetivo; a.anual += c.anual; areas.set(area, a);
  }
  const proprio = por('proprio'), terceiro = por('terceiro');
  return {
    cargos, efetivo: proprio.efetivo + terceiro.efetivo, anual: proprio.anual + terceiro.anual, proprio, terceiro,
    porArea: [...areas.values()].sort((a, b) => b.anual - a.anual),
  };
}

export interface LinhaMO { montador: 'mo_proprio' | 'mo_terceiro'; grupo: string; area: string; descricao: string; valor: number }
/** Uma linha de OpEx por vínculo e área (só as que têm custo). */
export function linhasDoMontador(res: ResMO): LinhaMO[] {
  const mapa = new Map<string, LinhaMO>();
  for (const c of res.cargos) {
    if (c.anual <= 0) continue;
    const proprio = c.cargo.vinculo === 'proprio';
    const area = c.cargo.area.trim();
    const chave = `${proprio ? 'p' : 't'}|${area}`;
    const l = mapa.get(chave) ?? {
      montador: proprio ? 'mo_proprio' : 'mo_terceiro', grupo: proprio ? GRUPO_MO_PROPRIA : GRUPO_MO_TERCEIRA, area,
      descricao: `${proprio ? 'Mão de obra própria' : 'Mão de obra terceirizada'}${area ? ` · ${area}` : ''}`, valor: 0,
    } as LinhaMO;
    l.valor += c.anual; mapa.set(chave, l);
  }
  return [...mapa.values()].sort((a, b) => a.montador.localeCompare(b.montador) || a.area.localeCompare(b.area, 'pt-BR'));
}
