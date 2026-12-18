import { Fragment, useId, useMemo } from 'react';
import type { Cliente, Projeto } from '../dados/api';
import type { PapelAcesso } from '../dominio/acesso';

/** O que o administrador escolheu para uma pessoa: todos os projetos, ou só alguns (cada um com o seu papel). */
export interface EscolhaAcesso { total: boolean; marcados: Record<string, PapelAcesso | null> }

export const ESCOLHA_VAZIA: EscolhaAcesso = { total: false, marcados: {} };

const PAPEIS_PROJETO: Exclude<PapelAcesso, 'admin'>[] = ['orcamentista', 'gerencia', 'leitura'];
const ROTULO: Record<Exclude<PapelAcesso, 'admin'>, string> = {
  orcamentista: 'Orçamentista (edita)',
  gerencia: 'Gerência (consulta)',
  leitura: 'Somente leitura',
};

/**
 * Seletor de acesso por projeto, usado no convite e em "Gerenciar acesso".
 * Quem tem acesso restrito só enxerga os projetos marcados (e os clientes deles); Biblioteca e Padrões da empresa continuam compartilhados.
 */
export function SeletorAcesso({ clientes, projetos, valor, onChange, umProjeto = false }: {
  clientes: Cliente[]; projetos: Projeto[]; valor: EscolhaAcesso; onChange: (v: EscolhaAcesso) => void;
  /** usuário padrão (contrato do plano Empresa): acessa um único projeto, nunca "todos" */
  umProjeto?: boolean;
}) {
  const grupos = useMemo(() => clientes.map(c => ({ c, projs: projetos.filter(p => p.cliente_id === c.id) })).filter(g => g.projs.length), [clientes, projetos]);
  const grupo = useId();   // cada seletor tem o seu grupo de botões de rádio (o convite e o diálogo podem estar na tela juntos)
  const n = Object.values(valor.marcados).filter(Boolean).length;
  return (
    <div className="stack" style={{ gap: 8 }}>
      {!umProjeto && (
        <label className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
          <input type="radio" name={grupo} checked={valor.total} onChange={() => onChange({ ...valor, total: true })} />
          <span><b>Todos os projetos</b> (os de hoje e os futuros), com o papel da pessoa na empresa.</span>
        </label>
      )}
      {!umProjeto && (
        <label className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
          <input type="radio" name={grupo} checked={!valor.total} onChange={() => onChange({ ...valor, total: false })} />
          <span><b>Só os projetos escolhidos</b>, cada um com o seu papel. Os demais projetos ficam invisíveis para ela.</span>
        </label>
      )}
      {umProjeto && <p className="note" style={{ margin: 0 }}><b>Usuário padrão: um único projeto.</b> Escolha qual e o papel da pessoa nele. Os demais ficam invisíveis. Para dar acesso a vários projetos, ela precisa ser usuário premium.</p>}
      {!valor.total && (
        <div className="card acesso-lista" style={{ padding: 8, maxHeight: 280, overflow: 'auto' }}>
          {!grupos.length && <p className="note" style={{ margin: 4 }}>Ainda não há projetos. Depois de criá-los, volte aqui para liberar o acesso.</p>}
          {!!grupos.length && (
            <table className="t">
              <thead><tr><th>Projeto</th><th style={{ width: 190 }}>Papel no projeto</th></tr></thead>
              <tbody>
                {grupos.map(g => (
                  <Fragment key={g.c.id}>
                    <tr><td colSpan={2} className="note" style={{ paddingTop: 8 }}><b>{g.c.nome}</b></td></tr>
                    {g.projs.map(p => (
                      <tr key={p.id}>
                        <td>{p.nome}</td>
                        <td>
                          <select aria-label={`Papel em ${p.nome}`} value={valor.marcados[p.id] ?? ''}
                            onChange={e => {
                              const v = (e.target.value || null) as PapelAcesso | null;
                              // usuário padrão: marcar um projeto desmarca os outros
                              onChange({ ...valor, marcados: umProjeto ? (v ? { [p.id]: v } : {}) : { ...valor.marcados, [p.id]: v } });
                            }}>
                            <option value="">Sem acesso</option>
                            {PAPEIS_PROJETO.map(r => <option key={r} value={r}>{ROTULO[r]}</option>)}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      {!valor.total && <p className="note" style={{ margin: 0 }}>
        {n === 0 ? 'Nenhum projeto marcado: a pessoa entra na empresa, mas não vê projeto algum até você liberar.' : `${n === 1 ? '1 projeto liberado' : `${n} projetos liberados`}.`}
        {' '}Quem tem acesso restrito não vê a Carteira de Investimentos.</p>}
    </div>
  );
}
