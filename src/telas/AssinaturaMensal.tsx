import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { dataHora, useAviso } from '../app/ui';
import {
  cancelarAssinatura, criarAssinatura, definirCompradorDaAssinatura, gerarLinkDaAssinatura, listarAssinaturas, resolverPendenciaDaAssinatura,
  type CardEmpresa,
} from '../dados/api';
import { erroDaAssinatura, podeCancelarAssinatura, podeGerarLinkAssinatura, situacaoDaAssinatura, type AssinaturaDoPainel } from '../dominio/assinatura';
import { compradorDoPedido, compradorEmBranco, compradorParaEnvio, compradorVazio, erroDoComprador, type CompradorForm } from '../dominio/notaFiscal';
import { emReais, reaisParaCentavos, valorDaCobranca } from '../dominio/precos';
import { CompradorCampos } from './CompradorNota';

const num = (v: string) => (v === '' ? 0 : Math.max(0, Math.floor(Number(v))));

/**
 * Assinatura mensal no cartão (Mercado Pago "Assinaturas"), plano Empresa. Só quem opera a plataforma.
 * O cliente confirma o cartão no link do Mercado Pago; a cada mês o Mercado Pago cobra e o servidor renova o plano e pede a nota fiscal.
 * Num banco sem a migração 53 o bloco não aparece.
 */
export function AssinaturaMensal({ empresa, onFeito }: { empresa: CardEmpresa; onFeito: () => void }) {
  const avisar = useAviso();
  const [lista, setLista] = useState<AssinaturaDoPainel[] | null | undefined>(undefined);   // undefined = carregando; null = banco sem a migração
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [padrao, setPadrao] = useState(empresa.usuarios_padrao ?? 5);
  const [premium, setPremium] = useState(empresa.usuarios_premium ?? 5);
  const [valorTexto, setValorTexto] = useState<string | null>(null);   // nulo = acompanha o valor sugerido
  const [email, setEmail] = useState('');
  const [comprador, setComprador] = useState<CompradorForm>(compradorVazio);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState<string | null>(null);
  const [editandoDados, setEditandoDados] = useState<string | null>(null);
  const [dadosEdicao, setDadosEdicao] = useState<CompradorForm>(compradorVazio);
  const [agora] = useState(() => Date.now());

  const sugerido = valorDaCobranca({ plano: 'empresa', ciclo: 'mensal', padrao, premium });
  const valorCentavos = valorTexto === null ? sugerido : reaisParaCentavos(valorTexto);
  const problema = erroDaAssinatura({ padrao, premium, valorCentavos, email });
  const erroComprador = compradorEmBranco(comprador) ? null : erroDoComprador(comprador);

  const carregar = useCallback(async () => {
    try { setLista(await listarAssinaturas(empresa.id)); setErroLista(null); }
    catch (e) { setErroLista(e instanceof Error ? e.message : String(e)); setLista(undefined); }
  }, [empresa.id]);
  useEffect(() => { carregar(); }, [carregar]);

  const emAndamento = lista?.find(a => a.status !== 'cancelada') ?? null;
  const anteriores = lista?.filter(a => a.status === 'cancelada') ?? [];

  async function criar(e: FormEvent) {
    e.preventDefault(); setErro(null); setErroAcao(null);
    if (problema || erroComprador || valorCentavos === null) return;
    setEnviando(true);
    let id: string;
    try {
      id = await criarAssinatura(empresa.id, {
        padrao, premium, valorCentavos, pagadorEmail: email.trim(), comprador: compradorEmBranco(comprador) ? null : compradorParaEnvio(comprador),
      });
    } catch (x) { setErro((x as Error).message); setEnviando(false); return; }
    try { await gerarLinkDaAssinatura(id); avisar('Assinatura criada. Copie o link e envie ao cliente.'); }
    catch (x) { setErroAcao(`Assinatura criada, mas o link não saiu: ${(x as Error).message} Use "Gerar link" abaixo para tentar de novo.`); }
    setValorTexto(null); setEmail(''); setComprador(compradorVazio()); setEnviando(false);
    await carregar(); onFeito();
  }

  async function agir(a: AssinaturaDoPainel, fn: () => Promise<unknown>, ok: string) {
    setOcupado(a.id); setErroAcao(null);
    try { await fn(); avisar(ok); await carregar(); onFeito(); }
    catch (x) { setErroAcao((x as Error).message); await carregar(); onFeito(); }
    finally { setOcupado(null); }
  }

  async function copiar(link: string, campo: HTMLInputElement | null) {
    try { await navigator.clipboard.writeText(link); avisar('Link copiado.'); return; } catch { /* tenta o plano B */ }
    try { campo?.focus(); campo?.select(); if (document.execCommand('copy')) { avisar('Link copiado.'); return; } } catch { /* cai na mensagem */ }
    avisar('Não consegui copiar sozinho. O link está selecionado: use Ctrl+C, ou clique em "Abrir link".');
  }

  if (lista === null) return null;   // banco sem a migração 53: nada de assinatura na tela
  if (lista === undefined && !erroLista) return <p className="note">Carregando assinatura…</p>;

  return (
    <section className="stack" style={{ gap: 8 }} aria-label="Assinatura mensal">
      <h3 style={{ margin: 0, fontSize: 15 }}>Assinatura mensal no cartão</h3>
      {erroLista && <div className="banner" role="alert">{erroLista}</div>}
      {erroAcao && <div className="banner" role="alert">{erroAcao}</div>}

      {emAndamento && (() => {
        const a = emAndamento, s = situacaoDaAssinatura(a);
        return (
          <article className="card" style={{ padding: 10, display: 'grid', gap: 6 }} aria-label={`Assinatura ${a.descricao}`}>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <b>{a.descricao}</b>
              <span className={`pill ${s.cls}`}>{s.texto}</span>
              <span className="spacer" style={{ flex: 1 }} />
              <b>{emReais(a.valor_centavos)} por mês</b>
            </div>
            <span className="note">
              {s.detalhe} Criada em {dataHora(a.criado_em)} · e-mail da conta do Mercado Pago: {a.pagador_email}
              {a.mensalidades_pagas > 0 ? ` · ${a.mensalidades_pagas} mensalidade${a.mensalidades_pagas > 1 ? 's' : ''} paga${a.mensalidades_pagas > 1 ? 's' : ''}` : ''}
            </span>
            {a.pendencia && (
              <div className="banner" role="alert">
                {a.pendencia}
                <button className="btn small" style={{ marginLeft: 8 }} disabled={ocupado === a.id} onClick={() => agir(a, () => resolverPendenciaDaAssinatura(a.id), 'Pendência marcada como resolvida.')}>Já resolvi</button>
              </div>
            )}
            {a.link_assinatura && a.status === 'aguardando' && (
              <div className="row" style={{ gap: 8 }}>
                <input className="in" readOnly aria-label="Link da assinatura" value={a.link_assinatura} onFocus={ev => ev.currentTarget.select()} style={{ flex: 1 }} />
                <button className="btn small primary" onClick={ev => copiar(a.link_assinatura!, ev.currentTarget.parentElement?.querySelector('input') ?? null)}>Copiar link da assinatura</button>
                <a className="btn small" href={a.link_assinatura} target="_blank" rel="noopener noreferrer">Abrir link da assinatura</a>
              </div>
            )}
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {podeGerarLinkAssinatura(a) && <button className="btn small primary" disabled={ocupado === a.id} onClick={() => agir(a, () => gerarLinkDaAssinatura(a.id), 'Link gerado.')}>Gerar link da assinatura</button>}
              <button className="btn small" disabled={ocupado === a.id}
                onClick={() => { setEditandoDados(editandoDados === a.id ? null : a.id); setDadosEdicao(compradorDoPedido((a.comprador as Parameters<typeof compradorDoPedido>[0]) ?? null)); setErroAcao(null); }}>
                {a.comprador ? 'Dados para a nota (assinatura)' : 'Informar dados para a nota (assinatura)'}</button>
              {podeCancelarAssinatura(a) && cancelando !== a.id && <button className="btn small danger" disabled={ocupado === a.id} onClick={() => { setCancelando(a.id); setErroAcao(null); }}>Cancelar assinatura</button>}
            </div>
            {cancelando === a.id && (
              <div className="card stack" style={{ padding: 10, gap: 8 }} role="group" aria-label="Confirmar cancelamento da assinatura">
                <b>Cancelar a assinatura de {emReais(a.valor_centavos)} por mês?</b>
                <span className="note">O Mercado Pago deixa de cobrar. O plano já pago continua até o fim do período, sem devolução por aqui. O cancelamento não pode ser desfeito: para voltar a cobrar é preciso criar outra assinatura.</span>
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn small danger" disabled={ocupado === a.id}
                    onClick={() => agir(a, () => cancelarAssinatura(a.id), 'Assinatura cancelada.').then(() => setCancelando(null))}>Confirmar cancelamento da assinatura</button>
                  <button className="btn small" onClick={() => setCancelando(null)}>Voltar</button>
                </div>
              </div>
            )}
            {editandoDados === a.id && (
              <form className="card stack" style={{ padding: 10, gap: 8 }} aria-label="Dados para a nota da assinatura"
                onSubmit={ev => {
                  ev.preventDefault();
                  const problemaDados = erroDoComprador(dadosEdicao);
                  if (problemaDados) { setErroAcao(problemaDados); return; }
                  agir(a, () => definirCompradorDaAssinatura(a.id, compradorParaEnvio(dadosEdicao)), 'Dados da nota salvos para as próximas mensalidades.').then(() => setEditandoDados(null));
                }}>
                <span className="note">Valem para as próximas mensalidades. As notas já emitidas não mudam.</span>
                <CompradorCampos valor={dadosEdicao} onMudar={setDadosEdicao} prefixo="assinatura" />
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn small primary" disabled={ocupado === a.id}>Salvar dados</button>
                  <button type="button" className="btn small" onClick={() => setEditandoDados(null)}>Voltar</button>
                </div>
              </form>
            )}
          </article>
        );
      })()}

      {!emAndamento && lista !== undefined && (
        <form className="stack" onSubmit={criar} style={{ gap: 10 }} aria-label="Nova assinatura mensal">
          <span className="note">
            O Mercado Pago cobra o cartão do cliente todo mês, sozinho. A cada mensalidade paga o plano soma um mês e a nota fiscal sai automaticamente.
            O cliente abre o link e confirma o cartão <b>na conta do Mercado Pago com o e-mail abaixo</b>; com outro e-mail o pagamento é recusado.
            {empresa.plano === 'empresa' && empresa.plano_fim && new Date(empresa.plano_fim).getTime() > agora ? ' Como já existe um plano em vigor, a primeira cobrança será no fim dele.' : ''}
          </span>
          <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
            <label className="fld" style={{ flex: '1 1 120px' }}>Vagas padrão (assinatura)
              <input className="in" type="number" min={0} max={5000} inputMode="numeric" value={padrao} onChange={e => { setPadrao(num(e.target.value)); setValorTexto(null); }} /></label>
            <label className="fld" style={{ flex: '1 1 120px' }}>Vagas premium (assinatura)
              <input className="in" type="number" min={0} max={5000} inputMode="numeric" value={premium} onChange={e => { setPremium(num(e.target.value)); setValorTexto(null); }} /></label>
            <label className="fld" style={{ flex: '1 1 160px' }}>Valor por mês (R$)
              <input className="in" inputMode="decimal" aria-label="Valor mensal da assinatura em reais" value={valorTexto ?? (sugerido / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                onChange={e => setValorTexto(e.target.value)} /></label>
          </div>
          <label className="fld">E-mail da conta do Mercado Pago de quem vai pagar
            <input className="in" type="email" autoComplete="off" maxLength={200} value={email} onChange={e => setEmail(e.target.value)} /></label>
          <details>
            <summary style={{ cursor: 'pointer' }}><b>Dados para a nota fiscal</b> <span className="note">(CPF ou CNPJ e endereço de quem paga; pode deixar para depois)</span></summary>
            <div style={{ marginTop: 8 }}><CompradorCampos valor={comprador} onMudar={setComprador} prefixo="nova assinatura" /></div>
          </details>
          {email.trim() !== '' && problema && <div className="banner" role="alert">{problema}</div>}
          {erroComprador && <div className="banner" role="alert">{erroComprador}</div>}
          {erro && <div className="banner" role="alert">{erro}</div>}
          <div className="row">
            <span className="spacer" />
            <button className="btn primary" disabled={enviando || !!problema || !!erroComprador}>{enviando ? 'Criando…' : `Criar assinatura de ${valorCentavos ? emReais(valorCentavos) : ''} por mês`}</button>
          </div>
        </form>
      )}

      {anteriores.length > 0 && (
        <details>
          <summary style={{ cursor: 'pointer' }}><span className="note">Assinaturas canceladas ({anteriores.length})</span></summary>
          <ul className="note" style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            {anteriores.map(a => <li key={a.id}>{a.descricao} · {emReais(a.valor_centavos)} por mês · {a.mensalidades_pagas} mensalidade{a.mensalidades_pagas === 1 ? '' : 's'} paga{a.mensalidades_pagas === 1 ? '' : 's'}{a.cancelada_em ? ` · cancelada em ${dataHora(a.cancelada_em)}` : ''}</li>)}
          </ul>
        </details>
      )}
    </section>
  );
}
