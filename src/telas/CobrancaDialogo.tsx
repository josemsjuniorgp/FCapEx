import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Dialogo, dataHora, useAviso } from '../app/ui';
import { cancelarPedido, criarPedido, devolverPedido, gerarLinkDoPedido, listarPedidos, resolverPendenciaPedido, type CardEmpresa, type PedidoCobranca } from '../dados/api';
import { erroDoContrato, hojeSP, isoParaData, MINIMO_USUARIOS_EMPRESA, somarMeses } from '../dominio/contrato';
import type { Ciclo } from '../dominio/planos';
import { descricaoDaCobranca, emReais, mesesDaCobranca, parcelasMaximas, PRECO_EMPRESA_PADRAO_MES, PRECO_EMPRESA_PREMIUM_MES, PRECO_INDIVIDUAL, reaisParaCentavos, valorDaCobranca, type PlanoCobranca } from '../dominio/precos';

const ROTULO_PAGAMENTO: Record<string, string> = {
  approved: 'aprovado', pending: 'pendente', in_process: 'em análise', rejected: 'recusado', cancelled: 'cancelado', refunded: 'devolvido', charged_back: 'contestado',
};
const ROTULO_METODO: Record<string, string> = { credit_card: 'cartão de crédito', debit_card: 'cartão de débito', account_money: 'saldo Mercado Pago', bank_transfer: 'Pix', ticket: 'boleto' };

function situacaoDoPedido(p: PedidoCobranca): { texto: string; cls: string } {
  if (p.status === 'pago') return { texto: 'Paga', cls: 'p-ok' };
  if (p.status === 'estornado') return { texto: 'Devolvida', cls: 'p-err' };
  if (p.status === 'cancelado') return { texto: 'Cancelada', cls: 'p-mut' };
  return p.expirado ? { texto: 'Expirada', cls: 'p-err' } : { texto: 'Aguardando pagamento', cls: 'p-warn' };
}

/** O pagamento foi feito há menos de 7 dias (prazo de desistência). */
const dentroDos7Dias = (p: PedidoCobranca, agora: number) => !!p.pago_em && agora - new Date(p.pago_em).getTime() <= 7 * 24 * 3600 * 1000;

const num = (v: string) => (v === '' ? 0 : Math.max(0, Math.floor(Number(v))));

/**
 * Cobrança de uma empresa (só quem opera a plataforma): gera o link de pagamento do Mercado Pago (cartão, Pix e boleto)
 * e acompanha cada cobrança. Quando o pagamento é aprovado, o servidor libera o plano sozinho; aqui só se acompanha.
 */
export function CobrancaDialogo({ empresa, onFechar, onFeito }: { empresa: CardEmpresa; onFechar: () => void; onFeito: () => void }) {
  const avisar = useAviso();
  const [pedidos, setPedidos] = useState<PedidoCobranca[] | null>(null);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [plano, setPlano] = useState<PlanoCobranca>(empresa.plano === 'individual' ? 'individual' : 'empresa');
  const [ciclo, setCiclo] = useState<Ciclo>(empresa.ciclo ?? 'anual');
  const [admin, setAdmin] = useState(empresa.usuarios_admin ?? 1);
  const [padrao, setPadrao] = useState(empresa.usuarios_padrao ?? 5);
  const [premium, setPremium] = useState(empresa.usuarios_premium ?? 5);
  const [valorTexto, setValorTexto] = useState<string | null>(null);          // nulo = acompanha o valor sugerido
  const [parcelasEscolhidas, setParcelasEscolhidas] = useState(12);
  const [somar, setSomar] = useState(true);                                 // renovação: soma ao fim do plano vigente
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);                // pedido com uma ação em andamento
  const [devolvendo, setDevolvendo] = useState<string | null>(null);        // pedido com a confirmação de devolução aberta
  const [encerrarPlano, setEncerrarPlano] = useState(true);
  const [agora] = useState(() => Date.now());
  const [erroAcao, setErroAcao] = useState<string | null>(null);              // motivo da última ação que falhou (fica na tela, não some)

  const item = { plano, ciclo: plano === 'empresa' ? ciclo : null, padrao, premium };
  const sugerido = valorDaCobranca(item);
  const valorCentavos = valorTexto === null ? sugerido : reaisParaCentavos(valorTexto);
  const maxParcelas = parcelasMaximas(item);
  const parcelas = Math.min(parcelasEscolhidas, maxParcelas);
  const problema = plano === 'empresa'
    ? erroDoContrato({ plano: 'empresa', ciclo, inicio: '', fim: '', admin, padrao, premium })
    : null;
  // o plano vigente (mesmo plano, ainda dentro do prazo) pode ser renovado; senão a contagem começa no pagamento
  const fimAtual = empresa.plano === plano && empresa.plano_fim && new Date(empresa.plano_fim).getTime() > agora ? isoParaData(empresa.plano_fim) : '';
  const renovacao = !!fimAtual && somar;
  const fimPrevisto = somarMeses(renovacao ? fimAtual : hojeSP(), mesesDaCobranca(item));
  const dataBr = (d: string) => d.split('-').reverse().join('/');
  const podeEnviar = !enviando && !problema && valorCentavos !== null;

  const carregar = useCallback(async () => {
    try { setPedidos(await listarPedidos(empresa.id)); setErroLista(null); }
    catch (e) { setErroLista(e instanceof Error ? e.message : String(e)); }
  }, [empresa.id]);
  useEffect(() => { carregar(); }, [carregar]);

  async function gerar(e: FormEvent) {
    e.preventDefault(); setErro(null);
    if (valorCentavos === null || problema) return;
    setEnviando(true);
    let id: string;
    try {
      id = await criarPedido(empresa.id, { plano, ciclo: item.ciclo, admin, padrao, premium, valorCentavos, parcelas, descricao: descricaoDaCobranca(item), renovacao });
    } catch (x) { setErro((x as Error).message); setEnviando(false); return; }
    setErroAcao(null);
    try { await gerarLinkDoPedido(id); avisar('Cobrança criada. Copie o link e envie ao cliente.'); }
    catch (x) { setErroAcao(`Cobrança criada, mas o link de pagamento não saiu: ${(x as Error).message} Use "Gerar link" na lista para tentar de novo.`); }
    setValorTexto(null); setEnviando(false);
    await carregar(); onFeito();
  }

  async function agir(p: PedidoCobranca, fn: () => Promise<unknown>, ok: string) {
    setOcupado(p.id); setErroAcao(null);
    try { await fn(); avisar(ok); await carregar(); onFeito(); }
    catch (x) { setErroAcao((x as Error).message); }
    finally { setOcupado(null); }
  }
  async function copiar(link: string, campo: HTMLInputElement | null) {
    try { await navigator.clipboard.writeText(link); avisar('Link copiado.'); return; } catch { /* tenta o plano B */ }
    try {
      campo?.focus(); campo?.select();
      if (document.execCommand('copy')) { avisar('Link copiado.'); return; }
    } catch { /* cai na mensagem */ }
    avisar('Não consegui copiar sozinho. O link está selecionado: use Ctrl+C, ou clique em "Abrir link".');
  }

  return (
    <Dialogo titulo={`Cobrança · ${empresa.nome}`} onFechar={onFechar}>
      <div className="stack" style={{ minWidth: 'min(640px, 88vw)', gap: 14 }}>
        <form className="stack" onSubmit={gerar} style={{ gap: 10 }}>
          <h3 style={{ margin: 0, fontSize: 15 }}>Nova cobrança</h3>
          <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
            <label className="fld" style={{ flex: '1 1 180px' }}>Plano
              <select value={plano} onChange={e => { setPlano(e.target.value as PlanoCobranca); setValorTexto(null); }}>
                <option value="empresa">Empresa</option>
                <option value="individual">Individual (1 projeto, 12 meses)</option>
              </select>
            </label>
            {plano === 'empresa' && (
              <label className="fld" style={{ flex: '1 1 180px' }}>Pagamento
                <select value={ciclo} onChange={e => { setCiclo(e.target.value as Ciclo); setValorTexto(null); }}>
                  <option value="anual">12 meses de uma vez (paga 10 meses)</option>
                  <option value="mensal">1 mês</option>
                </select>
              </label>
            )}
          </div>
          {plano === 'empresa' && (
            <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
              <label className="fld" style={{ flex: '1 1 120px' }}>Administradores
                <input className="in" type="number" min={1} max={50} inputMode="numeric" value={admin} onChange={e => setAdmin(num(e.target.value))} /></label>
              <label className="fld" style={{ flex: '1 1 120px' }}>Usuários padrão
                <input className="in" type="number" min={0} max={5000} inputMode="numeric" value={padrao} onChange={e => { setPadrao(num(e.target.value)); setValorTexto(null); }} /></label>
              <label className="fld" style={{ flex: '1 1 120px' }}>Usuários premium
                <input className="in" type="number" min={0} max={5000} inputMode="numeric" value={premium} onChange={e => { setPremium(num(e.target.value)); setValorTexto(null); }} /></label>
            </div>
          )}
          <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
            <label className="fld" style={{ flex: '1 1 180px' }}>Valor (R$)
              <input className="in" inputMode="decimal" aria-label="Valor da cobrança em reais" value={valorTexto ?? (sugerido / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                onChange={e => setValorTexto(e.target.value)} />
            </label>
            <label className="fld" style={{ flex: '1 1 180px' }}>Parcelas no cartão
              <select value={parcelas} disabled={maxParcelas === 1} onChange={e => setParcelasEscolhidas(Number(e.target.value))}>
                {Array.from({ length: maxParcelas }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n === 1 ? 'À vista' : `Até ${n}x`}</option>)}
              </select>
            </label>
          </div>
          {fimAtual && (
            <label className="row" style={{ gap: 8 }}>
              <input type="checkbox" checked={somar} onChange={e => setSomar(e.target.checked)} />
              <span>Renovação: somar ao plano atual, que vai até {dataBr(fimAtual)} <span className="note">(desmarque se o plano atual ainda não foi pago e deve contar a partir do pagamento)</span></span>
            </label>
          )}
          <span className="note"><b>Depois do pagamento o plano vai até {dataBr(fimPrevisto)}.</b>{' '}
            {plano === 'empresa'
              ? <>Sugerido: {emReais(sugerido)} ({emReais(PRECO_EMPRESA_PADRAO_MES)} por usuário padrão e {emReais(PRECO_EMPRESA_PREMIUM_MES)} por premium, por mês; o administrador não é cobrado; mínimo {MINIMO_USUARIOS_EMPRESA} usuários). Pode ajustar o valor para um desconto combinado.</>
              : <>Sugerido: {emReais(PRECO_INDIVIDUAL)} por projeto, 12 meses. Pode ajustar o valor.</>}
            {' '}O cliente paga por cartão, Pix ou boleto; ao aprovar, o plano é liberado sozinho. O link vale por 30 dias.
          </span>
          {problema && <div className="banner" role="alert">{problema}</div>}
          {valorCentavos === null && <div className="banner" role="alert">Informe um valor válido (por exemplo 1.490,00).</div>}
          {erro && <div className="banner" role="alert">{erro}</div>}
          <div className="row">
            <span className="spacer" />
            <button className="btn primary" disabled={!podeEnviar}>{enviando ? 'Gerando…' : `Gerar link de ${valorCentavos ? emReais(valorCentavos) : 'pagamento'}`}</button>
          </div>
        </form>

        <div className="stack" style={{ gap: 8 }}>
          <h3 style={{ margin: 0, fontSize: 15 }}>Cobranças desta empresa</h3>
          {erroLista && <div className="banner" role="alert">{erroLista}</div>}
          {erroAcao && <div className="banner" role="alert">{erroAcao}</div>}
          {!erroLista && pedidos === null && <p className="note">Carregando…</p>}
          {pedidos?.length === 0 && <p className="note">Nenhuma cobrança ainda.</p>}
          {pedidos?.map(p => {
            const s = situacaoDoPedido(p);
            const aberta = p.status === 'aberto' && !p.expirado;
            return (
              <article key={p.id} className="card" style={{ padding: 10, display: 'grid', gap: 6 }} aria-label={`Cobrança ${p.descricao}`}>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <b>{p.descricao}</b>
                  <span className={`pill ${s.cls}`}>{s.texto}</span>
                  <span className="spacer" style={{ flex: 1 }} />
                  <b>{emReais(p.valor_centavos)}</b>
                </div>
                <span className="note">
                  Criada em {dataHora(p.criado_em)}{p.parcelas_max > 1 ? ` · até ${p.parcelas_max}x no cartão` : ''}
                  {p.status === 'pago' && p.pago_em ? ` · paga em ${dataHora(p.pago_em)}` : ''}
                  {aberta ? ` · link vale até ${dataHora(p.expira_em)}` : ''}
                </span>
                {p.pendencia && (
                  <div className="banner" role="alert">
                    {p.pendencia}
                    <button className="btn small" style={{ marginLeft: 8 }} disabled={ocupado === p.id} onClick={() => agir(p, () => resolverPendenciaPedido(p.id), 'Pendência marcada como resolvida.')}>Já resolvi</button>
                  </div>
                )}
                {p.pagamentos.length > 0 && (
                  <ul className="note" style={{ margin: 0, paddingLeft: 18 }}>
                    {p.pagamentos.map(g => (
                      <li key={g.mp_pagamento_id}>
                        Pagamento {g.mp_pagamento_id}: {ROTULO_PAGAMENTO[g.status] ?? g.status}{g.metodo ? ` · ${ROTULO_METODO[g.metodo] ?? g.metodo}` : ''}
                        {g.parcelas && g.parcelas > 1 ? ` em ${g.parcelas}x` : ''} · {emReais(g.valor_centavos)}
                      </li>
                    ))}
                  </ul>
                )}
                {p.status === 'pago' && p.pagamentos.some(g => g.status === 'approved') && (devolvendo === p.id ? (
                  <div className="card stack" style={{ padding: 10, gap: 8 }} role="group" aria-label="Confirmar devolução">
                    <b>Devolver {emReais(p.valor_centavos)} ao cliente?</b>
                    <span className="note">O valor inteiro volta pelo Mercado Pago (cartão, Pix ou saldo). Isso não pode ser desfeito. {dentroDos7Dias(p, agora)
                      ? 'Está dentro dos 7 dias de desistência.'
                      : 'Já passaram os 7 dias de desistência: pelos Termos, não há reembolso do período contratado, salvo falha do serviço ou obrigação legal.'}</span>
                    <label className="row" style={{ gap: 8 }}>
                      <input type="checkbox" checked={encerrarPlano} onChange={e => setEncerrarPlano(e.target.checked)} />
                      <span>Encerrar o plano da empresa agora <span className="note">(fica somente leitura; nada é apagado)</span></span>
                    </label>
                    <div className="row" style={{ gap: 8 }}>
                      <button className="btn small danger" disabled={ocupado === p.id}
                        onClick={() => agir(p, () => devolverPedido(p.id, encerrarPlano), 'Pagamento devolvido.').then(() => setDevolvendo(null))}>Confirmar devolução</button>
                      <button className="btn small" onClick={() => setDevolvendo(null)}>Voltar</button>
                    </div>
                  </div>
                ) : (
                  <div className="row"><button className="btn small" onClick={() => { setDevolvendo(p.id); setEncerrarPlano(dentroDos7Dias(p, agora)); setErroAcao(null); }}>Devolver pagamento</button></div>
                ))}
                {aberta && p.link_pagamento && (
                  <div className="row" style={{ gap: 8 }}>
                    <input className="in" readOnly aria-label="Link de pagamento" value={p.link_pagamento} onFocus={e => e.currentTarget.select()} style={{ flex: 1 }} id={`link-${p.id}`} />
                    <button className="btn small primary" onClick={e => copiar(p.link_pagamento!, e.currentTarget.parentElement?.querySelector('input') ?? null)}>Copiar link</button>
                    <a className="btn small" href={p.link_pagamento} target="_blank" rel="noopener noreferrer">Abrir link</a>
                  </div>
                )}
                {aberta && (
                  <div className="row" style={{ gap: 8 }}>
                    {!p.link_pagamento && (
                      <button className="btn small primary" disabled={ocupado === p.id} onClick={() => agir(p, () => gerarLinkDoPedido(p.id), 'Link gerado.')}>Gerar link</button>
                    )}
                    <button className="btn small danger" disabled={ocupado === p.id} onClick={() => agir(p, () => cancelarPedido(p.id), 'Cobrança cancelada.')}>Cancelar cobrança</button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </Dialogo>
  );
}
