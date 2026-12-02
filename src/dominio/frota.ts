/**
 * Montador de frota e equipamentos móveis: custo do ativo (compra financiada ou locação informada) + manutenção por hora + diesel por hora.
 *   Ativo, compra: parcela anual de um financiamento (taxa e prazo) — parcela = valor × i ÷ (1 − (1 + i)^−n).
 *   Ativo, locação: valor mensal informado × 12.
 *   "Locação de equipamentos" (fixo) = (ativo + manutenção) × (1 + margem); "Diesel" (variável) = litros × preço do litro.
 * A mão de obra dos operadores fica no montador de mão de obra (vínculo terceiro).
 */
import { GRUPO_DIESEL, GRUPO_LOCACAO } from './opexCusto';

export type ModoAtivo = 'compra' | 'locacao';
export interface EquipFrota {
  id: string; nome: string; area: string;
  quantidade: number;
  modo: ModoAtivo;
  valor: number;        // compra: valor do ativo por unidade (R$); locação: valor mensal por unidade (R$/mês)
  horasAno: number;     // horas trabalhadas por ano, por unidade
  dieselLh: number;     // consumo de diesel (litros por hora)
  manutHora: number;    // manutenção: peças e serviços (R$ por hora)
}
export interface ParamsFrota { taxa: number; prazoAnos: number; margem: number; precoDiesel: number }
export interface MontadorFrota { tipo: 'frota'; params: ParamsFrota; equipamentos: EquipFrota[] }

export const PARAMS_FROTA_PADRAO: ParamsFrota = { taxa: 0.09, prazoAnos: 5, margem: 0.25, precoDiesel: 0 };
export const MONTADOR_FROTA_PADRAO: MontadorFrota = { tipo: 'frota', params: PARAMS_FROTA_PADRAO, equipamentos: [] };

const num = (v: unknown, p: number) => (typeof v === 'number' && Number.isFinite(v) ? v : p);
const nn = (v: unknown, p: number) => Math.max(0, num(v, p));

export function normalizarMontadorFrota(raw: unknown): MontadorFrota | null {
  if (!raw || typeof raw !== 'object' || (raw as { tipo?: unknown }).tipo !== 'frota') return null;
  const r = raw as { params?: Partial<ParamsFrota>; equipamentos?: unknown };
  const p = r.params ?? {};
  const equipamentos: EquipFrota[] = Array.isArray(r.equipamentos) ? r.equipamentos.filter(e => e && typeof e === 'object').map((e, i) => {
    const x = e as Partial<EquipFrota>;
    return {
      id: typeof x.id === 'string' && x.id ? x.id : `e${i}`, nome: String(x.nome ?? '').slice(0, 120), area: String(x.area ?? '').slice(0, 80),
      quantidade: nn(x.quantidade, 1), modo: x.modo === 'locacao' ? 'locacao' : 'compra', valor: nn(x.valor, 0),
      horasAno: nn(x.horasAno, 0), dieselLh: nn(x.dieselLh, 0), manutHora: nn(x.manutHora, 0),
    };
  }) : [];
  return {
    tipo: 'frota',
    params: {
      taxa: Math.min(1, nn(p.taxa, PARAMS_FROTA_PADRAO.taxa)), prazoAnos: Math.max(1, Math.round(nn(p.prazoAnos, PARAMS_FROTA_PADRAO.prazoAnos))),
      margem: Math.min(5, nn(p.margem, PARAMS_FROTA_PADRAO.margem)), precoDiesel: nn(p.precoDiesel, PARAMS_FROTA_PADRAO.precoDiesel),
    },
    equipamentos,
  };
}

/** Parcela anual de um financiamento (price): valor × i ÷ (1 − (1+i)^−n); sem juros, valor ÷ n. */
export function parcelaAnual(valor: number, taxa: number, anos: number): number {
  const n = Math.max(1, anos);
  if (taxa <= 0) return valor / n;
  return valor * taxa / (1 - Math.pow(1 + taxa, -n));
}

export interface ResEquip {
  equip: EquipFrota;
  capitalAnual: number;     // ativo: parcela do financiamento ou locação × 12 (todas as unidades)
  manutAnual: number;       // manutenção (todas as unidades)
  locacaoAnual: number;     // (ativo + manutenção) × (1 + margem)
  litros: number;           // diesel por ano (todas as unidades)
  dieselAnual: number;      // litros × preço do diesel
  totalAnual: number;
}
export interface ResFrota {
  equipamentos: ResEquip[];
  unidades: number; locacao: number; diesel: number; litros: number; total: number;
  porArea: { area: string; locacao: number; diesel: number; total: number }[];
  semPrecoDiesel: boolean;  // há consumo de diesel mas o preço do litro está zerado
}

export function calcularFrota(m: MontadorFrota): ResFrota {
  const { taxa, prazoAnos, margem, precoDiesel } = m.params;
  const equipamentos: ResEquip[] = m.equipamentos.map(equip => {
    const capitalAnual = equip.quantidade * (equip.modo === 'compra' ? parcelaAnual(equip.valor, taxa, prazoAnos) : equip.valor * 12);
    const manutAnual = equip.quantidade * equip.horasAno * equip.manutHora;
    const locacaoAnual = (capitalAnual + manutAnual) * (1 + margem);
    const litros = equip.quantidade * equip.horasAno * equip.dieselLh;
    const dieselAnual = litros * precoDiesel;
    return { equip, capitalAnual, manutAnual, locacaoAnual, litros, dieselAnual, totalAnual: locacaoAnual + dieselAnual };
  });
  const soma = (f: (e: ResEquip) => number) => equipamentos.reduce((s, e) => s + f(e), 0);
  const areas = new Map<string, { area: string; locacao: number; diesel: number; total: number }>();
  for (const e of equipamentos) {
    const area = e.equip.area.trim() || 'Sem área';
    const a = areas.get(area) ?? { area, locacao: 0, diesel: 0, total: 0 };
    a.locacao += e.locacaoAnual; a.diesel += e.dieselAnual; a.total += e.totalAnual; areas.set(area, a);
  }
  const litros = soma(e => e.litros);
  return {
    equipamentos, unidades: soma(e => e.equip.quantidade), locacao: soma(e => e.locacaoAnual), diesel: soma(e => e.dieselAnual), litros,
    total: soma(e => e.totalAnual), porArea: [...areas.values()].sort((a, b) => b.total - a.total), semPrecoDiesel: litros > 0 && precoDiesel <= 0,
  };
}

export interface LinhaFrota { montador: 'frota_locacao' | 'frota_diesel'; grupo: string; area: string; descricao: string; comportamento: 'fixo' | 'variavel'; unidade: string; quantidade: number; preco: number }
/** Uma linha de locação (fixa) e uma de diesel (variável) por área; só as que têm custo. */
export function linhasDaFrota(m: MontadorFrota, res: ResFrota): LinhaFrota[] {
  const out: LinhaFrota[] = [];
  const porArea = new Map<string, { locacao: number; litros: number }>();
  for (const e of res.equipamentos) {
    const area = e.equip.area.trim();
    const a = porArea.get(area) ?? { locacao: 0, litros: 0 };
    a.locacao += e.locacaoAnual; a.litros += e.litros; porArea.set(area, a);
  }
  for (const [area, a] of [...porArea.entries()].sort((x, y) => x[0].localeCompare(y[0], 'pt-BR'))) {
    const sufixo = area ? ` · ${area}` : '';
    if (a.locacao > 0) out.push({ montador: 'frota_locacao', grupo: GRUPO_LOCACAO, area, descricao: `Locação de equipamentos${sufixo}`, comportamento: 'fixo', unidade: 'ano', quantidade: 1, preco: a.locacao });
    if (a.litros > 0 && m.params.precoDiesel > 0) out.push({ montador: 'frota_diesel', grupo: GRUPO_DIESEL, area, descricao: `Diesel dos equipamentos${sufixo}`, comportamento: 'variavel', unidade: 'l', quantidade: a.litros, preco: m.params.precoDiesel });
  }
  return out;
}
