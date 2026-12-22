import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useSessao } from '../app/Sessao';
import { Dialogo, useAviso } from '../app/ui';
import { cobrancaDisponivel, enviarContato } from '../dados/api';
import { dataCurta, estadoDoPlano, fracaoDeUso, motivoSemDownload, TEXTO_CONGELADA, textoDaFaixa, usoDoPlano } from '../dominio/planos';
import { PLANOS, textoDoItem } from '../landing/planos';
import { ContratarDialogo } from './ContratarDialogo';

const ASSUNTOS: [string, string][] = [['individual', 'Plano Individual'], ['empresa', 'Plano Empresa'], ['outro', 'Outro assunto']];

/** Plano da empresa: o que está em uso, o que cada plano oferece e o pedido de contratação (a cobrança automática vem depois). */
export function Plano() {
  const { empresa, plano, recarregarPlano, ehAdmin, sessao } = useSessao();
  const [pedindo, setPedindo] = useState(false);
  const [contratando, setContratando] = useState(false);
  const [pagamentoLiberado, setPagamentoLiberado] = useState(false);       // o pagamento pelo sistema está ligado para esta pessoa
  useEffect(() => { recarregarPlano(); }, [recarregarPlano]);
  useEffect(() => { cobrancaDisponivel().then(setPagamentoLiberado); }, []);
  // volta do Mercado Pago: o aviso do pagamento chega ao servidor em segundos; recarrega o plano algumas vezes até aparecer
  const voltouDoPagamento = new URLSearchParams(window.location.search).has('collection_status') || new URLSearchParams(window.location.search).has('payment_id');
  useEffect(() => {
    if (!voltouDoPagamento) return;
    const t = [3000, 8000, 15000, 30000].map(ms => setTimeout(() => { recarregarPlano(); }, ms));
    return () => t.forEach(clearTimeout);
  }, [voltouDoPagamento, recarregarPlano]);
  if (!empresa) return null;

  const uso = plano ? usoDoPlano(plano) : [];
  const semLimites = plano?.plano === 'ilimitado';
  const estado = plano ? estadoDoPlano(plano) : null;
  const prazo = estado && estado.tipo !== 'sem_prazo' ? estado : null;

  return (
    <div className="stack" style={{ maxWidth: 900 }}>
      <div className="row"><h1>Plano · {empresa.nome}</h1></div>

      <div className="card stack" style={{ padding: 16 }}>
        {!plano && <span className="note">Carregando o plano…</span>}
        {plano && (
          <>
            <div className="row">
              <h3>Plano atual</h3>
              <span className={'pill ' + (semLimites ? 'p-info' : 'p-ok')}><i />{plano.nome}</span>
              <span className="spacer" />
              {ehAdmin && !semLimites && pagamentoLiberado && <button className="btn primary" onClick={() => setContratando(true)}>Contratar ou renovar</button>}
              {ehAdmin && !semLimites && !pagamentoLiberado && <button className="btn primary" onClick={() => setPedindo(true)}>Pedir contratação ou upgrade</button>}
            </div>
            {voltouDoPagamento && <span className="note" role="status">Obrigado! Assim que o Mercado Pago confirmar o pagamento, o plano é liberado e esta página se atualiza. Pode levar alguns instantes.</span>}
            {plano.congelada && <span className="note" role="status">{TEXTO_CONGELADA}</span>}
            {!plano.congelada && motivoSemDownload(plano) && <span className="note" role="status">{motivoSemDownload(plano)}</span>}
            {(plano.ciclo || plano.plano_inicio) && (
              <div className="stack" style={{ gap: 4 }}>
                {plano.ciclo && <div className="row"><span>Cobrança</span><span className="spacer" /><b>{plano.ciclo === 'mensal' ? 'Mensal' : 'Anual'}</b></div>}
                {plano.plano_inicio && <div className="row"><span>Início do plano</span><span className="spacer" /><b>{dataCurta(new Date(plano.plano_inicio))}</b></div>}
              </div>
            )}
            {prazo && (
              <div className="stack" style={{ gap: 4 }}>
                <div className="row"><span>{prazo.tipo === 'leitura' ? 'O plano terminou em' : 'O plano termina em'}</span><span className="spacer" /><b>{dataCurta(prazo.fim)}</b></div>
                {prazo.tipo === 'leitura' && prazo.exclusao && <div className="row"><span>Exclusão dos dados prevista para</span><span className="spacer" /><b>{dataCurta(prazo.exclusao)}</b></div>}
                {textoDaFaixa(prazo, plano) && <span className="note">{textoDaFaixa(prazo, plano)}</span>}
              </div>
            )}
            {semLimites
              ? <span className="note">Esta empresa não tem limites de uso.</span>
              : <span className="note">Nada é apagado quando você chega ao limite: o sistema apenas impede de criar além dele. Seus dados continuam disponíveis e podem ser baixados em Excel.</span>}
            <div className="stack" style={{ gap: 10 }}>
              {uso.map(l => {
                const f = fracaoDeUso(l.usado, l.limite);
                return (
                  <div key={l.rotulo}>
                    <div className="row"><span>{l.rotulo}</span><span className="spacer" /><b>{l.texto}</b></div>
                    {f !== null && (
                      <div className={'uso-barra' + (f >= 1 ? ' cheia' : '')} role="progressbar" aria-label={l.rotulo}
                        aria-valuemin={0} aria-valuemax={l.limite ?? 0} aria-valuenow={Math.min(l.usado, l.limite ?? 0)}>
                        <i style={{ width: `${Math.round(f * 100)}%` }} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {!ehAdmin && !semLimites && <span className="note">Para contratar um plano, peça ao administrador da empresa.</span>}
          </>
        )}
      </div>

      <h2>Planos</h2>
      <div className="plano-grid">
        {PLANOS.map(p => (
          <div key={p.id} className={'card stack plano-card' + (plano?.plano === p.id ? ' atual' : '')} style={{ padding: 14, gap: 8 }}>
            <div className="row"><h3>{p.nome}</h3>{plano?.plano === p.id && <span className="pill p-ok"><i />Seu plano</span>}</div>
            <div><b style={{ fontSize: 20 }}>{p.preco}</b> <span className="note">{p.periodo}</span></div>
            {p.destaque && <span className="pill p-info">{p.destaque}</span>}
            <ul className="plano-itens">{p.itens.map(i => <li key={textoDoItem(i)}>{typeof i === 'string' ? i : <strong>{i.negrito}</strong>}</li>)}</ul>
            {p.detalhe && <span className="note">{p.detalhe}</span>}
          </div>
        ))}
      </div>
      <span className="note">{pagamentoLiberado
        ? 'O pagamento é feito por cartão, Pix ou boleto, na página segura do Mercado Pago.'
        : 'A contratação é combinada com a nossa equipe por e-mail. A cobrança automática (Pix, boleto e cartão) ainda não está disponível.'} Veja também os <Link to="/termos">Termos de Uso</Link>.</span>

      {contratando && plano && <ContratarDialogo empresaId={empresa.id} plano={plano} onFechar={() => { setContratando(false); recarregarPlano(); }} />}
      {pedindo && sessao && <PedirContratacao empresa={empresa.nome} email={sessao.user.email ?? ''} onFechar={() => setPedindo(false)} />}
    </div>
  );
}

function PedirContratacao({ empresa, email, onFechar }: { empresa: string; email: string; onFechar: () => void }) {
  const avisar = useAviso();
  const [nome, setNome] = useState('');
  const [interesse, setInteresse] = useState('individual');
  const [usuarios, setUsuarios] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault(); setErro(null); setEnviando(true);
    try {
      await enviarContato({
        nome, email, empresa, telefone: '', interesse, usuarios,
        mensagem: `[Pedido feito dentro do sistema]${mensagem.trim() ? '\n' + mensagem.trim() : ''}`,
        privacidade: true, site: '',
      });
      avisar('Pedido enviado. Vamos responder por e-mail.');
      onFechar();
    } catch (x) { setErro((x as Error).message); setEnviando(false); }
  }

  return (
    <Dialogo titulo="Pedir contratação ou upgrade" onFechar={onFechar}>
      <form className="stack" onSubmit={enviar}>
        <span className="note">Respondemos para <b>{email}</b>. Ao enviar, você concorda com a <a href="/privacidade" target="_blank" rel="noopener">Política de Privacidade</a>.</span>
        <label className="fld">Seu nome<input className="in" required minLength={2} maxLength={120} value={nome} onChange={e => setNome(e.target.value)} /></label>
        <label className="fld">Assunto
          <select value={interesse} onChange={e => setInteresse(e.target.value)}>
            {ASSUNTOS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
        </label>
        <label className="fld">Número de usuários (opcional)
          <input className="in" type="number" min={1} max={100000} inputMode="numeric" value={usuarios} onChange={e => setUsuarios(e.target.value)} />
        </label>
        <label className="fld">Mensagem (opcional)
          <textarea className="in" rows={3} maxLength={1800} value={mensagem} onChange={e => setMensagem(e.target.value)} />
        </label>
        {erro && <div className="banner" role="alert">{erro}</div>}
        <div className="row">
          <span className="spacer" />
          <button type="button" className="btn" onClick={onFechar}>Cancelar</button>
          <button className="btn primary" disabled={enviando || nome.trim().length < 2}>{enviando ? 'Enviando…' : 'Enviar pedido'}</button>
        </div>
      </form>
    </Dialogo>
  );
}
