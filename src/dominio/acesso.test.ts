import { describe, expect, it } from 'vitest';
import {
  ehRestrito, listaParaSalvar, papelNoProjeto, planoTemAcessoPorProjeto, podeEditarAlgumProjeto, podeEditarNoProjeto, resumoDoAcesso, veCarteira, veProjeto,
  type AcessoMembro,
} from './acesso';

const admin: AcessoMembro = { papel: 'admin', acessoTotal: true, projetos: {} };
const total: AcessoMembro = { papel: 'orcamentista', acessoTotal: true, projetos: {} };
const restritoSem: AcessoMembro = { papel: 'orcamentista', acessoTotal: false, projetos: {} };
const restrito: AcessoMembro = { papel: 'leitura', acessoTotal: false, projetos: { p1: 'orcamentista', p2: 'leitura' } };

describe('acesso por projeto', () => {
  it('só os planos Empresa e Sem limites restringem por projeto', () => {
    expect(['gratis', 'individual', 'empresa', 'ilimitado'].map(p => planoTemAcessoPorProjeto(p as never))).toEqual([false, false, true, true]);
    expect(planoTemAcessoPorProjeto(null)).toBe(false);
  });
  it('administrador e acesso total valem o papel da empresa em qualquer projeto', () => {
    expect(papelNoProjeto(admin, 'x')).toBe('admin');
    expect(papelNoProjeto(total, 'x')).toBe('orcamentista');
    expect(podeEditarNoProjeto(total, 'x')).toBe(true);
    expect(ehRestrito(admin)).toBe(false);
    expect(ehRestrito(total)).toBe(false);
  });
  it('restrito sem projetos não vê nada; com projetos vale o papel de cada um', () => {
    expect(veProjeto(restritoSem, 'p1')).toBe(false);
    expect(podeEditarNoProjeto(restritoSem, 'p1')).toBe(false);
    expect(papelNoProjeto(restrito, 'p1')).toBe('orcamentista');
    expect(podeEditarNoProjeto(restrito, 'p1')).toBe(true);   // papel do projeto manda, mesmo sendo Leitura na empresa
    expect(podeEditarNoProjeto(restrito, 'p2')).toBe(false);
    expect(veProjeto(restrito, 'p3')).toBe(false);
  });
  it('pode editar algum projeto', () => {
    expect(podeEditarAlgumProjeto(admin)).toBe(true);
    expect(podeEditarAlgumProjeto(total)).toBe(true);
    expect(podeEditarAlgumProjeto(restritoSem)).toBe(false);
    expect(podeEditarAlgumProjeto(restrito)).toBe(true);
    expect(podeEditarAlgumProjeto({ papel: 'leitura', acessoTotal: true, projetos: {} })).toBe(false);
    expect(podeEditarAlgumProjeto({ papel: 'orcamentista', acessoTotal: false, projetos: { p: 'leitura' } })).toBe(false);
  });
  it('Carteira: administrador e gerência, e só com acesso total', () => {
    expect(veCarteira(admin)).toBe(true);
    expect(veCarteira({ papel: 'gerencia', acessoTotal: true, projetos: {} })).toBe(true);
    expect(veCarteira({ papel: 'gerencia', acessoTotal: false, projetos: { p: 'gerencia' } })).toBe(false);
    expect(veCarteira(total)).toBe(false);
  });
  it('resumo para a lista da Equipe', () => {
    expect(resumoDoAcesso({ papel: 'admin', acesso_total: true }, 0)).toBe('Todos os projetos');
    expect(resumoDoAcesso({ papel: 'leitura', acesso_total: true }, 0)).toBe('Todos os projetos');
    expect(resumoDoAcesso({ papel: 'leitura', acesso_total: false }, 0)).toBe('Nenhum projeto');
    expect(resumoDoAcesso({ papel: 'leitura', acesso_total: false }, 1)).toBe('1 projeto');
    expect(resumoDoAcesso({ papel: 'leitura', acesso_total: false }, 3)).toBe('3 projetos');
  });
  it('lista para salvar ignora desmarcados', () => {
    expect(listaParaSalvar({ a: 'leitura', b: null, c: 'orcamentista' })).toEqual([{ projeto_id: 'a', papel: 'leitura' }, { projeto_id: 'c', papel: 'orcamentista' }]);
  });
});
