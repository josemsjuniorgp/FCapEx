/** Dados da Carteira: todos os estudos da empresa já calculados, com cronograma, maturidade e CapEx por ano-calendário. */
import {
  listarClientes, listarEstudos, listarLinhasEstudo, listarProjetos, listarPxs, revisoesDaEmpresa,
  type Cliente, type Estudo, type Projeto,
} from '../dados/api';
import type { Parametros } from '../dominio/tipos';
import { aderencia, type Aderencia } from '../dominio/maturidade';
import { capexPorAnoCalendario } from '../dominio/cronograma';
import {
  calcularEstudo, capexIniPorAno, normalizarCapex, type EntradaEstudo, type ResultadoEstudo,
} from '../dominio/viabilidade';
import { comCronograma, dadosDosMapas, entradaDoEstudo, escalacaoDosMapas, linhasDosOrcamentos, resumoComAreas, type AreaEscalation } from './estudoDados';

/** Escalation e efeito cambial dos Mapas do CapEx de um estudo (R$), com o quadro por Área. */
export interface EscalacaoDoEstudo { esc: number; cam: number; areas: Record<string, AreaEscalation> }

export interface EstudoCarteira {
  estudo: Estudo;
  projeto: Projeto;
  cliente: Cliente | null;
  entrada: EntradaEstudo;
  taxa: number;                         // taxa de desconto do próprio estudo
  r: ResultadoEstudo;                   // resultado à taxa do estudo
  vinculado: boolean;                   // usa o cronograma do projeto
  transicao: number;                    // parte do ano de transição em operação (0 = sem transição)
  calendario: Record<number, number>;   // CapEx inicial por ano-calendário (R$)
  classe: number | null;
  pctFirme: number | null;              // % do Total geral com preço firme, somando os Mapas do projeto
  ader: Aderencia | null;
  escalacao: EscalacaoDoEstudo;         // escalation e câmbio dos Mapas do CapEx (entram no CapEx só no regime nominal)
}

export interface DadosCarteira { estudos: EstudoCarteira[]; clientes: Cliente[]; projetos: Projeto[] }

export async function carregarCarteira(empresaId: string, parametrosDe: (projetoId: string | null) => { p: Parametros } | null): Promise<DadosCarteira> {
  const [clientes, projetos, pxs, revs, estudos] = await Promise.all([
    listarClientes(empresaId), listarProjetos(empresaId), listarPxs(empresaId), revisoesDaEmpresa(empresaId), listarEstudos(empresaId),
  ]);
  const comEstudo = new Set(estudos.map(e => e.projeto_id));
  const pxsUsados = pxs.filter(x => comEstudo.has(x.projeto_id));
  const mapas = await dadosDosMapas(pxsUsados, revs, id => parametrosDe(id));
  // escalation de todos os Mapas que compõem o CapEx de algum estudo (o regime nominal soma ao CapEx; o Excel mostra o quadro por Área)
  const emEstudo = new Set(estudos.flatMap(e => normalizarCapex(e.capex).mapas));
  const escalacao = await escalacaoDosMapas(pxsUsados.filter(x => emEstudo.has(x.id)), revs, id => parametrosDe(id));
  // maturidade por projeto: preço firme ÷ total, somando os Mapas
  const matProj = new Map<string, { firme: number; total: number }>();
  for (const x of pxsUsados) {
    const m = mapas[x.id]?.mat, cur = matProj.get(x.projeto_id) ?? { firme: 0, total: 0 };
    if (m) { cur.firme += m.firme; cur.total += m.total; }
    matProj.set(x.projeto_id, cur);
  }
  // cronograma só dos projetos que têm estudo vinculado
  const vincProj = [...new Set(estudos.filter(e => normalizarCapex(e.capex).vinculoCronograma).map(e => e.projeto_id))];
  const cronos = Object.fromEntries(await Promise.all(vincProj.map(async pid => {
    const pj = projetos.find(q => q.id === pid);
    const areas = Object.fromEntries(pxsUsados.filter(x => x.projeto_id === pid).map(x => [x.id, mapas[x.id]?.areas ?? {}]));
    return [pid, pj ? await resumoComAreas(pj, areas) : null] as const;
  })));

  const saida: EstudoCarteira[] = [];
  await Promise.all(estudos.map(async e => {
    const projeto = projetos.find(p => p.id === e.projeto_id), par = parametrosDe(e.projeto_id)?.p;
    if (!projeto || !par) return;
    const capex = normalizarCapex(e.capex);
    const tot = Object.fromEntries(pxsUsados.map(x => [x.id, mapas[x.id]?.total ?? 0]));
    const crono = cronos[e.projeto_id] ?? null;
    const [linhas, orc] = await Promise.all([listarLinhasEstudo(e.id), linhasDosOrcamentos(e)]);
    const entrada = entradaDoEstudo(e, linhas, tot, par, orc, crono, escalacao);
    const r = calcularEstudo(entrada);
    const ef = comCronograma(e, crono);
    // CapEx por ano-calendário: exato quando vinculado (atividade a atividade, na escala do CapEx do estudo); senão, proporcional aos dias
    let calendario: Record<number, number>;
    if (ef.vinculado && crono && crono.custoTotal > 0) {
      const k = r.capexTotal / crono.custoTotal;
      calendario = Object.fromEntries(Object.entries(crono.calendario).map(([a, v]) => [Number(a), v * k]));
    } else calendario = capexPorAnoCalendario(capexIniPorAno(entrada), projeto.data_partida);
    const esc: EscalacaoDoEstudo = { esc: 0, cam: 0, areas: {} };
    for (const id of capex.mapas) for (const [nome, a] of Object.entries(escalacao[id]?.areas ?? {})) {
      const t = esc.areas[nome] ?? { itens: 0, parc: 0, ger: 0, esc: 0, cam: 0 };
      t.itens += a.itens; t.parc += a.parc; t.ger += a.ger; t.esc += a.esc; t.cam += a.cam; esc.areas[nome] = t;
      esc.esc += a.esc; esc.cam += a.cam;
    }
    const mt = matProj.get(e.projeto_id), pct = mt && mt.total > 0 ? mt.firme / mt.total : null;
    saida.push({
      estudo: e, projeto, cliente: clientes.find(c => c.id === projeto.cliente_id) ?? null, entrada, taxa: entrada.premissas.taxa, r,
      vinculado: capex.vinculoCronograma === true && !!crono, transicao: ef.fracaoTransicao, calendario,
      classe: projeto.classe, pctFirme: pct, ader: aderencia(pct, projeto.classe), escalacao: esc,
    });
  }));
  saida.sort((a, b) => a.estudo.nome.localeCompare(b.estudo.nome));
  return { estudos: saida, clientes, projetos };
}
