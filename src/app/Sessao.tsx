import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, tipoLinkInicial } from '../dados/supabase';
import { carregarTodosParametros, ESCOPO_MODELO, carregarEmpresas, lerEmpresaDoOperador, lerPlano, registrarAcesso, type Empresa, type Moeda, type ParametrosEscopo } from '../dados/api';
import { motivoSemDownload, type SituacaoPlano } from '../dominio/planos';
import type { Parametros } from '../dominio/tipos';
import { ehRestrito, papelNoProjeto as papelDe, podeEditarAlgumProjeto, podeEditarNoProjeto, veCarteira as veCarteiraDe, type AcessoMembro, type PapelAcesso } from '../dominio/acesso';

interface Ctx {
  sessao: Session | null;
  carregando: boolean;
  empresas: Empresa[];
  /** quem opera a plataforma: enxerga e administra todas as empresas, sem ser membro (nunca aparece na interface) */
  operador: boolean;
  empresa: Empresa | null;
  /** quem opera a plataforma abre uma empresa de cada vez: a função espera a empresa carregar */
  escolherEmpresa: (id: string | null) => void | Promise<void>;
  recarregarEmpresas: () => Promise<void>;
  /** parâmetros do PADRÃO DA EMPRESA (modelo copiado para cada projeto novo) */
  parametros: Parametros | null;
  moedas: Moeda[];
  /** parâmetros de um projeto (null/undefined = padrão da empresa); null enquanto carrega */
  parametrosDe: (projetoId: string | null | undefined) => ParametrosEscopo | null;
  recarregarParametros: () => Promise<void>;
  /** plano da empresa e o uso (null enquanto carrega); recarregue depois de criar projeto, convidar ou importar linhas */
  plano: SituacaoPlano | null;
  recarregarPlano: () => Promise<void>;
  /** papel DA EMPRESA: biblioteca, modelos, criar projetos. Dentro de um projeto use podeEditarProjeto. */
  podeEditar: boolean;
  ehAdmin: boolean;
  /** a empresa passou do fim do plano: nada se grava (o banco barra); consulta e Excel continuam */
  somenteLeitura: boolean;
  /** pode exportar em Excel? Falso só quando a empresa está congelada pela plataforma (consulta sim, baixar não) */
  podeBaixar: boolean;
  /** por que não pode baixar agora (empresa congelada ou garantia de 7 dias da pessoa física); nulo = pode */
  motivoSemDownload: string | null;
  /** administrador que pode ALTERAR dados (padrões, parâmetros, clientes, carteira); em somente leitura vira falso. Para equipe e plano use ehAdmin. */
  adminEdita: boolean;
  /** tem acesso só a alguns projetos (plano Empresa)? */
  restrito: boolean;
  /** papel da pessoa dentro do projeto; nulo = sem acesso */
  papelNoProjeto: (projetoId: string | null | undefined) => PapelAcesso | null;
  /** edita ESTE projeto (Mapas, estudos, OpEx, cronograma, parâmetros do projeto) */
  podeEditarProjeto: (projetoId: string | null | undefined) => boolean;
  /** edita ao menos um projeto (para oferecer "Novo estudo" etc.) */
  podeEditarAlgum: boolean;
  /** vê o painel Carteira de Investimentos: Administrador e Gerência com acesso a todos os projetos */
  veCarteira: boolean;
  sair: () => Promise<void>;
  /** chegou por link de convite ou de recuperação: precisa escolher a senha */
  definirSenha: 'invite' | 'recovery' | null;
  senhaDefinida: () => void;
}

const C = createContext<Ctx | null>(null);
export const useSessao = () => {
  const c = useContext(C);
  if (!c) throw new Error('useSessao fora do provedor');
  return c;
};

const CHAVE = 'fcapex:empresa';
const CHAVE_ACESSO = 'fcapex:acesso-registrado';
const CHAVE_OPERADOR = 'fcapex:empresa-aberta';   // só na aba (sessionStorage): um novo login sempre começa no painel

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [operador, setOperador] = useState(false);
  const [empresaId, setEmpresaId] = useState<string | null>(() => localStorage.getItem(CHAVE));
  const [empresaOp, setEmpresaOp] = useState<Empresa | null>(null);   // empresa aberta por quem opera a plataforma
  const [todos, setTodos] = useState<Record<string, ParametrosEscopo> | null>(null);
  const [definirSenha, setDefinirSenha] = useState<'invite' | 'recovery' | null>(
    tipoLinkInicial === 'invite' || tipoLinkInicial === 'recovery' ? tipoLinkInicial : null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSessao(data.session); if (!data.session) setCarregando(false); });
    const { data } = supabase.auth.onAuthStateChange((e, s) => { setSessao(s); if (e === 'PASSWORD_RECOVERY') setDefinirSenha('recovery'); });
    return () => data.subscription.unsubscribe();
  }, []);

  // Marco Civil, art. 15: um registro de acesso (IP e hora, gravados no servidor) a cada login ou nova sessão do navegador
  useEffect(() => {
    const id = sessao?.user.id;
    if (!id) return;
    if (sessionStorage.getItem(CHAVE_ACESSO) === id) return;
    sessionStorage.setItem(CHAVE_ACESSO, id);
    registrarAcesso();
  }, [sessao?.user.id]);

  const recarregarEmpresas = useCallback(async () => {
    const r = await carregarEmpresas();
    setEmpresas(r.empresas); setOperador(r.operador);
  }, []);

  useEffect(() => {
    if (!sessao) { setEmpresas([]); setOperador(false); return; }
    recarregarEmpresas().finally(() => setCarregando(false));
  }, [sessao?.user.id, recarregarEmpresas]); // eslint-disable-line react-hooks/exhaustive-deps

  // quem opera a plataforma sempre começa no painel; só recarregar a página dentro de uma empresa volta para ela
  useEffect(() => {
    if (!operador) { setEmpresaOp(null); return; }
    const guardada = sessionStorage.getItem(CHAVE_OPERADOR);
    if (guardada) lerEmpresaDoOperador(guardada).then(e => { if (e) setEmpresaOp(e); else sessionStorage.removeItem(CHAVE_OPERADOR); });
  }, [operador]);

  const empresa = operador ? empresaOp : (empresas.find(e => e.id === empresaId) ?? (empresas.length === 1 ? empresas[0] : null));

  const recarregarParametros = useCallback(async () => {
    if (!empresa) { setTodos(null); return; }
    setTodos(await carregarTodosParametros(empresa.id));
  }, [empresa?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { recarregarParametros(); }, [recarregarParametros]);

  const [plano, setPlano] = useState<SituacaoPlano | null>(null);
  const recarregarPlano = useCallback(async () => {
    if (!empresa) { setPlano(null); return; }
    try { setPlano(await lerPlano(empresa.id)); } catch { /* sem o plano as travas do banco continuam valendo */ }
  }, [empresa?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setPlano(null); recarregarPlano(); }, [recarregarPlano]);

  const acesso: AcessoMembro | null = empresa ? { papel: empresa.papel, acessoTotal: empresa.acessoTotal, projetos: empresa.projetos } : null;
  const papelNoProjeto = useCallback((id: string | null | undefined) => (acesso && id ? papelDe(acesso, id) : null),
    [empresa]); // eslint-disable-line react-hooks/exhaustive-deps
  const somenteLeitura = !!plano?.somente_leitura;
  const podeEditarProjeto = useCallback((id: string | null | undefined) => !somenteLeitura && !!acesso && !!id && podeEditarNoProjeto(acesso, id),
    [empresa, somenteLeitura]); // eslint-disable-line react-hooks/exhaustive-deps

  const parametrosDe = useCallback((id: string | null | undefined) => (todos ? todos[id ?? ESCOPO_MODELO] ?? null : null), [todos]);

  const escolherEmpresa = async (id: string | null) => {
    if (operador) {
      if (!id) { sessionStorage.removeItem(CHAVE_OPERADOR); setEmpresaOp(null); return; }
      const e = await lerEmpresaDoOperador(id);
      if (e) { sessionStorage.setItem(CHAVE_OPERADOR, id); setEmpresaOp(e); }
      return;
    }
    if (id) localStorage.setItem(CHAVE, id); else localStorage.removeItem(CHAVE);
    setEmpresaId(id);
  };

  const sair = async () => { sessionStorage.removeItem(CHAVE_ACESSO); sessionStorage.removeItem(CHAVE_OPERADOR); await supabase.auth.signOut(); setEmpresaOp(null); localStorage.removeItem(CHAVE); setEmpresaId(null); };

  return (
    <C.Provider value={{
      sessao, carregando, empresas, operador, empresa, escolherEmpresa, recarregarEmpresas,
      parametros: todos?.[ESCOPO_MODELO]?.p ?? null, moedas: todos?.[ESCOPO_MODELO]?.moedas ?? [],
      parametrosDe,
      recarregarParametros,
      plano, recarregarPlano,
      podeEditar: !somenteLeitura && (empresa?.papel === 'admin' || empresa?.papel === 'orcamentista'),
      ehAdmin: empresa?.papel === 'admin',
      somenteLeitura,
      podeBaixar: motivoSemDownload(plano) === null,
      motivoSemDownload: motivoSemDownload(plano),
      adminEdita: !somenteLeitura && empresa?.papel === 'admin',
      restrito: !!acesso && ehRestrito(acesso),
      papelNoProjeto, podeEditarProjeto,
      podeEditarAlgum: !somenteLeitura && !!acesso && podeEditarAlgumProjeto(acesso),
      veCarteira: !!acesso && veCarteiraDe(acesso),
      sair,
      definirSenha,
      senhaDefinida: () => setDefinirSenha(null),
    }}>{children}</C.Provider>
  );
}
