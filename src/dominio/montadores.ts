/** Montadores de OpEx: o orçamento pode ser gerenciado por um montador (mão de obra ou frota); a configuração fica em opex_orcamentos.montador. */
import { calcularFrota, normalizarMontadorFrota, type MontadorFrota } from './frota';
import { calcularMaoDeObra, normalizarMontador, type MontadorMO } from './maoDeObra';

export type MontadorOpex = MontadorMO | MontadorFrota;
export const normalizarMontadorOpex = (raw: unknown): MontadorOpex | null => normalizarMontador(raw) ?? normalizarMontadorFrota(raw);

/** Texto do cartão do orçamento na lista (duas linhas: o que contém e a divisão do custo). */
export function resumoMontador(m: MontadorOpex, mi: (v: number) => string, plural: (n: number, um: string, varios: string) => string): { contem: string; divisao: string } {
  if (m.tipo === 'mao_de_obra') {
    const r = calcularMaoDeObra(m);
    return { contem: `${plural(m.cargos.length, 'cargo', 'cargos')} · ${plural(r.efetivo, 'pessoa', 'pessoas')}`, divisao: `Próprio ${mi(r.proprio.anual)} · Terceiro ${mi(r.terceiro.anual)}` };
  }
  const r = calcularFrota(m);
  return { contem: `${plural(m.equipamentos.length, 'equipamento', 'equipamentos')} · ${plural(r.unidades, 'unidade', 'unidades')}`, divisao: `Locação ${mi(r.locacao)} · Diesel ${mi(r.diesel)}` };
}
