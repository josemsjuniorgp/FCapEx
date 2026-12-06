import { describe, expect, it } from 'vitest';
import { AJUDA, rotaAjuda, type ChaveAjuda } from './ajudaContextual';
import { docDe } from '../ajuda/documentos';

describe('ajuda contextual', () => {
  const chaves = Object.keys(AJUDA) as ChaveAjuda[];

  it('cada tela aponta para um capítulo do manual que existe e está escrito', () => {
    for (const c of chaves) {
      const doc = docDe('manual', AJUDA[c].slug);
      expect(doc, `${c}: capítulo "${AJUDA[c].slug}" não existe no manual`).not.toBeNull();
      expect(doc!.md, `${c}: capítulo "${AJUDA[c].slug}" ainda não foi escrito`).not.toBeNull();
    }
  });

  it('o rótulo do "?" bate com o título do capítulo (renomear o capítulo obriga a revisar o rótulo)', () => {
    for (const c of chaves) {
      const doc = docDe('manual', AJUDA[c].slug)!;
      expect(doc.titulo.toLowerCase(), c).toContain(AJUDA[c].rotulo.toLowerCase().replace(/ \(.*\)$/, ''));
    }
  });

  it('a rota é /ajuda/<capítulo>', () => {
    expect(rotaAjuda('carteira')).toBe('/ajuda/20-carteira-de-investimentos');
    expect(rotaAjuda('estudoRisco')).toBe('/ajuda/18-risco-e-cenarios');
  });
});
