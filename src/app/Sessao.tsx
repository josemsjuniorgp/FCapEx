import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, tipoLinkInicial } from '../dados/supabase';
import { carregarTodosParametros, ESCOPO_MODELO, lerPlano, minhasEmpresas, type Empresa, type Moeda, type ParametrosEscopo } from '../dados/api';
import type { SituacaoPlano } from '../dominio/planos';
import type { Parametros } from '../dominio/tipos';

interface Ctx {
  sessao: Session | null;
  carregando: boolean;
  empresas: Empresa[];
  empresa: Empresa | null;
  escolherEmpresa: (id: string | null) => void;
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
  podeEditar: boolean;
  ehAdmin: boolean;
  /** vê o painel Carteira de Investimentos: Administrador e Gerência (os outros papéis nem o enxergam) */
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

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [empresaId, setEmpresaId] = useState<string | null>(() => localStorage.getItem(CHAVE));
  const [todos, setTodos] = useState<Record<string, ParametrosEscopo> | null>(null);
  const [definirSenha, setDefinirSenha] = useState<'invite' | 'recovery' | null>(
    tipoLinkInicial === 'invite' || tipoLinkInicial === 'recovery' ? tipoLinkInicial : null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSessao(data.session); if (!data.session) setCarregando(false); });
    const { data } = supabase.auth.onAuthStateChange((e, s) => { setSessao(s); if (e === 'PASSWORD_RECOVERY') setDefinirSenha('recovery'); });
    return () => data.subscription.unsubscribe();
  }, []);

  const recarregarEmpresas = useCallback(async () => {
    setEmpresas(await minhasEmpresas());
  }, []);

  useEffect(() => {
    if (!sessao) { setEmpresas([]); return; }
    recarregarEmpresas().finally(() => setCarregando(false));
  }, [sessao?.user.id, recarregarEmpresas]); // eslint-disable-line react-hooks/exhaustive-deps

  const empresa = empresas.find(e => e.id === empresaId) ?? (empresas.length === 1 ? empresas[0] : null);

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

  const parametrosDe = useCallback((id: string | null | undefined) => (todos ? todos[id ?? ESCOPO_MODELO] ?? null : null), [todos]);

  const escolherEmpresa = (id: string | null) => {
    if (id) localStorage.setItem(CHAVE, id); else localStorage.removeItem(CHAVE);
    setEmpresaId(id);
  };

  const sair = async () => { await supabase.auth.signOut(); escolherEmpresa(null); };

  return (
    <C.Provider value={{
      sessao, carregando, empresas, empresa, escolherEmpresa, recarregarEmpresas,
      parametros: todos?.[ESCOPO_MODELO]?.p ?? null, moedas: todos?.[ESCOPO_MODELO]?.moedas ?? [],
      parametrosDe,
      recarregarParametros,
      plano, recarregarPlano,
      podeEditar: empresa?.papel === 'admin' || empresa?.papel === 'orcamentista',
      ehAdmin: empresa?.papel === 'admin',
      veCarteira: empresa?.papel === 'admin' || empresa?.papel === 'gerencia',
      sair,
      definirSenha,
      senhaDefinida: () => setDefinirSenha(null),
    }}>{children}</C.Provider>
  );
}
