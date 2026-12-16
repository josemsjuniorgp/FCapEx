import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSessao } from '../app/Sessao';
import { Confirmar, dataHora, plural, useAcao, Vazio } from '../app/ui';
import {
  excluirCliente, excluirEmpresaInteira, excluirProjeto, listarClientes, listarProjetos, painelEmpresas,
  type CardEmpresa, type Cliente, type PainelEmpresas, type Projeto,
} from '../dados/api';

const POR_PAGINA = 60;
const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');

/** Situação do plano para o selo do card. */
function situacao(c: CardEmpresa): { texto: string; cls: string } {
  if (!c.plano_fim) return { texto: 'Ativo', cls: 'p-ok' };
  const fim = new Date(c.plano_fim);
  return fim.getTime() <= Date.now() ? { texto: `Encerrado em ${dia(c.plano_fim)}`, cls: 'p-err' } : { texto: `Ativo até ${dia(c.plano_fim)}`, cls: 'p-ok' };
}

/** Tela inicial de quem opera a plataforma: todas as empresas que contrataram algum plano, em cards. */
export function Painel() {
  const { sessao, sair, escolherEmpresa } = useSessao();
  const ir = useNavigate();
  const acao = useAcao();
  const [dados, setDados] = useState<PainelEmpresas | null>(null);
  const [cards, setCards] = useState<CardEmpresa[]>([]);
  const [erro, setErro] = useState('');
  const [busca, setBusca] = useState('');
  const [buscaAplicada, setBuscaAplicada] = useState('');
  const [plano, setPlano] = useState('');
  const [aberta, setAberta] = useState<string | null>(null);        // card com "Clientes e projetos" aberto
  const [excluindo, setExcluindo] = useState<string | null>(null);  // card com a confirmação de exclusão da empresa aberta
  const [digitado, setDigitado] = useState('');
  const seq = useRef(0);

  // a busca espera a pessoa parar de digitar
  useEffect(() => { const t = setTimeout(() => setBuscaAplicada(busca.trim()), 300); return () => clearTimeout(t); }, [busca]);

  const carregar = useCallback(async (de: number) => {
    const minha = ++seq.current;
    try {
      const r = await painelEmpresas({ busca: buscaAplicada, plano, limite: POR_PAGINA, deslocamento: de });
      if (minha !== seq.current) return;           // chegou resposta de uma busca antiga
      setErro(''); setDados(r);
      setCards(c => (de === 0 ? r.itens : [...c, ...r.itens]));
    } catch (e) { if (minha === seq.current) setErro(e instanceof Error ? e.message : String(e)); }
  }, [buscaAplicada, plano]);
  useEffect(() => { setAberta(null); setExcluindo(null); carregar(0); }, [carregar]);

  async function abrir(empresaId: string, destino = '/') { ir(destino); await escolherEmpresa(empresaId); }

  async function excluirEmpresa(c: CardEmpresa) {
    if (digitado.trim() !== c.nome.trim()) return;
    if (await acao(() => excluirEmpresaInteira(c.id), `Empresa "${c.nome}" excluída.`)) {
      setExcluindo(null); setDigitado(''); setAberta(null); await carregar(0);
    }
  }

  const planos = Object.entries(dados?.por_plano ?? {});
  const nomePlano = (p: string) => cards.find(c => c.plano === p)?.plano_nome ?? p;

  return (
    <main className="painel" style={{ padding: '24px clamp(16px, 4vw, 40px)', maxWidth: 1280, margin: '0 auto' }}>
      <div className="row" style={{ marginBottom: 6 }}>
        <div className="brand"><i>FC</i><span>FCapEx</span></div>
        <span className="spacer" style={{ flex: 1 }} />
        <span className="note">Conectado como {sessao?.user.email}</span>
        <button className="btn small" onClick={sair}>Sair</button>
      </div>
      <h1 style={{ margin: '8px 0 4px' }}>Painel de empresas</h1>
      <p className="note" style={{ marginBottom: 14 }}>Empresas que contrataram algum plano. Abra qualquer uma para ver e editar tudo, ou exclua projetos, clientes e a empresa inteira.</p>

      {erro && <p className="note" role="alert" style={{ color: 'var(--err)' }}>{erro}</p>}

      {dados && (
        <div className="kpis" style={{ borderRadius: 10, border: '1px solid var(--line)', marginBottom: 14 }}>
          <div className="kpi"><small>Empresas</small><b>{dados.total_empresas}</b></div>
          <div className="kpi"><small>Contas de usuário</small><b>{dados.contas}</b></div>
          {planos.map(([p, n]) => (
            <button key={p} className="pill p-info" aria-pressed={plano === p} style={{ opacity: plano && plano !== p ? 0.55 : 1 }}
              title="Filtrar por este plano" onClick={() => setPlano(plano === p ? '' : p)}>
              {nomePlano(p)}: {n}
            </button>
          ))}
        </div>
      )}

      <div className="tools row" style={{ marginBottom: 14 }}>
        <input className="in" type="search" placeholder="Buscar por empresa ou e-mail do responsável" aria-label="Buscar empresa" style={{ flex: '1 1 320px' }}
          value={busca} onChange={e => setBusca(e.target.value)} />
        {plano && <button className="btn small" onClick={() => setPlano('')}>Limpar filtro de plano</button>}
        {dados && <span className="note">{plural(dados.total, 'empresa', 'empresas')}{buscaAplicada || plano ? ' com este filtro' : ''}</span>}
      </div>

      {dados && !cards.length && <Vazio>{buscaAplicada || plano ? 'Nenhuma empresa com esse filtro.' : 'Ainda não há empresas cadastradas.'}</Vazio>}

      <div className="cards" aria-label="Empresas" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))' }}>
        {cards.map(c => {
          const sit = situacao(c);
          return (
            <article className="card px-card" key={c.id} data-empresa={c.nome} style={{ gridColumn: aberta === c.id ? '1 / -1' : undefined }}>
              <div className="row">
                <h2 style={{ margin: 0, flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{c.nome}</h2>
                <span className="pill p-info">{c.plano_nome}</span>
                <span className={`pill ${sit.cls}`}><i />{sit.texto}</span>
              </div>
              <div className="note">Responsável: <b style={{ color: 'var(--ink)' }}>{c.responsavel ?? 'não informado'}</b></div>
              <div className="meta">
                <span className="chip">{plural(c.projetos, 'projeto', 'projetos')}</span>
                <span className="chip">{plural(c.clientes, 'cliente', 'clientes')}</span>
                <span className="chip">{plural(c.membros, 'pessoa', 'pessoas')}</span>
              </div>
              <div className="note">Criada em {dia(c.criado_em)} · {c.ultimo_acesso ? `último acesso da equipe ${dataHora(c.ultimo_acesso)}` : 'a equipe ainda não acessou'}</div>
              {excluindo === c.id ? (
                <div className="confirm" role="alert">
                  <span>Excluir a empresa <b>{c.nome}</b> com {plural(c.projetos, 'projeto', 'projetos')}, {plural(c.clientes, 'cliente', 'clientes')}, os arquivos da biblioteca e o acesso de {plural(c.membros, 'pessoa', 'pessoas')}? <b>Não há como desfazer.</b> As contas das pessoas continuam existindo.</span>
                  <input className="in" aria-label="Digite o nome da empresa para confirmar" placeholder="Digite o nome exato da empresa" autoFocus value={digitado}
                    onChange={e => setDigitado(e.target.value)} onKeyDown={e => e.key === 'Enter' && excluirEmpresa(c)} />
                  <div className="row">
                    <button className="btn small dz" disabled={digitado.trim() !== c.nome.trim()} onClick={() => excluirEmpresa(c)}>Excluir empresa</button>
                    <button className="btn small" onClick={() => { setExcluindo(null); setDigitado(''); }}>Cancelar</button>
                  </div>
                </div>
              ) : (
                <div className="row">
                  <button className="btn small danger" onClick={() => { setExcluindo(c.id); setDigitado(''); }}>Excluir empresa</button>
                  <span className="spacer" style={{ flex: 1 }} />
                  <button className="btn small" aria-expanded={aberta === c.id} onClick={() => setAberta(aberta === c.id ? null : c.id)}>
                    {aberta === c.id ? 'Fechar clientes e projetos' : 'Clientes e projetos'}
                  </button>
                  <button className="btn small primary" onClick={() => abrir(c.id)}>Abrir empresa</button>
                </div>
              )}
              {aberta === c.id && <ClientesEProjetos card={c} abrir={abrir} aoMudar={() => carregar(0)} />}
            </article>
          );
        })}
      </div>

      {dados && cards.length < dados.total && (
        <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}>
          <button className="btn" onClick={() => carregar(cards.length)}>Mostrar mais empresas ({cards.length} de {dados.total})</button>
        </div>
      )}
    </main>
  );
}

/** Dentro do card: os clientes da empresa com os projetos de cada um, para abrir ou excluir direto do painel. */
function ClientesEProjetos({ card, abrir, aoMudar }: { card: CardEmpresa; abrir: (empresa: string, destino?: string) => Promise<void>; aoMudar: () => void }) {
  const acao = useAcao();
  const [clientes, setClientes] = useState<Cliente[] | null>(null);
  const [projetos, setProjetos] = useState<Projeto[]>([]);
  const [perguntar, setPerguntar] = useState<string | null>(null);

  const ler = useCallback(async () => {
    const [c, p] = await Promise.all([listarClientes(card.id), listarProjetos(card.id)]);
    setClientes(c); setProjetos(p);
  }, [card.id]);
  useEffect(() => { ler().catch(() => setClientes([])); }, [ler]);

  async function apagar(fn: () => Promise<unknown>, ok: string) {
    if (await acao(fn, ok)) { setPerguntar(null); await ler(); aoMudar(); }
  }

  if (!clientes) return <p className="note">Carregando…</p>;
  if (!clientes.length) return <Vazio>Esta empresa ainda não tem clientes nem projetos.</Vazio>;
  return (
    <div className="stack" style={{ gap: 10 }}>
      {clientes.map(c => {
        const ps = projetos.filter(p => p.cliente_id === c.id);
        return (
          <div key={c.id} className="group-box stack" style={{ gap: 8 }} data-cliente={c.nome}>
            <div className="row">
              <strong style={{ flex: 1 }}>{c.nome}</strong>
              <span className="note">{plural(ps.length, 'projeto', 'projetos')}</span>
              {perguntar !== 'c:' + c.id && <button className="btn small danger" onClick={() => setPerguntar('c:' + c.id)}>Excluir cliente</button>}
            </div>
            {perguntar === 'c:' + c.id && (
              <Confirmar msg={<>Excluir o cliente <b>{c.nome}</b> com {plural(ps.length, 'projeto', 'projetos')} e todos os Mapas, estudos e cronogramas deles? Não há como desfazer.</>}
                sim="Excluir cliente" onNao={() => setPerguntar(null)} onSim={() => apagar(() => excluirCliente(c.id), 'Cliente excluído.')} />
            )}
            {ps.map(p => (
              <div key={p.id} className="stack" style={{ gap: 6, paddingLeft: 12 }} data-projeto={p.nome}>
                <div className="row">
                  <span style={{ flex: 1, minWidth: 0 }}>{p.nome} <span className="note">{p.fase || 'fase não informada'}</span></span>
                  {perguntar !== 'p:' + p.id && <>
                    <button className="btn small danger" onClick={() => setPerguntar('p:' + p.id)}>Excluir projeto</button>
                    <button className="btn small" onClick={() => abrir(card.id, `/projeto/${p.id}`)}>Abrir projeto</button>
                  </>}
                </div>
                {perguntar === 'p:' + p.id && (
                  <Confirmar msg={<>Excluir o projeto <b>{p.nome}</b> com os Mapas, estudos e cronogramas dele? Não há como desfazer.</>}
                    sim="Excluir projeto" onNao={() => setPerguntar(null)} onSim={() => apagar(() => excluirProjeto(p.id), 'Projeto excluído.')} />
                )}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
