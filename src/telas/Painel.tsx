import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSessao } from '../app/Sessao';
import { Confirmar, dataHora, plural, useAcao, Vazio } from '../app/ui';
import {
  apagarEmpresaGratis, congelarEmpresa, registrarAcessoOperador, descongelarEmpresa, excluirCliente, excluirEmpresa, excluirProjeto, listarClientes, listarProjetos, painelEmpresas, restaurarEmpresa,
  type CardEmpresa, type Cliente, type PainelEmpresas, type Projeto,
} from '../dados/api';
import { AuditoriaPainel } from './AuditoriaPainel';
import { ChamadosPainel } from './ChamadosPainel';
import { CobrancaDialogo } from './CobrancaDialogo';
import { ContratoDialogo } from './ContratoEmpresa';
import { VisaoGeral } from './VisaoGeral';

const POR_PAGINA = 60;
const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');

/** Situação do plano para o selo do card. */
function situacao(c: CardEmpresa): { texto: string; cls: string } {
  if (c.excluida_em) return { texto: `Excluída em ${dia(c.excluida_em)}`, cls: 'p-err' };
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
  const [aba, setAba] = useState<'ativas' | 'excluidas'>('ativas');
  const [vista, setVista] = useState<'empresas' | 'chamados' | 'visao' | 'auditoria'>('empresas');   // aba aberta: a lista de empresas ou uma das outras visões
  const naLista = vista === 'empresas';
  const [aberta, setAberta] = useState<string | null>(null);        // card com "Clientes e projetos" aberto
  const [excluindo, setExcluindo] = useState<string | null>(null);  // card com a confirmação de exclusão da empresa aberta
  const [digitado, setDigitado] = useState('');
  const [contrato, setContrato] = useState<CardEmpresa | 'novo' | null>(null);   // diálogo de contrato aberto (nova empresa ou edição)
  const [cobranca, setCobranca] = useState<CardEmpresa | null>(null);       // diálogo de cobrança aberto
  const [congelando, setCongelando] = useState<string | null>(null);            // card com a confirmação de congelar aberta
  const [motivo, setMotivo] = useState('');
  const seq = useRef(0);

  // a busca espera a pessoa parar de digitar
  useEffect(() => { const t = setTimeout(() => setBuscaAplicada(busca.trim()), 300); return () => clearTimeout(t); }, [busca]);

  const carregar = useCallback(async (de: number) => {
    const minha = ++seq.current;
    try {
      const r = await painelEmpresas({ busca: buscaAplicada, plano, situacao: aba, limite: POR_PAGINA, deslocamento: de });
      if (minha !== seq.current) return;           // chegou resposta de uma busca antiga
      setErro(''); setDados(r);
      setCards(c => (de === 0 ? r.itens : [...c, ...r.itens]));
    } catch (e) { if (minha === seq.current) setErro(e instanceof Error ? e.message : String(e)); }
  }, [buscaAplicada, plano, aba]);
  useEffect(() => { setAberta(null); setExcluindo(null); setCongelando(null); carregar(0); }, [carregar]);

  async function abrir(empresaId: string, destino = '/') { registrarAcessoOperador(empresaId); ir(destino); await escolherEmpresa(empresaId); }

  function trocarAba(a: 'ativas' | 'excluidas') { setVista('empresas'); if (a === aba) return; setAba(a); setPlano(''); setCards([]); setDados(null); }

  /** Plano Grátis: apaga de vez (pede o nome). Plano contratado: vai para Excluídas, sem apagar nada. */
  async function excluir(c: CardEmpresa) {
    const gratis = c.plano === 'gratis';
    if (gratis && digitado.trim() !== c.nome.trim()) return;
    const feito = gratis
      ? await acao(() => apagarEmpresaGratis(c.id), `Empresa "${c.nome}" apagada.`)
      : await acao(() => excluirEmpresa(c.id), `Empresa "${c.nome}" movida para Excluídas.`);
    if (feito) { setExcluindo(null); setDigitado(''); setAberta(null); await carregar(0); }
  }
  async function congelar(c: CardEmpresa) {
    if (await acao(() => congelarEmpresa(c.id, motivo), `Empresa "${c.nome}" congelada.`)) { setCongelando(null); setMotivo(''); await carregar(0); }
  }
  async function descongelar(c: CardEmpresa) {
    if (await acao(() => descongelarEmpresa(c.id), `Empresa "${c.nome}" descongelada.`)) await carregar(0);
  }
  async function restaurar(c: CardEmpresa) {
    if (await acao(() => restaurarEmpresa(c.id), `Empresa "${c.nome}" restaurada.`)) { setAberta(null); await carregar(0); }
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
      <div className="row" style={{ margin: '8px 0 4px' }}>
        <h1 style={{ margin: 0, flex: 1 }}>Painel de empresas</h1>
        <button className="btn primary" onClick={() => setContrato('novo')}>Nova empresa contratada</button>
      </div>
      <p className="note" style={{ marginBottom: 14 }}>Empresas que contrataram algum plano. Abra qualquer uma para ver e editar tudo, ou exclua projetos, clientes e a empresa. Empresa com plano contratado não é apagada: vai para a aba Excluídas e pode ser restaurada.</p>

      {erro && <p className="note" role="alert" style={{ color: 'var(--err)' }}>{erro}</p>}
      {dados?.excluidas_indisponivel && (
        <p className="note" role="status" style={{ marginBottom: 10 }}>
          O banco de dados ainda não recebeu a migração 44: a aba Excluídas e a restauração ficam indisponíveis, e empresa com plano contratado não pode ser excluída por aqui até lá.
        </p>
      )}

      <div className="row" role="tablist" aria-label="Situação das empresas" style={{ marginBottom: 12, gap: 8 }}>
        <button role="tab" aria-selected={naLista && aba === 'ativas'} className={`btn small${naLista && aba === 'ativas' ? ' primary' : ''}`} onClick={() => trocarAba('ativas')}>
          Ativas{dados ? ` (${dados.total_empresas})` : ''}
        </button>
        <button role="tab" aria-selected={naLista && aba === 'excluidas'} className={`btn small${naLista && aba === 'excluidas' ? ' primary' : ''}`} onClick={() => trocarAba('excluidas')}>
          Excluídas{dados ? ` (${dados.total_excluidas})` : ''}
        </button>
        <button role="tab" aria-selected={vista === 'chamados'} className={`btn small${vista === 'chamados' ? ' primary' : ''}`} onClick={() => setVista('chamados')}>
          Chamados{dados?.chamados_abertos ? ` (${dados.chamados_abertos} em aberto)` : ''}
        </button>
        <button role="tab" aria-selected={vista === 'visao'} className={`btn small${vista === 'visao' ? ' primary' : ''}`} onClick={() => setVista('visao')}>Visão geral</button>
        <button role="tab" aria-selected={vista === 'auditoria'} className={`btn small${vista === 'auditoria' ? ' primary' : ''}`} onClick={() => setVista('auditoria')}>Auditoria</button>
      </div>

      {vista === 'chamados' && <ChamadosPainel aoMudar={() => carregar(0)} abrirEmpresa={id => abrir(id)} />}
      {vista === 'visao' && <VisaoGeral abrirEmpresa={id => abrir(id)} />}
      {vista === 'auditoria' && <AuditoriaPainel abrirEmpresa={id => abrir(id)} />}
      {naLista && dados && (
        <div className="kpis" style={{ borderRadius: 10, border: '1px solid var(--line)', marginBottom: 14 }}>
          <div className="kpi"><small>{aba === 'ativas' ? 'Empresas' : 'Empresas excluídas'}</small><b>{aba === 'ativas' ? dados.total_empresas : dados.total_excluidas}</b></div>
          <div className="kpi"><small>Contas de usuário</small><b>{dados.contas}</b></div>
          {planos.map(([p, n]) => (
            <button key={p} className="pill p-info" aria-pressed={plano === p} style={{ opacity: plano && plano !== p ? 0.55 : 1 }}
              title="Filtrar por este plano" onClick={() => setPlano(plano === p ? '' : p)}>
              {nomePlano(p)}: {n}
            </button>
          ))}
        </div>
      )}

      {naLista && <div className="tools row" style={{ marginBottom: 14 }}>
        <input className="in" type="search" placeholder="Buscar por empresa ou e-mail do responsável" aria-label="Buscar empresa" style={{ flex: '1 1 320px' }}
          value={busca} onChange={e => setBusca(e.target.value)} />
        {plano && <button className="btn small" onClick={() => setPlano('')}>Limpar filtro de plano</button>}
        {dados && <span className="note">{plural(dados.total, 'empresa', 'empresas')}{buscaAplicada || plano ? ' com este filtro' : ''}</span>}
      </div>}

      {naLista && dados && !cards.length && <Vazio>{buscaAplicada || plano ? 'Nenhuma empresa com esse filtro.' : aba === 'excluidas' ? 'Nenhuma empresa excluída.' : 'Ainda não há empresas cadastradas.'}</Vazio>}

      {naLista && <div className="cards" aria-label="Empresas" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))' }}>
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
                {c.pessoa_fisica && <span className="chip" title="Contratante pessoa física: o Excel só libera depois dos 7 dias de garantia">Pessoa física</span>}
                {!!c.chamados_abertos && <span className="chip">{plural(c.chamados_abertos, 'chamado aberto', 'chamados abertos')}</span>}
              </div>
              {c.usuarios_padrao != null && (
                <div className="meta" aria-label="Contrato">
                  {c.ciclo && <span className="chip">{c.ciclo === 'mensal' ? 'Mensal' : 'Anual'}</span>}
                  <span className="chip">Administradores {c.admin_usado ?? 0}/{c.usuarios_admin}</span>
                  <span className="chip">Padrão {c.padrao_usado ?? 0}/{c.usuarios_padrao}</span>
                  <span className="chip">Premium {c.premium_usado ?? 0}/{c.usuarios_premium}</span>
                </div>
              )}
              {c.congelada_em && (
                <div className="note" role="status"><span className="pill p-warn"><i />Congelada em {dia(c.congelada_em)}</span>
                  {c.congelada_motivo ? <> Motivo: {c.congelada_motivo}</> : null} Só consulta: ninguém da equipe altera nem baixa nada.</div>
              )}
              <div className="note">Criada em {dia(c.criado_em)} · {c.ultimo_acesso ? `último acesso da equipe ${dataHora(c.ultimo_acesso)}` : 'a equipe ainda não acessou'}</div>
              {excluindo === c.id ? (
                c.plano === 'gratis' ? (
                  <div className="confirm" role="alert">
                    <span>Apagar a empresa <b>{c.nome}</b> (plano Grátis) com {plural(c.projetos, 'projeto', 'projetos')}, {plural(c.clientes, 'cliente', 'clientes')}, os arquivos da biblioteca e o acesso de {plural(c.membros, 'pessoa', 'pessoas')}? <b>Não há como desfazer.</b> As contas das pessoas continuam existindo.</span>
                    <input className="in" aria-label="Digite o nome da empresa para confirmar" placeholder="Digite o nome exato da empresa" autoFocus value={digitado}
                      onChange={e => setDigitado(e.target.value)} onKeyDown={e => e.key === 'Enter' && excluir(c)} />
                    <div className="row">
                      <button className="btn small dz" disabled={digitado.trim() !== c.nome.trim()} onClick={() => excluir(c)}>Apagar de vez</button>
                      <button className="btn small" onClick={() => { setExcluindo(null); setDigitado(''); }}>Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <Confirmar msg={<>Excluir a empresa <b>{c.nome}</b>? Ela vai para a aba Excluídas: <b>nada é apagado</b> (projetos, clientes, arquivos e a lista de pessoas ficam guardados) e dá para restaurar depois. Enquanto estiver excluída, {plural(c.membros, 'pessoa', 'pessoas')} da equipe não consegue{c.membros === 1 ? '' : 'm'} entrar nela.</>}
                    sim="Excluir empresa" onNao={() => setExcluindo(null)} onSim={() => excluir(c)} />
                )
              ) : c.excluida_em ? (
                <div className="row">
                  <button className="btn small primary" onClick={() => restaurar(c)}>Restaurar empresa</button>
                  {c.plano === 'gratis' && <button className="btn small danger" onClick={() => { setExcluindo(c.id); setDigitado(''); }}>Apagar de vez</button>}
                  <span className="spacer" style={{ flex: 1 }} />
                  <button className="btn small" aria-expanded={aberta === c.id} onClick={() => setAberta(aberta === c.id ? null : c.id)}>
                    {aberta === c.id ? 'Fechar clientes e projetos' : 'Clientes e projetos'}
                  </button>
                  <button className="btn small" onClick={() => abrir(c.id)}>Abrir empresa</button>
                </div>
              ) : (
                <div className="row" style={{ flexWrap: 'wrap' }}>
                  <button className="btn small danger" onClick={() => { setExcluindo(c.id); setDigitado(''); }}>Excluir empresa</button>
                  {c.congelada_em
                    ? <button className="btn small" onClick={() => descongelar(c)}>Descongelar</button>
                    : <button className="btn small" onClick={() => { setCongelando(congelando === c.id ? null : c.id); setMotivo(''); }}>Congelar</button>}
                  <button className="btn small" onClick={() => setContrato(c)}>Contrato</button>
                  <button className="btn small" onClick={() => setCobranca(c)}>Cobrança</button>
                  <span className="spacer" style={{ flex: 1 }} />
                  <button className="btn small" aria-expanded={aberta === c.id} onClick={() => setAberta(aberta === c.id ? null : c.id)}>
                    {aberta === c.id ? 'Fechar clientes e projetos' : 'Clientes e projetos'}
                  </button>
                  <button className="btn small primary" onClick={() => abrir(c.id)}>Abrir empresa</button>
                </div>
              )}
              {congelando === c.id && (
                <Confirmar msg={<>Congelar a empresa <b>{c.nome}</b>? A equipe continua <b>vendo</b> tudo, mas não altera nem baixa nada (nem a equipe, nem arquivos) até você descongelar. Nada é apagado.</>}
                  sim="Congelar empresa" onNao={() => setCongelando(null)} onSim={() => congelar(c)}>
                  <input className="in" aria-label="Motivo do congelamento (só você vê)" placeholder="Motivo (só você vê; opcional)" maxLength={500} value={motivo}
                    onChange={e => setMotivo(e.target.value)} onKeyDown={e => e.key === 'Enter' && congelar(c)} />
                </Confirmar>
              )}
              {aberta === c.id && <ClientesEProjetos card={c} guardada={!!c.excluida_em} abrir={abrir} aoMudar={() => carregar(0)} />}
            </article>
          );
        })}
      </div>}

      {cobranca && <CobrancaDialogo empresa={cobranca} onFechar={() => setCobranca(null)} onFeito={() => carregar(0)} />}
      {contrato && <ContratoDialogo empresa={contrato === 'novo' ? undefined : contrato} onFechar={() => setContrato(null)} onFeito={() => carregar(0)} />}

      {naLista && dados && cards.length < dados.total && (
        <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}>
          <button className="btn" onClick={() => carregar(cards.length)}>Mostrar mais empresas ({cards.length} de {dados.total})</button>
        </div>
      )}
    </main>
  );
}

/** Dentro do card: os clientes da empresa com os projetos de cada um, para abrir ou excluir direto do painel (empresa na seção Excluídas: só para ver e abrir). */
function ClientesEProjetos({ card, guardada, abrir, aoMudar }: { card: CardEmpresa; guardada: boolean; abrir: (empresa: string, destino?: string) => Promise<void>; aoMudar: () => void }) {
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
              {!guardada && perguntar !== 'c:' + c.id && <button className="btn small danger" onClick={() => setPerguntar('c:' + c.id)}>Excluir cliente</button>}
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
                    {!guardada && <button className="btn small danger" onClick={() => setPerguntar('p:' + p.id)}>Excluir projeto</button>}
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
