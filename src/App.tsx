import { lazy, Suspense } from 'react';
import { BrowserRouter, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ProvedorSessao, useSessao } from './app/Sessao';
import { iniciais, ProvedorAviso } from './app/ui';
import { NOME_PAPEL } from './dados/api';
import { tipoLinkInicial } from './dados/supabase';
import { Carteira } from './telas/Carteira';
import { Estudo } from './telas/Estudo';
import { Biblioteca } from './telas/Biblioteca';
import { Comparar } from './telas/Comparar';
import { DefinirSenha } from './telas/DefinirSenha';
import { EditorPx } from './telas/EditorPx';
import { Empresas } from './telas/Empresas';
import { Painel } from './telas/Painel';
import { Entrar } from './telas/Entrar';
import { Equipe } from './telas/Equipe';
import { Plano } from './telas/Plano';
import { AceiteTermos } from './telas/AceiteTermos';
import { aceitouVersaoAtual } from './dominio/legal';
import { FaixaPlano } from './app/FaixaPlano';
import { Chamados } from './telas/Chamados';
import { Privacidade, Termos } from './telas/Legal';
import { Padroes } from './telas/Padroes';
import { ProjetoEspaco } from './telas/ProjetoEspaco';
import { Projetos } from './telas/Projetos';

// manual e curso (textos e imagens) só são baixados quando alguém abre a Ajuda
const Ajuda = lazy(() => import('./telas/Ajuda').then(m => ({ default: m.Ajuda })));
// página inicial para visitantes (só é baixada por quem ainda não entrou)
const Landing = lazy(() => import('./landing/Landing').then(m => ({ default: m.Landing })));

const I = (d: string) => <svg viewBox="0 0 24 24"><path d={d} /></svg>;
const MENU: [string, string, string][] = [
  ['/', 'Projetos', 'M3 7h18M3 12h18M3 17h12'],
  ['/biblioteca', 'Biblioteca', 'M4 4h6l2 2h8v14H4z'],
  ['/padroes', 'Padrões da empresa', 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4'],
  ['/negocio', 'Carteira de Investimentos', 'M3 17l6-6 4 4 8-8M15 7h6v6'],
  ['/equipe', 'Equipe', 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3 3-5 6-5s6 2 6 5M17 11a3 3 0 1 0 0-6M22 20c0-3-2-5-5-5'],
  ['/plano', 'Plano', 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.3 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z'],
  ['/chamados', 'Chamados', 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5'],
  ['/ajuda', 'Ajuda e Curso', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.6 9.4a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2 1-1.2 1.8M12 17h.01'],
];

function Shell() {
  const { sessao, carregando, empresa, empresas, operador, escolherEmpresa, sair, definirSenha, veCarteira, plano, ehAdmin } = useSessao();
  const local = useLocation();
  const navegar = useNavigate();
  // documentos legais: públicos, abrem com ou sem login
  if (local.pathname === '/termos') return <Termos />;
  if (local.pathname === '/privacidade') return <Privacidade />;
  if (carregando) return <p className="note" style={{ padding: 20 }}>Carregando…</p>;
  if (!sessao) {
    // a raiz do site é a página de apresentação; qualquer outro endereço (e links de convite ou de recuperação) pede entrada
    if (local.pathname === '/' && !tipoLinkInicial) return <Suspense fallback={<p className="note" style={{ padding: 20 }}>Carregando…</p>}><Landing /></Suspense>;
    return <Entrar />;
  }
  if (definirSenha) return <DefinirSenha />;
  // a versão dos Termos mudou (ou a conta nunca aceitou): só segue depois do aceite
  if (!aceitouVersaoAtual(sessao.user.user_metadata)) return <AceiteTermos />;
  if (!empresa) return operador ? <Painel /> : <Empresas />;
  return (
    <div className="app">
      <nav className="side" aria-label="Navegação">
        <div className="brand2"><i>FC</i><div><b>FCapEx</b><small>Mapas de Preços CapEx</small></div></div>
        <div className="nav-label">Menu</div>
        {MENU.filter(([to]) => (to !== '/negocio' || veCarteira) && (to !== '/plano' || plano?.plano !== 'empresa' || !!plano?.somente_leitura) && (to !== '/padroes' || ehAdmin)).map(([to, nome, d]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => 'nav-item' + (isActive || (to === '/' && (local.pathname.startsWith('/px/') || local.pathname.startsWith('/projeto/'))) || (to === '/negocio' && local.pathname.startsWith('/estudo/')) || (to === '/ajuda' && local.pathname.startsWith('/curso')) ? ' ativo' : '')}>
            {I(d)}{nome}
          </NavLink>
        ))}
        <div className="conta">
          <div className="conta-cab">
            <span className="avatar" aria-hidden="true">{iniciais(empresa.nome)}</span>
            <div><b title={empresa.nome}>{empresa.nome}</b><small>{NOME_PAPEL[empresa.papel]}</small></div>
          </div>
          <span className="conta-email" title={sessao.user.email}>{sessao.user.email}</span>
          <div className="conta-acoes">
            {operador && <button onClick={() => { escolherEmpresa(null); navegar('/'); }}>Painel de empresas</button>}
            {!operador && empresas.length > 1 && <button onClick={() => escolherEmpresa(null)}>Trocar empresa</button>}
            <button onClick={sair}>Sair</button>
          </div>
          <div className="rodape-legal"><a href="/termos" target="_blank" rel="noopener">Termos de Uso</a><span>·</span><a href="/privacidade" target="_blank" rel="noopener">Privacidade</a></div>
        </div>
      </nav>
      <main className="main">
        <FaixaPlano />
        <Routes>
          <Route path="/px/:id" element={<section className="view on" id="v-px"><EditorPx /></section>} />
          <Route path="/estudo/:id" element={<section className="view on" id="v-estudo"><Estudo /></section>} />
          <Route path="*" element={
            <section className="view on">
              <Routes>
                <Route path="/" element={<Projetos />} />
                <Route path="/px/:id/comparar" element={<Comparar />} />
                <Route path="/biblioteca" element={<Biblioteca />} />
                <Route path="/negocio" element={veCarteira ? <Carteira /> : <Navigate to="/" replace />} />
                <Route path="/projeto/:id/:aba?" element={<ProjetoEspaco />} />
                <Route path="/padroes" element={<Padroes />} />
                <Route path="/equipe" element={<Equipe />} />
                <Route path="/plano" element={<Plano />} />
                <Route path="/chamados" element={<Chamados />} />
                <Route path="/ajuda/:slug?" element={<Suspense fallback={<p className="note">Carregando…</p>}><Ajuda tipo="manual" /></Suspense>} />
                <Route path="/curso/:slug?" element={<Suspense fallback={<p className="note">Carregando…</p>}><Ajuda tipo="curso" /></Suspense>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </section>
          } />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ProvedorAviso>
        <ProvedorSessao><Shell /></ProvedorSessao>
      </ProvedorAviso>
    </BrowserRouter>
  );
}
