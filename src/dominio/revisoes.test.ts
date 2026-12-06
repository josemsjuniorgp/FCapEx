import { describe, expect, it } from 'vitest';
import { parametrosDaRevisao, revisaoDaUrl, totalDivergente } from './revisoes';
import type { Bdi, Parametros } from './tipos';

const bdi = (id: string, nome: string): Bdi => ({ id, nome } as unknown as Bdi);
const base = { bdis: [bdi('a', 'Atual A'), bdi('b', 'Atual B')], cambio: { USD: 5 } } as unknown as Parametros;

describe('consulta de revisões emitidas', () => {
  it('lê a revisão com a foto dos BDIs da emissão, sem perder os BDIs que não estavam na foto', () => {
    const foto = [bdi('a', 'Antigo A')];
    const p = parametrosDaRevisao(base, foto);
    expect(p.bdis.map(b => b.nome)).toEqual(['Antigo A', 'Atual B']);
    expect(p.cambio).toBe(base.cambio);                 // câmbio não é congelado: vem do cadastro de hoje
    expect(parametrosDaRevisao(base, null)).toBe(base);
    expect(parametrosDaRevisao(base, [])).toBe(base);
  });
  it('avisa só quando o total recalculado difere do emitido (tolerância de 1 centavo)', () => {
    expect(totalDivergente(8_193_162.87, 8_193_162.87)).toBe(false);
    expect(totalDivergente(8_193_162.87, 8_193_162.8704)).toBe(false);   // o emitido é gravado com 2 casas
    expect(totalDivergente(8_193_162.87, 8_000_000)).toBe(true);
    expect(totalDivergente(null, 123)).toBe(false);                      // revisão sem total gravado: nada a comparar
  });
  it('?rev= só aceita número inteiro', () => {
    expect(revisaoDaUrl('0')).toBe(0);
    expect(revisaoDaUrl('12')).toBe(12);
    expect(revisaoDaUrl(null)).toBeNull();
    expect(revisaoDaUrl('x')).toBeNull();
    expect(revisaoDaUrl('-1')).toBeNull();
    expect(revisaoDaUrl('1.5')).toBeNull();
  });
});
