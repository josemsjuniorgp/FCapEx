import { describe, expect, it } from 'vitest';
import {
  ehMensagemDeLimite, estadoDoPlano, fracaoDeUso, textoDaFaixa, limpaMensagemDeLimite, motivoImportacaoNaoCabe, motivoSemLinha, motivoSemProjeto, motivoSemVaga,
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

describe('fim do plano', () => {
  const base: SituacaoPlano = { plano: 'individual', nome: 'Individual', max_projetos: 1, max_linhas_mapa: null, max_usuarios: 4, um_por_papel: true, projetos: 1, usuarios: 1, maior_mapa: 10 };
  const agora = new Date('2027-03-10T15:00:00Z');
  const em = (dias: number) => new Date(agora.getTime() + dias * 86_400_000).toISOString();

  it('sem plano_fim (ou banco sem a atualização) não há prazo', () => {
    expect(estadoDoPlano(base, agora).tipo).toBe('sem_prazo');
    expect(estadoDoPlano({ ...base, plano_fim: null }, agora).tipo).toBe('sem_prazo');
    expect(estadoDoPlano(null, agora).tipo).toBe('sem_prazo');
  });
  it('longe do fim: ativo e sem faixa', () => {
    const e = estadoDoPlano({ ...base, plano_fim: em(90), somente_leitura: false }, agora);
    expect(e.tipo).toBe('ativo');
    expect(textoDaFaixa(e, base)).toBeNull();
  });
  it('a 30 dias ou menos do fim: aviso com a data e os dias', () => {
    const s = { ...base, plano_fim: em(30), somente_leitura: false };
    const e = estadoDoPlano(s, agora);
    expect(e).toMatchObject({ tipo: 'aviso', dias: 30 });
    const t = textoDaFaixa(e, s)!;
    expect(t).toContain('termina em');
    expect(t).toContain('30 dias');
    expect(t).toContain('depois são excluídos');
    expect(estadoDoPlano({ ...s, plano_fim: em(1) }, agora)).toMatchObject({ tipo: 'aviso', dias: 1 });
    expect(textoDaFaixa(estadoDoPlano({ ...s, plano_fim: em(1) }, agora), s)).toContain('(1 dia)');
  });
  it('plano Empresa não fala em exclusão', () => {
    const s = { ...base, plano: 'empresa' as const, nome: 'Empresa', plano_fim: em(10), somente_leitura: false };
    expect(textoDaFaixa(estadoDoPlano(s, agora), s)).not.toContain('excluídos');
  });
  it('depois do fim: somente leitura, com a data da exclusão no Individual', () => {
    const s = { ...base, plano_fim: em(-5), somente_leitura: true, exclusao_prevista: em(85) };
    const e = estadoDoPlano(s, agora);
    expect(e).toMatchObject({ tipo: 'leitura', diasParaExclusao: 85 });
    const t = textoDaFaixa(e, s)!;
    expect(t).toContain('terminou em');
    expect(t).toContain('somente leitura');
    expect(t).toContain('serão excluídos em');
  });
  it('o relógio do navegador não desliga o que o servidor mandou, mas a data vencida também vale', () => {
    // servidor diz que ainda não é somente leitura, mas a data já passou: trata como somente leitura (o banco barra de qualquer forma)
    expect(estadoDoPlano({ ...base, plano_fim: em(-1), somente_leitura: false }, agora).tipo).toBe('leitura');
  });
  it('plano Empresa em somente leitura não tem exclusão', () => {
    const s = { ...base, plano: 'empresa' as const, nome: 'Empresa', plano_fim: em(-2), somente_leitura: true, exclusao_prevista: null };
    const t = textoDaFaixa(estadoDoPlano(s, agora), s)!;
    expect(t).not.toContain('excluídos');
    expect(t).toContain('renove o plano');
  });
});

describe('mensagens do banco', () => {
  it('plano encerrado também sai sem o prefixo técnico', () => {
    const m = 'PLANO_ENCERRADO: O plano desta empresa terminou e o acesso está somente leitura.';
    expect(ehMensagemDeLimite(m)).toBe(true);
    expect(limpaMensagemDeLimite(m)).toBe('O plano desta empresa terminou e o acesso está somente leitura.');
  });
});
