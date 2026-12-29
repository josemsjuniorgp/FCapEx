import { useState } from 'react';
import { dataHora, useAviso } from '../app/ui';
import { atualizarSituacaoDaAssinatura, cancelarAssinatura, definirCompradorDaAssinatura, gerarLinkDaAssinatura, resolverPendenciaDaAssinatura } from '../dados/api';
import { nomeDaRenovacao, periodoDaAssinatura, podeAtualizarSituacao, podeCancelarAssinatura, podeGerarLinkAssinatura, situacaoDaAssinatura, type AssinaturaDoPainel } from '../dominio/assinatura';
import { compradorDoPedido, compradorParaEnvio, compradorVazio, erroDoComprador, type CompradorForm } from '../dominio/notaFiscal';
import { emReais } from '../dominio/precos';
import { CompradorCampos } from './CompradorNota';

/** Copia o link; se o navegador não deixar, seleciona o campo para o Ctrl+C. */
export async function copiarTexto(texto: string, campo: HTMLInputElement | HTMLTextAreaElement | null, avisar: (m: string) => void, ok = 'Link copiado.') {
  try { await navigator.clipboard.writeText(texto); avisar(ok); return; } catch { /* tenta o plano B */ }
  try { campo?.focus(); campo?.select(); if (document.execCommand('copy')) { avisar(ok); return; } } catch { /* cai na mensagem */ }
  avisar('Não consegui copiar sozinho. O texto está selecionado: use Ctrl+C.');
}

/**
 * Renovação no cartão da empresa (Mercado Pago "Assinaturas"), automática (12 meses) ou mensal. Só quem opera a plataforma.
 * O cliente confirma o cartão no link do Mercado Pago; a cada cobrança aprovada o servidor renova o plano e pede a nota fiscal.
 * Mostra a renovação em andamento (situação, link, dados da nota, cancelamento) e as canceladas.
 */
export function RenovacaoAtual({ lista, recarregar, onFeito }: { lista: AssinaturaDoPainel[]; recarregar: () => Promise<void>; onFeito: () => void }) {
  const avisar = useAviso();
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState<string | null>(null);
  const [editandoDados, setEditandoDados] = useState<string | null>(null);
  const [dadosEdicao, setDadosEdicao] = useState<CompradorForm>(compradorVazio);

  const emAndamento = lista.find(a => a.status !== 'cancelada') ?? null;
  const anteriores = lista.filter(a => a.status === 'cancelada');
  if (!emAndamento && anteriores.length === 0) return null;

  async function agir(a: AssinaturaDoPainel, fn: () => Promise<unknown>, ok: string) {
    setOcupado(a.id); setErroAcao(null);
    try { await fn(); if (ok) avisar(ok); await recarregar(); onFeito(); }
    catch (x) { setErroAcao((x as Error).message); await recarregar(); onFeito(); }
    finally { setOcupado(null); }
  }

  return (
    <section className="stack" style={{ gap: 8 }} aria-label="Renovação no cartão">
      <h3 style={{ margin: 0, fontSize: 15 }}>Renovação no cartão</h3>
      {erroAcao && <div className="banner" role="alert">{erroAcao}</div>}

      {emAndamento && (() => {
        const a = emAndamento, s = situacaoDaAssinatura(a);
        return (
          <article className="card" style={{ padding: 10, display: 'grid', gap: 6 }} aria-label={`Renovação ${a.descricao}`}>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <b>{nomeDaRenovacao(a)} · {a.plano === 'individual' ? 'Individual' : 'Empresa'}</b>
              <span className={`pill ${s.cls}`}>{s.texto}</span>
              <span className="spacer" style={{ flex: 1 }} />
              <b>{emReais(a.valor_centavos)} {periodoDaAssinatura(a)}</b>
            </div>
            <span className="note">
              {s.detalhe} Criada em {dataHora(a.criado_em)} · e-mail da conta do Mercado Pago: {a.pagador_email}
              {a.mensalidades_pagas > 0 ? ` · ${a.mensalidades_pagas} cobrança${a.mensalidades_pagas > 1 ? 's' : ''} paga${a.mensalidades_pagas > 1 ? 's' : ''}` : ''}
            </span>
            {a.pendencia && (
              <div className="banner" role="alert">
                {a.pendencia}
                <button className="btn small" style={{ marginLeft: 8 }} disabled={ocupado === a.id} onClick={() => agir(a, () => resolverPendenciaDaAssinatura(a.id), 'Pendência marcada como resolvida.')}>Já resolvi</button>
              </div>
            )}
            {a.link_assinatura && a.status === 'aguardando' && (
              <div className="row" style={{ gap: 8 }}>
                <input className="in" readOnly aria-label="Link da renovação" value={a.link_assinatura} onFocus={ev => ev.currentTarget.select()} style={{ flex: 1 }} />
                <button className="btn small primary" onClick={ev => copiarTexto(a.link_assinatura!, ev.currentTarget.parentElement?.querySelector('input') ?? null, avisar)}>Copiar link da renovação</button>
                <a className="btn small" href={a.link_assinatura} target="_blank" rel="noopener noreferrer">Abrir link da renovação</a>
              </div>
            )}
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {podeGerarLinkAssinatura(a) && <button className="btn small primary" disabled={ocupado === a.id} onClick={() => agir(a, () => gerarLinkDaAssinatura(a.id), 'Link gerado.')}>Gerar link da renovação</button>}
              {podeAtualizarSituacao(a) && <button className="btn small" disabled={ocupado === a.id} title="Pergunta ao Mercado Pago agora qual é a situação desta renovação"
                onClick={() => agir(a, async () => avisar(await atualizarSituacaoDaAssinatura(a.id)), '')}>Atualizar situação</button>}
              <button className="btn small" disabled={ocupado === a.id}
                onClick={() => { setEditandoDados(editandoDados === a.id ? null : a.id); setDadosEdicao(compradorDoPedido((a.comprador as Parameters<typeof compradorDoPedido>[0]) ?? null)); setErroAcao(null); }}>
                {a.comprador ? 'Dados para a nota (renovação)' : 'Informar dados para a nota (renovação)'}</button>
              {podeCancelarAssinatura(a) && cancelando !== a.id && <button className="btn small danger" disabled={ocupado === a.id} onClick={() => { setCancelando(a.id); setErroAcao(null); }}>Cancelar renovação</button>}
            </div>
            {cancelando === a.id && (
              <div className="card stack" style={{ padding: 10, gap: 8 }} role="group" aria-label="Confirmar cancelamento da renovação">
                <b>Cancelar a renovação de {emReais(a.valor_centavos)} {periodoDaAssinatura(a)}?</b>
                <span className="note">O Mercado Pago deixa de cobrar. O plano já pago continua até o fim do período, sem devolução por aqui. O cancelamento não pode ser desfeito: para voltar a cobrar é preciso criar outra renovação.</span>
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn small danger" disabled={ocupado === a.id}
                    onClick={() => agir(a, () => cancelarAssinatura(a.id), 'Renovação cancelada.').then(() => setCancelando(null))}>Confirmar cancelamento da renovação</button>
                  <button className="btn small" onClick={() => setCancelando(null)}>Voltar</button>
                </div>
              </div>
            )}
            {editandoDados === a.id && (
              <form className="card stack" style={{ padding: 10, gap: 8 }} aria-label="Dados para a nota da renovação"
                onSubmit={ev => {
                  ev.preventDefault();
                  const problemaDados = erroDoComprador(dadosEdicao);
                  if (problemaDados) { setErroAcao(problemaDados); return; }
                  agir(a, () => definirCompradorDaAssinatura(a.id, compradorParaEnvio(dadosEdicao)), 'Dados da nota salvos para as próximas cobranças.').then(() => setEditandoDados(null));
                }}>
                <span className="note">Valem para as próximas cobranças. As notas já emitidas não mudam.</span>
                <CompradorCampos valor={dadosEdicao} onMudar={setDadosEdicao} prefixo="renovação" />
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn small primary" disabled={ocupado === a.id}>Salvar dados</button>
                  <button type="button" className="btn small" onClick={() => setEditandoDados(null)}>Voltar</button>
                </div>
              </form>
            )}
          </article>
        );
      })()}

      {anteriores.length > 0 && (
        <details>
          <summary style={{ cursor: 'pointer' }}><span className="note">Renovações canceladas ({anteriores.length})</span></summary>
          <ul className="note" style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            {anteriores.map(a => <li key={a.id}>{a.descricao} · {emReais(a.valor_centavos)} {periodoDaAssinatura(a)} · {a.mensalidades_pagas} cobrança{a.mensalidades_pagas === 1 ? '' : 's'} paga{a.mensalidades_pagas === 1 ? '' : 's'}{a.cancelada_em ? ` · cancelada em ${dataHora(a.cancelada_em)}` : ''}</li>)}
          </ul>
        </details>
      )}
    </section>
  );
}
