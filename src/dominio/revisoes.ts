/**
 * Consulta de revisões já emitidas.
 * Na emissão ficam congelados os itens, o total, os BDIs e uma foto dos parâmetros (câmbio, tributos, fretes, taxas de escalation e
 * datas padrão do Mapa). Assim, reabrir, comparar ou exportar uma revisão antiga dá o mesmo total que foi emitido, mesmo que o dólar
 * ou as alíquotas tenham mudado depois. Revisões emitidas ANTES desta foto existir não a têm: são lidas com os valores de hoje,
 * e a tela avisa quando o total recalculado diverge do emitido.
 */
import type { Cpu } from './cpu';
import type { Bdi, Frete, Parametros, Tributo } from './tipos';
import type { DatasPadrao, Escalation } from './escalation';

/** Foto dos parâmetros do projeto no momento da emissão da revisão. */
export interface FotoParametros {
  cambio: Record<string, number | null>;
  moedas: { codigo: string; nome: string; simbolo: string; cambio_brl: number | null; cambio_por_ano?: Record<string, number> }[];
  tributos: Tributo[];
  fretes: Frete[];
  escalations: Escalation[];
  /** CPUs usadas pelos itens (insumos e taxa de cada um), para o escalation por insumo; ausente em revisões anteriores */
  cpus?: Cpu[];
  datas: DatasPadrao;
}

/**
 * Parâmetros para ler uma revisão emitida: usa a foto dos BDIs e, se houver, a foto de câmbio, tributos, fretes e escalation da emissão
 * (mudanças posteriores no cadastro não a alteram). Sem a foto (revisão anterior a ela), vale o cadastro de hoje.
 */
export function parametrosDaRevisao(p: Parametros, bdisCongelados?: Bdi[] | null, foto?: FotoParametros | null): Parametros {
  const comBdis: Parametros = bdisCongelados?.length
    ? { ...p, bdis: [...bdisCongelados, ...p.bdis.filter(b => !bdisCongelados.some(f => f.id === b.id))] }
    : p;
  if (!foto) return comBdis;
  // câmbio por ano da emissão (sem projeção na foto = sem efeito cambial, mesmo que hoje exista)
  const cambioPorAno = Object.fromEntries(foto.moedas.filter(m => m.cambio_por_ano && Object.keys(m.cambio_por_ano).length).map(m => [m.codigo, m.cambio_por_ano!]));
  return { ...comBdis, cambio: foto.cambio, cambioPorAno, tributos: foto.tributos, fretes: foto.fretes, escalations: foto.escalations, ...(foto.cpus ? { cpus: foto.cpus } : {}) };
}

/** Moedas (para a exportação) com o câmbio da emissão, quando a revisão tem foto. */
export function moedasDaRevisao<M extends { codigo: string; cambio_brl: number | null }>(moedas: M[], foto?: FotoParametros | null): M[] {
  if (!foto) return moedas;
  return moedas.map(m => (m.codigo in foto.cambio ? { ...m, cambio_brl: foto.cambio[m.codigo] } : m));
}

/** Datas padrão do Mapa a usar na leitura de uma revisão: as da emissão, se houver foto; senão as de hoje. */
export const datasDaRevisao = (hoje: DatasPadrao, foto?: FotoParametros | null): DatasPadrao => foto?.datas ?? hoje;

/** O total recalculado hoje difere do total emitido? (o emitido é gravado com 2 casas) */
export function totalDivergente(emitido: number | null, recalculado: number): boolean {
  return emitido !== null && Math.abs(Math.round(recalculado * 100) / 100 - emitido) > 0.01;
}

/** Número da revisão pedida na URL (?rev=N); nulo se ausente ou inválido. */
export function revisaoDaUrl(valor: string | null): number | null {
  if (valor === null || !/^\d+$/.test(valor)) return null;
  return Number(valor);
}
