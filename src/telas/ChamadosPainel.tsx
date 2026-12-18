import { useCallback, useEffect, useState } from 'react';
import { dataHora, useAcao, Vazio } from '../app/ui';
import { listarChamadosPainel, resolverChamado, type ChamadoPainel, type ListaChamadosPainel, type SituacaoChamado } from '../dados/api';

/** Chamados de todos os clientes, para quem opera a plataforma: ler, responder pelo e-mail da pessoa e marcar como resolvido. */
export function ChamadosPainel({ aoMudar, abrirEmpresa }: { aoMudar: () => void; abrirEmpresa: (empresaId: string) => void }) {
  const acao = useAcao();
  const [filtro, setFiltro] = useState<SituacaoChamado | 'todos'>('aberto');
  const [dados, setDados] = useState<ListaChamadosPainel | null>(null);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    try { setDados(await listarChamadosPainel(filtro)); setErro(''); }
    catch (e) { setDados(null); setErro(e instanceof Error ? e.message : String(e)); }
  }, [filtro]);
  useEffect(() => { carregar(); }, [carregar]);

  async function marcar(c: ChamadoPainel, resolvido: boolean) {
    if (await acao(() => resolverChamado(c.id, resolvido), resolvido ? `Chamado #${c.numero} resolvido.` : `Chamado #${c.numero} reaberto.`)) { carregar(); aoMudar(); }
  }
  const mailto = (c: ChamadoPainel) => `mailto:${c.email}?subject=${encodeURIComponent(`Re: [FCapEx] Chamado #${c.numero}: ${c.assunto}`)}`;

  return (
    <section aria-label="Chamados" className="stack">
      <p className="note">Chamados abertos pelos clientes dentro do sistema. Cada um também chega por e-mail: use <b>Responder</b> para escrever para a pessoa e, quando terminar, <b>Marcar como resolvido</b>.</p>
      <div className="row" role="tablist" aria-label="Situação dos chamados" style={{ gap: 8 }}>
        {([['aberto', 'Abertos', dados?.abertos], ['resolvido', 'Resolvidos', dados?.resolvidos], ['todos', 'Todos', undefined]] as const).map(([k, nome, n]) => (
          <button key={k} role="tab" aria-selected={filtro === k} className={`btn small${filtro === k ? ' primary' : ''}`} onClick={() => setFiltro(k)}>
            {nome}{n !== undefined ? ` (${n})` : ''}
          </button>
        ))}
      </div>
      {erro && <p className="note" role="alert" style={{ color: 'var(--err)' }}>{erro}</p>}
      {dados && !dados.itens.length && <Vazio>{filtro === 'aberto' ? 'Nenhum chamado aberto.' : 'Nenhum chamado nesta lista.'}</Vazio>}
      {dados?.itens.map(c => (
        <article key={c.id} className="card" style={{ padding: 14 }} aria-label={`Chamado ${c.numero}`}>
          <div className="row">
            <b style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>#{c.numero} · {c.assunto}</b>
            <span className={'pill ' + (c.status === 'resolvido' ? 'p-ok' : 'p-warn')}>{c.status === 'resolvido' ? 'resolvido' : 'aberto'}</span>
          </div>
          <div className="note">
            {c.empresa_nome} · {c.email} · {dataHora(c.criado_em)}{c.resolvido_em ? ` · resolvido em ${dataHora(c.resolvido_em)}` : ''}
            {!c.email_enviado && ' · e-mail de aviso não saiu'}
          </div>
          <p style={{ whiteSpace: 'pre-wrap', margin: '8px 0' }}>{c.mensagem}</p>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <a className="btn small" href={mailto(c)}>Responder</a>
            <button className="btn small" onClick={() => abrirEmpresa(c.empresa_id)}>Abrir empresa</button>
            <span className="spacer" style={{ flex: 1 }} />
            {c.status === 'aberto'
              ? <button className="btn small primary" onClick={() => marcar(c, true)}>Marcar como resolvido</button>
              : <button className="btn small" onClick={() => marcar(c, false)}>Reabrir</button>}
          </div>
        </article>
      ))}
    </section>
  );
}
