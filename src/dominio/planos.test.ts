import { describe, expect, it } from 'vitest';
import {
  ehMensagemDeLimite, estadoDoPlano, fracaoDeUso, textoDaFaixa, limpaMensagemDeLimite, motivoImportacaoNaoCabe, motivoSemLinha, motivoSemProjeto, motivoSemVaga,
  usoDoPlano, diasDeAviso, motivoSemVagaDoTipo, temVagasPorTipo, tipoComVaga, motivoSemDownload, avisoDeDownload, type SituacaoPlano, type Vagas,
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

describe('plano Empresa: vagas por tipo de usuário', () => {
  const vagas = (a: [number, number], p: [number, number], m: [number, number]): Vagas => ({
    admin: { usado: a[0], total: a[1] }, padrao: { usado: p[0], total: p[1] }, premium: { usado: m[0], total: m[1] },
  });
  const emp = (v: Vagas | null): SituacaoPlano => ({ ...gratis, plano: 'empresa', nome: 'Empresa', max_usuarios: 12, usuarios: 5, vagas: v });

  it('sem contrato por tipo vale a regra geral; com contrato, cada tipo tem a sua cota', () => {
    expect(temVagasPorTipo(emp(null))).toBe(false);
    expect(motivoSemVagaDoTipo(emp(null), 'padrao')).toBeNull();                                  // 5 de 12: cabe
    const cheio = emp(vagas([1, 1], [5, 5], [3, 6]));
    expect(temVagasPorTipo(cheio)).toBe(true);
    expect(motivoSemVagaDoTipo(cheio, 'padrao')).toContain('usuário padrão do contrato (5)');
    expect(motivoSemVagaDoTipo(cheio, 'premium')).toBeNull();
    expect(motivoSemVagaDoTipo(cheio, 'admin')).toContain('1 administrador');
    expect(motivoSemVagaDoTipo(emp(vagas([1, 2], [0, 5], [0, 5])), 'admin')).toBeNull();
  });
  it('o tipo sugerido é premium, ou padrão quando as vagas premium acabaram', () => {
    expect(tipoComVaga(emp(vagas([1, 1], [0, 5], [0, 5])))).toBe('premium');
    expect(tipoComVaga(emp(vagas([1, 1], [0, 5], [5, 5])))).toBe('padrao');
    expect(tipoComVaga(null)).toBe('premium');
  });
  it('a tela Plano mostra administradores, padrão e premium no lugar de "pessoas na empresa"', () => {
    const rotulos = usoDoPlano(emp(vagas([1, 1], [2, 5], [3, 6]))).map(l => l.rotulo);
    expect(rotulos).toEqual(['Projetos', 'Administradores', 'Usuários padrão (1 projeto cada)', 'Usuários premium', 'Maior Mapa de Preços (linhas)']);
    expect(usoDoPlano(emp(null)).map(l => l.rotulo)).toContain('Pessoas na empresa');
  });
});

describe('ciclo do plano e empresa congelada', () => {
  const agora = new Date('2026-12-18T12:00:00Z');
  const em = (dias: number) => new Date(agora.getTime() + dias * 86_400_000).toISOString();
  const emp: SituacaoPlano = { ...gratis, plano: 'empresa', nome: 'Empresa', max_usuarios: 12, usuarios: 5 };
  it('a faixa avisa 30 dias antes no anual e só 7 dias antes no mensal', () => {
    expect(diasDeAviso('anual')).toBe(30);
    expect(diasDeAviso('mensal')).toBe(7);
    expect(diasDeAviso(null)).toBe(30);
    expect(estadoDoPlano({ ...emp, ciclo: 'anual', plano_fim: em(20) }, agora).tipo).toBe('aviso');
    expect(estadoDoPlano({ ...emp, ciclo: 'mensal', plano_fim: em(20) }, agora).tipo).toBe('ativo');
    expect(estadoDoPlano({ ...emp, ciclo: 'mensal', plano_fim: em(7) }, agora)).toMatchObject({ tipo: 'aviso', dias: 7 });
    expect(estadoDoPlano({ ...emp, plano_fim: em(20) }, agora).tipo).toBe('aviso');           // sem ciclo (Individual, contrato antigo): regra do anual
  });
  it('mensagem de empresa congelada sai sem o prefixo técnico', () => {
    const m = 'EMPRESA_CONGELADA: Esta empresa está congelada e só pode ser consultada.';
    expect(ehMensagemDeLimite(m)).toBe(true);
    expect(limpaMensagemDeLimite(m)).toBe('Esta empresa está congelada e só pode ser consultada.');
  });

  it('download: congelada bloqueia; pessoa física só depois dos 7 dias; sem marca, livre', () => {
    const agora = new Date('2026-12-18T12:00:00Z');
    expect(motivoSemDownload(null, agora)).toBeNull();
    expect(motivoSemDownload(livre, agora)).toBeNull();
    expect(motivoSemDownload({ ...livre, congelada: true }, agora)).toContain('congelada');
    expect(motivoSemDownload({ ...livre, pessoa_fisica: true, excel_liberado_em: '2026-12-22T12:00:00Z' }, agora)).toBe('O Excel será liberado em 22/12/2026, depois dos 7 dias de garantia do plano.');
    expect(motivoSemDownload({ ...livre, pessoa_fisica: true, excel_liberado_em: '2026-12-10T12:00:00Z' }, agora)).toBeNull();      // a data já passou
    expect(motivoSemDownload({ ...livre, pessoa_fisica: true, excel_liberado_em: null }, agora)).toBeNull();                          // operador ou já liberado
    expect(motivoSemDownload({ ...livre, congelada: true, pessoa_fisica: true, excel_liberado_em: '2026-12-22T12:00:00Z' }, agora)).toContain('congelada');
  });
  it('aviso diário de download: só no Individual, do início do aviso até a exclusão', () => {
    const ind: SituacaoPlano = { ...livre, plano: 'individual', nome: 'Individual', plano_fim: '2027-01-10T12:00:00Z', exclusao_prevista: '2027-04-10T12:00:00Z', somente_leitura: false };
    expect(avisoDeDownload(ind, new Date('2026-11-01T12:00:00Z'))).toBeNull();                                  // 70 dias antes do fim: ainda não é o período de aviso
    const a = avisoDeDownload(ind, new Date('2026-12-20T12:00:00Z'));                                           // 21 dias antes do fim
    expect(a?.titulo).toBe('Baixe as suas informações');
    expect(a?.texto).toContain('10/04/2027');
    const l = avisoDeDownload({ ...ind, somente_leitura: true }, new Date('2027-02-01T12:00:00Z'));            // em somente leitura
    expect(l?.texto).toContain('(68 dias)');
    expect(avisoDeDownload({ ...ind, somente_leitura: true }, new Date('2027-04-11T12:00:00Z'))).toBeNull();   // depois da exclusão prevista
    expect(avisoDeDownload({ ...ind, plano: 'empresa', exclusao_prevista: null }, new Date('2026-12-20T12:00:00Z'))).toBeNull();   // só o Individual tem exclusão
    expect(avisoDeDownload({ ...ind, congelada: true }, new Date('2026-12-20T12:00:00Z'))).toBeNull();
  });
  it('faixa do Individual pede para baixar as informações', () => {
    const ind: SituacaoPlano = { ...livre, plano: 'individual', nome: 'Individual', plano_fim: '2027-01-10T12:00:00Z', exclusao_prevista: '2027-04-10T12:00:00Z' };
    const e = estadoDoPlano(ind, new Date('2026-12-20T12:00:00Z'));
    expect(textoDaFaixa(e, ind)).toContain('baixe as suas informações em Excel');
  });
});
