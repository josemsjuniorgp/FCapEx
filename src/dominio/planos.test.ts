import { describe, expect, it } from 'vitest';
import {
  ehMensagemDeLimite, fracaoDeUso, limpaMensagemDeLimite, motivoImportacaoNaoCabe, motivoSemLinha, motivoSemProjeto, motivoSemVaga,
  usoDoPlano, type SituacaoPlano,
} from './planos';

const gratis: SituacaoPlano = { plano: 'gratis', nome: 'Grátis', max_projetos: 1, max_linhas_mapa: 30, max_usuarios: 1, um_por_papel: false, projetos: 1, usuarios: 1, maior_mapa: 12 };
const livre: SituacaoPlano = { plano: 'ilimitado', nome: 'Sem limites', max_projetos: null, max_linhas_mapa: null, max_usuarios: null, um_por_papel: false, projetos: 9, usuarios: 9, maior_mapa: 900 };

describe('planos: avisos antes de estourar o limite', () => {
  it('projeto: Grátis com 1 projeto não cria outro; sem limite sempre cria; enquanto carrega não bloqueia', () => {
    expect(motivoSemProjeto(gratis)).toContain('permite 1 projeto');
    expect(motivoSemProjeto({ ...gratis, projetos: 0 })).toBeNull();
    expect(motivoSemProjeto(livre)).toBeNull();
    expect(motivoSemProjeto(null)).toBeNull();
  });
  it('equipe: Grátis com 1 pessoa não convida; Empresa com vaga convida', () => {
    expect(motivoSemVaga(gratis)).toContain('permite 1 usuário');
    expect(motivoSemVaga({ ...gratis, nome: 'Empresa', max_usuarios: 5, usuarios: 4 })).toBeNull();
    expect(motivoSemVaga({ ...gratis, nome: 'Empresa', max_usuarios: 5, usuarios: 5 })).toContain('permite 5 usuários');
  });
  it('importação: acrescentar soma com as linhas atuais; substituir só conta as novas', () => {
    expect(motivoImportacaoNaoCabe(gratis, 12, 18, false)).toBeNull();                  // 30 cabe
    expect(motivoImportacaoNaoCabe(gratis, 12, 19, false)).toContain('total 31');
    expect(motivoImportacaoNaoCabe(gratis, 28, 30, true)).toBeNull();                   // substitui: só 30 entram
    expect(motivoImportacaoNaoCabe(gratis, 5, 45, true)).toContain('Nada foi alterado');
    expect(motivoImportacaoNaoCabe(livre, 500, 5000, false)).toBeNull();
  });
  it('inserir uma linha: bloqueia só no limite exato', () => {
    expect(motivoSemLinha(gratis, 29)).toBeNull();
    expect(motivoSemLinha(gratis, 30)).toContain('até 30 linhas');
    expect(motivoSemLinha(livre, 10000)).toBeNull();
  });
  it('mensagens do banco: reconhece e limpa o prefixo técnico', () => {
    const m = 'LIMITE_PLANO: O plano Grátis permite 1 projeto nesta empresa.';
    expect(ehMensagemDeLimite(m)).toBe(true);
    expect(limpaMensagemDeLimite(m)).toBe('O plano Grátis permite 1 projeto nesta empresa.');
    expect(ehMensagemDeLimite('outro erro')).toBe(false);
  });
  it('uso do plano para a tela: com limite mostra "x de y"; sem limite, "(sem limite)"', () => {
    expect(usoDoPlano(gratis).map(l => l.texto)).toEqual(['1 de 1 projeto', '1 de 1 pessoa', '12 de 30 linhas']);
    expect(usoDoPlano(livre).map(l => l.texto)).toEqual(['9 (sem limite)', '9 (sem limite)', '900 (sem limite)']);
    expect(fracaoDeUso(12, 30)).toBeCloseTo(0.4);
    expect(fracaoDeUso(40, 30)).toBe(1);
    expect(fracaoDeUso(5, null)).toBeNull();
  });
});
