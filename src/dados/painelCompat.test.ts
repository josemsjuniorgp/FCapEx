import { describe, expect, it } from 'vitest';
import { funcaoAusente, MSG_SEM_CHAMADOS, MSG_SEM_EXCLUIDAS, painelDaVersaoAntiga, tabelaAusente } from './painelCompat';

describe('painel sem a migração 44', () => {
  it('reconhece a mensagem do PostgREST de função inexistente (a do print real)', () => {
    expect(funcaoAusente('Could not find the function public.painel_empresas(busca, deslocamento, filtro_plano, limite, situacao) in the schema cache', 'painel_empresas')).toBe(true);
  });
  it('reconhece a mensagem do Postgres de função inexistente', () => {
    expect(funcaoAusente('function public.restaurar_empresa(uuid) does not exist', 'restaurar_empresa')).toBe(true);
  });
  it('não confunde com outros erros nem com outra função', () => {
    expect(funcaoAusente('Sem permissão', 'painel_empresas')).toBe(false);
    expect(funcaoAusente('Could not find the function public.outra_coisa(x) in the schema cache', 'painel_empresas')).toBe(false);
    expect(funcaoAusente('JWT expired', 'excluir_empresa')).toBe(false);
  });
  it('a resposta da versão anterior ganha o que a nova traz e avisa que Excluídas não existe', () => {
    const r = painelDaVersaoAntiga({ total: 1, itens: [{ id: 'a' }, { id: 'b', excluida_em: null }] });
    expect(r.total_excluidas).toBe(0);
    expect(r.excluidas_indisponivel).toBe(true);
    expect(r.itens.every(i => i.excluida_em === null)).toBe(true);
    expect(r.total).toBe(1);
  });
  it('a mensagem para o usuário manda aplicar a migração 44', () => { expect(MSG_SEM_EXCLUIDAS).toMatch(/migração 44/); });
  it('tabela ausente (migração 46): reconhece o erro do PostgREST e do Postgres', () => {
    expect(tabelaAusente("Could not find the table 'public.chamados' in the schema cache", 'chamados')).toBe(true);
    expect(tabelaAusente('relation "public.chamados" does not exist', 'chamados')).toBe(true);
    expect(tabelaAusente("Could not find the table 'public.outra' in the schema cache", 'chamados')).toBe(false);
    expect(tabelaAusente('JWT expired', 'chamados')).toBe(false);
    expect(MSG_SEM_CHAMADOS).toMatch(/migração 46/);
  });
});
