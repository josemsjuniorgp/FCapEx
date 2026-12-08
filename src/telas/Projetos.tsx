import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSessao } from '../app/Sessao';
import { AjudaLink, AvisoPlano, Confirmar, iniciais, plural, useAcao, Vazio } from '../app/ui';
import { motivoSemProjeto } from '../dominio/planos';
import {
  criarCliente, criarProjeto, excluirCliente, excluirProjeto, listarClientes, listarEstudos,
  listarProjetos, listarPxs, type Cliente, type Estudo, type Projeto, type Px,
} from '../dados/api';

export function Projetos() {
  const { empresa, podeEditar, podeEditarProjeto, ehAdmin, recarregarEmpresas, recarregarParametros, plano, recarregarPlano } = useSessao();
  const semProjeto = motivoSemProjeto(plano);
  const acao = useAcao();
  const ir = useNavigate();
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [projetos, setProjetos] = useState<Projeto[]>([]);
  const [pxs, setPxs] = useState<Px[]>([]);
  const [estudos, setEstudos] = useState<Estudo[]>([]);
  const [qs] = useSearchParams();
  const [cliente, setCliente] = useState<string | null>(qs.get('cliente'));
  const [novoCliente, setNovoCliente] = useState('');
  const [criandoCliente, setCriandoCliente] = useState(false);
  const [novoProjeto, setNovoProjeto] = useState<string | null>(null);
  const [novaFase, setNovaFase] = useState('');
  const [novaClasse, setNovaClasse] = useState<number | null>(null);
  const [perguntar, setPerguntar] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!empresa) return;
    const [c, p, x, e] = await Promise.all([listarClientes(empresa.id), listarProjetos(empresa.id), listarPxs(empresa.id), listarEstudos(empresa.id)]);
    setClientes(c); setProjetos(p); setPxs(x); setEstudos(e);
    setCliente(atual => (atual && c.some(k => k.id === atual) ? atual : c[0]?.id ?? null));
  }, [empresa]);
  useEffect(() => { carregar(); }, [carregar]);

  const projsDoCliente = useMemo(() => projetos.filter(p => p.cliente_id === cliente), [projetos, cliente]);
  const nPx = (projIds: string[]) => pxs.filter(x => projIds.includes(x.projeto_id)).length;

  async function addCliente() {
    if (!empresa || !novoCliente.trim()) return;
    if (await acao(() => criarCliente(empresa.id, novoCliente), `Cliente "${novoCliente.trim()}" criado.`)) { setNovoCliente(''); setCriandoCliente(false); carregar(); }
  }
  async function addProjeto() {
    if (!empresa || !cliente || !novoProjeto?.trim()) return;
    if (await acao(() => criarProjeto(empresa.id, cliente, novoProjeto, novaFase, novaClasse), 'Projeto criado.')) {
      setNovoProjeto(null); setNovaFase(''); setNovaClasse(null); carregar();
      await recarregarEmpresas();     // quem tem acesso restrito ganha acesso ao projeto que criou
      await recarregarParametros();   // o projeto novo já nasce com a cópia dos padrões da empresa
      recarregarPlano();
    }
  }
  const apagar = async (fn: () => Promise<unknown>, msg: string) => { setPerguntar(null); if (await acao(fn, msg)) { carregar(); recarregarPlano(); } };

  return (
    <div className="cols2">
      <aside className="card clientes">
        <div className="cli-cab"><h3>Clientes</h3><span className="contador">{clientes.length}</span></div>
        <div className="cli-lista">
          {clientes.map(c => {
            const ids = projetos.filter(p => p.cliente_id === c.id).map(p => p.id);
            return (
              <div key={c.id}>
                <div className={'cli' + (cliente === c.id ? ' ativo' : '')}>
                  <button className="cli-btn" aria-pressed={cliente === c.id} onClick={() => setCliente(c.id)}>
                    <span className="avatar" aria-hidden="true">{iniciais(c.nome)}</span>
                    <span className="cli-txt"><b>{c.nome}</b><small>{plural(ids.length, 'projeto', 'projetos')} · {nPx(ids)} {nPx(ids) === 1 ? 'Mapa' : 'Mapas'}</small></span>
                  </button>
                  {ehAdmin && (
                    <button className="icone-btn" title="Excluir cliente" aria-label={`Excluir cliente ${c.nome}`} onClick={() => setPerguntar('c:' + c.id)}>
                      <svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></svg>
                    </button>
                  )}
                </div>
                {perguntar === 'c:' + c.id && (
                  <Confirmar msg={<>Excluir <b>{c.nome}</b> com {plural(ids.length, 'projeto', 'projetos')} e {nPx(ids)} {nPx(ids) === 1 ? 'Mapa' : 'Mapas'}?</>}
                    sim="Excluir cliente" onNao={() => setPerguntar(null)} onSim={() => apagar(() => excluirCliente(c.id), 'Cliente excluído.')} />
                )}
              </div>
            );
          })}
          {!clientes.length && <div className="cli-vazio">Nenhum cliente ainda.{ehAdmin ? ' Crie o primeiro abaixo.' : ''}</div>}
        </div>
        {ehAdmin && (
          <div className="cli-rodape">
            {criandoCliente ? (
              <div className="cli-novo">
                <input className="in" autoFocus placeholder="Nome do cliente" value={novoCliente}
                  onChange={e => setNovoCliente(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') addCliente(); if (e.key === 'Escape') { setCriandoCliente(false); setNovoCliente(''); } }} />
                <div className="row">
                  <button className="btn small" onClick={() => { setCriandoCliente(false); setNovoCliente(''); }}>Cancelar</button>
                  <button className="btn small primary" onClick={addCliente} disabled={!novoCliente.trim()}>Criar cliente</button>
                </div>
              </div>
            ) : (
              <button className="cli-add" onClick={() => setCriandoCliente(true)}>+ Novo cliente</button>
            )}
          </div>
        )}
      </aside>

      <section className="stack">
        <div className="row">
          <h1>{clientes.find(c => c.id === cliente)?.nome ?? 'Projetos'}</h1><AjudaLink de="projetos" /><span className="spacer" />
          {ehAdmin && <button className="btn" onClick={() => ir('/padroes')} title="BDIs, moedas, tributos e fretes que cada projeto novo recebe de cópia">Padrões da empresa</button>}
          {podeEditar && cliente && <button className="btn" disabled={!!semProjeto} title={semProjeto ?? undefined} onClick={() => setNovoProjeto('')}>Novo projeto</button>}
        </div>
        {podeEditar && cliente && semProjeto && <AvisoPlano>{semProjeto}</AvisoPlano>}
        {novoProjeto !== null && (
          <div className="card row" style={{ padding: 12 }}>
            <input className="in" autoFocus style={{ flex: 1 }} placeholder="Nome do projeto" value={novoProjeto}
              onChange={e => setNovoProjeto(e.target.value)} onKeyDown={e => e.key === 'Enter' && addProjeto()} />
            <input className="in" style={{ width: 200 }} placeholder="Fase (ex.: FEL 2, Projeto Básico)" aria-label="Fase do projeto" maxLength={120}
              value={novaFase} onChange={e => setNovaFase(e.target.value)} onKeyDown={e => e.key === 'Enter' && addProjeto()} />
            <SeletorClasse valor={novaClasse} onMudar={setNovaClasse} />
            <button className="btn primary" onClick={addProjeto} disabled={!novoProjeto.trim()}>Criar projeto</button>
            <button className="btn" onClick={() => setNovoProjeto(null)}>Cancelar</button>
          </div>
        )}
        {!cliente && <Vazio>{ehAdmin ? 'Crie o primeiro cliente no botão "+ Novo cliente", à esquerda.' : 'Nenhum cliente cadastrado.'}</Vazio>}
        {cliente && !projsDoCliente.length && <Vazio>Este cliente ainda não tem projetos.</Vazio>}
        <div className="cards">
          {projsDoCliente.map(p => {
            const nMapas = pxs.filter(x => x.projeto_id === p.id).length, nEst = estudos.filter(e => e.projeto_id === p.id).length;
            return (
              <article className="card proj-card" key={p.id}>
                <div><h2><button className="linkbtn proj-nome" onClick={() => ir(`/projeto/${p.id}`)}>{p.nome}</button></h2>
                  <span className="chip fase-chip" title="Fase e classe AACE do projeto">{p.fase || 'fase não informada'}{p.classe ? ` · Classe ${p.classe}` : ' · sem classe'}</span></div>
                <div className="note">{plural(nMapas, 'Mapa de Preços', 'Mapas de Preços')} · {plural(nEst, 'estudo', 'estudos')}</div>
                {perguntar === 'p:' + p.id
                  ? <Confirmar msg={<>Excluir o projeto <b>{p.nome}</b>, os {plural(nMapas, 'Mapa', 'Mapas')} e os {plural(nEst, 'estudo', 'estudos')} dele?</>} sim="Excluir projeto"
                      onNao={() => setPerguntar(null)} onSim={() => apagar(() => excluirProjeto(p.id), 'Projeto excluído.')} />
                  : <div className="row"><span className="spacer" />
                      {podeEditarProjeto(p.id) && <button className="btn small danger" onClick={() => setPerguntar('p:' + p.id)}>Excluir projeto</button>}
                      <button className="btn small primary" onClick={() => ir(`/projeto/${p.id}`)}>Abrir projeto</button></div>}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/** Lista das classes AACE (5 = conceitual … 1 = definitiva). */
export function SeletorClasse({ valor, onMudar }: { valor: number | null; onMudar: (c: number | null) => void }) {
  return (
    <select value={valor ?? ''} aria-label="Classe AACE" onChange={e => onMudar(e.target.value ? +e.target.value : null)}>
      <option value="">Classe AACE…</option>
      {[5, 4, 3, 2, 1].map(c => <option key={c} value={c}>Classe {c}</option>)}
    </select>
  );
}
