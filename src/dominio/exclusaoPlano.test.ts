import { describe, expect, it } from 'vitest';
// o texto do resumo mora na função de servidor, mas não depende de Deno: dá para testar aqui
import { maximoPorExecucao, montarRelatorio } from '../../supabase/functions/excluir-vencidos/relatorio';

describe('exclusão automática: limite por execução', () => {
  it('padrão 3; aceita de 1 a 20; o resto volta ao padrão ou ao teto', () => {
    expect(maximoPorExecucao(undefined)).toBe(3);
    expect(maximoPorExecucao('')).toBe(3);
    expect(maximoPorExecucao('abc')).toBe(3);
    expect(maximoPorExecucao('0')).toBe(3);
    expect(maximoPorExecucao('-4')).toBe(3);
    expect(maximoPorExecucao('1')).toBe(1);
    expect(maximoPorExecucao('7.9')).toBe(7);
    expect(maximoPorExecucao('500')).toBe(20);
  });
});

describe('exclusão automática: resumo por e-mail', () => {
  it('sem exclusão nem falha, não há o que contar', () => { expect(montarRelatorio([], [])).toBeNull(); });
  it('lista empresas, arquivos e contas apagados', () => {
    const r = montarRelatorio([{ empresa: 'Alfa', arquivos: 1, contas: 2 }, { empresa: 'Beta', arquivos: 0, contas: 1 }], [])!;
    expect(r.assunto).toBe('[FCapEx] Exclusão automática: 2 empresa(s) excluída(s)');
    expect(r.texto).toContain('2 empresas excluídas:');
    expect(r.texto).toContain('- Alfa: 1 arquivo da biblioteca e 2 contas de acesso apagados');
    expect(r.texto).toContain('- Beta: 0 arquivos da biblioteca e 1 conta de acesso apagados');
    expect(r.texto).toContain('exclusoes_plano');
  });
  it('as falhas aparecem com o motivo e entram no assunto', () => {
    const r = montarRelatorio([{ empresa: 'Alfa', arquivos: 3, contas: 1 }], [{ empresa: 'Gama', motivo: 'não foi possível listar os arquivos (500)' }])!;
    expect(r.assunto).toBe('[FCapEx] Exclusão automática: 1 empresa(s) excluída(s), 1 falha(s)');
    expect(r.texto).toContain('1 empresa excluída:');
    expect(r.texto).toContain('1 falha');
    expect(r.texto).toContain('- Gama: não foi possível listar os arquivos (500)');
  });
  it('só falhas: assunto sem exclusão', () => {
    const r = montarRelatorio([], [{ empresa: 'Gama', motivo: 'x' }])!;
    expect(r.assunto).toBe('[FCapEx] Exclusão automática: 0 empresa(s) excluída(s), 1 falha(s)');
    expect(r.texto).not.toContain('excluída:');
  });
});
