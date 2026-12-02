/**
 * Montador de energia elétrica: cargas (potência instalada × fator de demanda) × horas de operação → MWh por ano → custo.
 *   Demanda (kW) = quantidade × potência instalada × fator de demanda (FD do tipo de carga, editável).
 *   Consumo (MWh/ano) = demanda × horas por ano ÷ 1000; custo = consumo × preço (R$/MWh).
 *   Consumo específico (kWh/t) = consumo ÷ (produtividade × horas gerais), quando a produtividade (t/h) é informada.
 * Os fatores de demanda por tipo de carga seguem a tabela da planilha de energia usada como referência.
 */
import { GRUPO_ENERGIA } from './opexCusto';

export interface TipoCarga { k: string; nome: string; fd: number }
export const TIPOS_CARGA: TipoCarga[] = [
  { k: 'motor', nome: 'Motor de uso geral', fd: 0.8 },
  { k: 'bomba', nome: 'Bomba sem inversor', fd: 0.9 },
  { k: 'bomba_inv', nome: 'Bomba com inversor', fd: 0.9 },
  { k: 'correia', nome: 'Correia transportadora', fd: 0.85 },
  { k: 'eletroima', nome: 'Eletroímã', fd: 1 },
  { k: 'compressor', nome: 'Compressor', fd: 0.7 },
  { k: 'solda', nome: 'Tomada de solda', fd: 0.3 },
  { k: 'valvula', nome: 'Válvula, talha, ponte', fd: 0.3 },
  { k: 'movel', nome: 'Máquina móvel', fd: 0.7 },
  { k: 'ilumina', nome: 'Iluminação e A/C', fd: 1 },
  { k: 'resistencia', nome: 'Resistência em geral', fd: 1 },
  { k: 'outro', nome: 'Outro (FD livre)', fd: 1 },
];
export const fdDoTipo = (k: string) => TIPOS_CARGA.find(t => t.k === k)?.fd ?? 1;

export interface CargaEnergia {
  id: string; nome: string; area: string;
  quantidade: number;
  kw: number;                 // potência instalada por unidade (kW)
  tipo: string;               // chave de TIPOS_CARGA
  fd: number;                 // fator de demanda (0 a 1)
  horasAno: number | null;    // horas por ano; vazio = horas gerais
}
export interface ParamsEnergia { precoMWh: number; horasAno: number; produtividade: number }
export interface MontadorEnergia { tipo: 'energia'; params: ParamsEnergia; cargas: CargaEnergia[] }

export const PARAMS_ENERGIA_PADRAO: ParamsEnergia = { precoMWh: 0, horasAno: 8000, produtividade: 0 };
export const MONTADOR_ENERGIA_PADRAO: MontadorEnergia = { tipo: 'energia', params: PARAMS_ENERGIA_PADRAO, cargas: [] };

const num = (v: unknown, p: number) => (typeof v === 'number' && Number.isFinite(v) ? v : p);
const nn = (v: unknown, p: number) => Math.max(0, num(v, p));

export function normalizarMontadorEnergia(raw: unknown): MontadorEnergia | null {
  if (!raw || typeof raw !== 'object' || (raw as { tipo?: unknown }).tipo !== 'energia') return null;
  const r = raw as { params?: Partial<ParamsEnergia>; cargas?: unknown };
  const p = r.params ?? {};
  const cargas: CargaEnergia[] = Array.isArray(r.cargas) ? r.cargas.filter(c => c && typeof c === 'object').map((c, i) => {
    const x = c as Partial<CargaEnergia>;
    const tipo = TIPOS_CARGA.some(t => t.k === x.tipo) ? String(x.tipo) : 'motor';
    return {
      id: typeof x.id === 'string' && x.id ? x.id : `c${i}`, nome: String(x.nome ?? '').slice(0, 120), area: String(x.area ?? '').slice(0, 80),
      quantidade: nn(x.quantidade, 1), kw: nn(x.kw, 0), tipo, fd: Math.min(1, nn(x.fd, fdDoTipo(tipo))),
      horasAno: x.horasAno === null || x.horasAno === undefined ? null : Math.min(8784, nn(x.horasAno, 0)),
    };
  }) : [];
  return {
    tipo: 'energia',
    params: {
      precoMWh: nn(p.precoMWh, PARAMS_ENERGIA_PADRAO.precoMWh), horasAno: Math.min(8784, nn(p.horasAno, PARAMS_ENERGIA_PADRAO.horasAno)),
      produtividade: nn(p.produtividade, PARAMS_ENERGIA_PADRAO.produtividade),
    },
    cargas,
  };
}

export interface ResCarga { carga: CargaEnergia; instaladaKw: number; demandaKw: number; horas: number; mwhAno: number; custoAnual: number }
export interface ResEnergia {
  cargas: ResCarga[];
  instaladaKw: number; demandaKw: number; mwhAno: number; custoAnual: number;
  kwhPorT: number | null;        // consumo específico; null sem produtividade
  porArea: { area: string; demandaKw: number; mwhAno: number; custoAnual: number }[];
  semPreco: boolean;             // há consumo, mas o preço da energia está zerado
}

export function calcularEnergia(m: MontadorEnergia): ResEnergia {
  const { precoMWh, horasAno, produtividade } = m.params;
  const cargas: ResCarga[] = m.cargas.map(carga => {
    const instaladaKw = carga.quantidade * carga.kw;
    const demandaKw = instaladaKw * carga.fd;
    const horas = carga.horasAno ?? horasAno;
    const mwhAno = demandaKw * horas / 1000;
    return { carga, instaladaKw, demandaKw, horas, mwhAno, custoAnual: mwhAno * precoMWh };
  });
  const soma = (f: (c: ResCarga) => number) => cargas.reduce((s, c) => s + f(c), 0);
  const areas = new Map<string, { area: string; demandaKw: number; mwhAno: number; custoAnual: number }>();
  for (const c of cargas) {
    const area = c.carga.area.trim() || 'Sem área';
    const a = areas.get(area) ?? { area, demandaKw: 0, mwhAno: 0, custoAnual: 0 };
    a.demandaKw += c.demandaKw; a.mwhAno += c.mwhAno; a.custoAnual += c.custoAnual; areas.set(area, a);
  }
  const mwhAno = soma(c => c.mwhAno);
  return {
    cargas, instaladaKw: soma(c => c.instaladaKw), demandaKw: soma(c => c.demandaKw), mwhAno, custoAnual: soma(c => c.custoAnual),
    kwhPorT: produtividade > 0 && horasAno > 0 ? mwhAno * 1000 / (produtividade * horasAno) : null,
    porArea: [...areas.values()].sort((a, b) => b.mwhAno - a.mwhAno), semPreco: mwhAno > 0 && precoMWh <= 0,
  };
}

export interface LinhaEnergia { montador: 'energia'; grupo: string; area: string; descricao: string; unidade: string; quantidade: number; preco: number }
/** Uma linha variável por área (quantidade em MWh × preço do MWh); só com consumo e preço informado. */
export function linhasDaEnergia(m: MontadorEnergia, res: ResEnergia): LinhaEnergia[] {
  if (m.params.precoMWh <= 0) return [];
  return [...res.porArea].filter(a => a.mwhAno > 0).sort((x, y) => x.area.localeCompare(y.area, 'pt-BR')).map(a => {
    const area = a.area === 'Sem área' ? '' : a.area;
    return { montador: 'energia', grupo: GRUPO_ENERGIA, area, descricao: `Energia elétrica${area ? ` · ${area}` : ''}`, unidade: 'MWh', quantidade: a.mwhAno, preco: m.params.precoMWh };
  });
}
