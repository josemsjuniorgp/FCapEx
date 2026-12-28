import { describe, expect, it } from 'vitest';
import { ACOES_AUDITORIA, detalhesDaAcao, rotuloDaAcao, valorDoContrato } from './auditoria';

describe('auditoria do operador', () => {
  it('rotula cada ação em português', () => {
    expect(rotuloDaAcao('congelar')).toBe('Congelou a empresa');
    expect(rotuloDaAcao('abrir_empresa')).toBe('Abriu a empresa do cliente');
    expect(ACOES_AUDITORIA).toHaveLength(19);
  });
  it('pessoa física depende do valor guardado', () => {
    expect(rotuloDaAcao('pessoa_fisica', { pessoa_fisica: true })).toBe('Marcou como pessoa física');
    expect(rotuloDaAcao('pessoa_fisica', { pessoa_fisica: false })).toBe('Desmarcou pessoa física');
  });
  it('mostra o motivo do congelamento ou avisa que não há', () => {
    expect(detalhesDaAcao({ acao: 'congelar', detalhes: { motivo: 'Pagamento pendente' } })).toEqual(['Motivo: Pagamento pendente']);
    expect(detalhesDaAcao({ acao: 'congelar', detalhes: { motivo: '' } })).toEqual(['Sem motivo informado']);
  });
  it('contrato mostra só o que mudou, em ordem fixa, com plano por extenso e datas curtas', () => {
    const l = detalhesDaAcao({ acao: 'contrato', detalhes: {
      plano_fim: { de: null, para: '2027-12-18T12:00:00Z' },
      plano: { de: 'gratis', para: 'empresa' },
      usuarios_padrao: { de: null, para: 8 },
    } });
    expect(l).toEqual(['Plano: Grátis → Empresa', 'Fim do plano: sem → 18/12/2027', 'Usuários padrão: sem → 8']);
  });
  it('chamado cita número e assunto', () => {
    expect(detalhesDaAcao({ acao: 'resolver_chamado', detalhes: { numero: 7, assunto: 'Dúvida' } })).toEqual(['Chamado nº 7 · Dúvida']);
  });
  it('cobrança mostra plano, valor e parcelas', () => {
    expect(detalhesDaAcao({ acao: 'gerar_cobranca', detalhes: { plano: 'empresa', ciclo: 'anual', valor_centavos: 4200000, parcelas: 12 } }))
      .toEqual(['Plano Empresa anual · R$ 42.000,00 · até 12x no cartão']);
    expect(detalhesDaAcao({ acao: 'cancelar_cobranca', detalhes: { valor_centavos: 149000 } })).toEqual(['R$ 1.490,00']);
    expect(rotuloDaAcao('gerar_cobranca')).toBe('Gerou uma cobrança');
    expect(rotuloDaAcao('devolver_cobranca')).toBe('Devolveu um pagamento');
    expect(detalhesDaAcao({ acao: 'devolver_cobranca', detalhes: { plano: 'empresa', ciclo: 'anual', valor_centavos: 5350000, plano_encerrado: true } })).toEqual(['Plano Empresa anual · R$ 53.500,00 · plano encerrado na hora']);
    expect(detalhesDaAcao({ acao: 'devolver_cobranca', detalhes: { valor_centavos: 149000, plano_encerrado: false } })).toEqual(['R$ 1.490,00 · plano mantido']);
    expect(rotuloDaAcao('dados_nota')).toBe('Informou os dados da nota fiscal');
    expect(rotuloDaAcao('emitir_nota')).toBe('Pediu uma nota fiscal');
    expect(rotuloDaAcao('cancelar_nota')).toBe('Cancelou uma nota fiscal');
    expect(rotuloDaAcao('gerar_assinatura')).toBe('Criou uma renovação no cartão');
    expect(rotuloDaAcao('cancelar_assinatura')).toBe('Cancelou uma renovação no cartão');
    expect(detalhesDaAcao({ acao: 'dados_nota', detalhes: { pedido: 'x' } })).toEqual([]);
    expect(detalhesDaAcao({ acao: 'emitir_nota', detalhes: { valor_centavos: 149000, ambiente: 'producao' } })).toEqual(['R$ 1.490,00']);
    expect(detalhesDaAcao({ acao: 'gerar_assinatura', detalhes: { valor_centavos: 470000, usuarios_padrao: 6, usuarios_premium: 4 } })).toEqual(['R$ 4.700,00 por mês · 6 padrão + 4 premium']);
    expect(detalhesDaAcao({ acao: 'cancelar_assinatura', detalhes: { valor_centavos: 470000 } })).toEqual(['R$ 4.700,00 por mês']);
    expect(detalhesDaAcao({ acao: 'gerar_assinatura', detalhes: { plano: 'individual', meses: 12, valor_centavos: 149000, usuarios_padrao: 0, usuarios_premium: 0 } })).toEqual(['Plano Individual · R$ 1.490,00 por ano']);
    expect(detalhesDaAcao({ acao: 'gerar_assinatura', detalhes: { plano: 'individual', meses: 1, valor_centavos: 16990 } })).toEqual(['Plano Individual · R$ 169,90 por mês']);
    expect(detalhesDaAcao({ acao: 'emitir_nota', detalhes: { valor_centavos: 149000, ambiente: 'homologacao' } })).toEqual(['R$ 1.490,00 · teste, sem valor fiscal']);
    expect(detalhesDaAcao({ acao: 'cancelar_nota', detalhes: { valor_centavos: 149000, numero: '77' } })).toEqual(['Nota nº 77 · R$ 1.490,00']);
  });
  it('ações sem detalhe voltam vazias e valores nulos viram "sem"', () => {
    expect(detalhesDaAcao({ acao: 'abrir_empresa', detalhes: {} })).toEqual([]);
    expect(valorDoContrato('ciclo', null)).toBe('sem');
    expect(valorDoContrato('plano', 'ilimitado')).toBe('Sem limites');
  });
});
