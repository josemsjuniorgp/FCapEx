import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Dialogo, dataHora, useAviso } from '../app/ui';
import { cancelarAssinatura, cancelarNotaDoPedido, cancelarPedido, criarPedido, criarRenovacao, definirCompradorDoPedido, devolverPedido, emitirNotaDoPedido, gerarLinkDaAssinatura, gerarLinkDoPedido, listarPedidos, listarRenovacoes, resolverPendenciaPedido, type CardEmpresa, type PedidoCobranca } from '../dados/api';
import { avisoDaRenovacao, erroDaRenovacao, mensagemParaCliente, type AssinaturaDoPainel, type TipoDeRenovacao } from '../dominio/assinatura';
import { compradorDoPedido, compradorEmBranco, compradorParaEnvio, compradorVazio, erroDoComprador, linkAbreviel, podeCancelarNota, podeEmitirNota, situacaoDaNota, type CompradorForm } from '../dominio/notaFiscal';
import { CompradorCampos } from './CompradorNota';
import { copiarTexto, RenovacaoAtual } from './Renovacao';
import { erroDoContrato, hojeSP, isoParaData, MINIMO_USUARIOS_EMPRESA, somarMeses } from '../dominio/contrato';
import type { Ciclo } from '../dominio/planos';
import { descricaoDaCobranca, emReais, mesesDaCobranca, parcelasMaximas, PRECO_EMPRESA_PADRAO_MES, PRECO_EMPRESA_PREMIUM_MES, PRECO_INDIVIDUAL, reaisParaCentavos, valorDaCobranca, valorDaRenovacao, type PlanoCobranca } from '../dominio/precos';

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
  const [renovacoes, setRenovacoes] = useState<AssinaturaDoPainel[] | null | undefined>(undefined);   // undefined = carregando; null = banco sem a migração 54
  const [plano, setPlano] = useState<PlanoCobranca>(empresa.plano === 'individual' ? 'individual' : 'empresa');
  const [tipo, setTipo] = useState<TipoDeRenovacao>('automatica');
  const [admin, setAdmin] = useState(empresa.usuarios_admin ?? 1);
  const [padrao, setPadrao] = useState(empresa.usuarios_padrao ?? 5);
  const [premium, setPremium] = useState(empresa.usuarios_premium ?? 5);
  const [valorTexto, setValorTexto] = useState<string | null>(null);          // nulo = acompanha o valor sugerido
  const [valorRenovTexto, setValorRenovTexto] = useState<string | null>(null); // renovação automática: nulo = igual ao do primeiro ano
  const [parcelasEscolhidas, setParcelasEscolhidas] = useState(12);
  const [somar, setSomar] = useState(true);                                 // renovação: soma ao fim do plano vigente
  const [email, setEmail] = useState('');                                    // e-mail da conta do Mercado Pago de quem vai pagar a renovação
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);              // texto pronto para o cliente, depois de gerar os links
  const [ocupado, setOcupado] = useState<string | null>(null);                // pedido com uma ação em andamento
  const [devolvendo, setDevolvendo] = useState<string | null>(null);        // pedido com a confirmação de devolução aberta
  const [encerrarPlano, setEncerrarPlano] = useState(true);
  const [cancelarNotaJunto, setCancelarNotaJunto] = useState(true);       // na devolução: cancelar também a nota fiscal
  const [comprador, setComprador] = useState<CompradorForm>(compradorVazio);   // dados da nota da nova cobrança (opcionais; podem vir depois)
  const [editandoDados, setEditandoDados] = useState<string | null>(null);    // pedido cujos dados da nota estão sendo editados
  const [dadosEdicao, setDadosEdicao] = useState<CompradorForm>(compradorVazio);
  const [cancelandoNota, setCancelandoNota] = useState<string | null>(null);  // pedido com a confirmação de cancelar nota aberta
  const [agora] = useState(() => Date.now());
  const [erroAcao, setErroAcao] = useState<string | null>(null);              // motivo da última ação que falhou (fica na tela, não some)

  // sem a migração 54 não há renovação no cartão: a tela cai no pagamento avulso de antes
  const comRenovacao = renovacoes !== null;
  const emAndamento = renovacoes?.find(a => a.status !== 'cancelada') ?? null;
  const mensal = comRenovacao && tipo === 'mensal';
  const meses: 1 | 12 = mensal ? 1 : 12;
  const item = { plano, ciclo: plano === 'empresa' ? ('anual' as Ciclo) : null, padrao, premium };   // o pagamento por link é sempre o de 12 meses
  const sugerido = mensal ? valorDaRenovacao({ plano, meses: 1, padrao, premium }) : valorDaCobranca(item);
  const valorCentavos = valorTexto === null ? sugerido : reaisParaCentavos(valorTexto);
  const valorRenovacao = mensal ? valorCentavos : valorRenovTexto === null ? valorCentavos : reaisParaCentavos(valorRenovTexto);
  const maxParcelas = parcelasMaximas(item);
  const parcelas = Math.min(parcelasEscolhidas, maxParcelas);
  // o plano vigente (mesmo plano, ainda dentro do prazo) pode ser renovado; senão a contagem começa no pagamento
  const fimAtual = empresa.plano === plano && empresa.plano_fim && new Date(empresa.plano_fim).getTime() > agora ? isoParaData(empresa.plano_fim) : '';
  const renovacao = !!fimAtual && somar;
  const fimPrevisto = somarMeses(renovacao ? fimAtual : hojeSP(), mesesDaCobranca(item));
  const dataBr = (d: string) => d.split('-').reverse().join('/');
  // quando o cartão passa a ser cobrado: automática = no fim do primeiro ano; mensal = no fim do plano em vigor, senão ao confirmar o cartão
  const primeiraCobranca = comRenovacao
    ? (mensal ? (fimAtual ? empresa.plano_fim : null) : new Date(`${fimPrevisto}T12:00:00-03:00`).toISOString())
    : null;
  const problemaBase = comRenovacao
    ? erroDaRenovacao({ plano, padrao, premium, valorCentavos: valorRenovacao, email, primeiraCobranca: mensal ? null : primeiraCobranca })
    : plano === 'empresa' ? erroDoContrato({ plano: 'empresa', ciclo: 'anual', inicio: '', fim: '', admin, padrao, premium }) : null;
  const problema = !mensal && valorCentavos === null ? 'Informe um valor válido (por exemplo 1.990,00).' : problemaBase;
  const mostraProblema = problema && (email.trim() !== '' || !/e-mail/.test(problema));
  const erroComprador = compradorEmBranco(comprador) ? null : erroDoComprador(comprador);   // em branco = informa depois, no pedido pago
  const podeEnviar = !enviando && !problema && valorCentavos !== null && !erroComprador;
  const aviso = comRenovacao ? avisoDaRenovacao({ plano, tipo, valorPrimeiroAno: mensal ? null : valorCentavos, parcelas, valorRenovacao, primeiraCobranca }) : null;

  const carregarPedidos = useCallback(async () => {
    try { setPedidos(await listarPedidos(empresa.id)); setErroLista(null); }
    catch (e) { setErroLista(e instanceof Error ? e.message : String(e)); }
  }, [empresa.id]);
  const carregarRenovacoes = useCallback(async () => {
    try { setRenovacoes(await listarRenovacoes(empresa.id)); }
    catch (e) { setErroLista(e instanceof Error ? e.message : String(e)); setRenovacoes(undefined); }
  }, [empresa.id]);
  const carregar = useCallback(async () => { await Promise.all([carregarPedidos(), carregarRenovacoes()]); }, [carregarPedidos, carregarRenovacoes]);
  useEffect(() => { carregar(); }, [carregar]);

  async function gerar(e: FormEvent) {
    e.preventDefault(); setErro(null); setErroAcao(null); setMensagem(null);
    if (valorCentavos === null || problema) return;
    setEnviando(true);
    const compradorEnvio = compradorEmBranco(comprador) ? null : compradorParaEnvio(comprador);
    let renovId: string | null = null;
    // 1) a renovação primeiro: as conferências dela (e-mail, vagas, uma por empresa) falham antes de existir qualquer cobrança
    if (comRenovacao) {
      try {
        renovId = await criarRenovacao(empresa.id, { plano, meses, admin, padrao, premium, valorCentavos: valorRenovacao ?? valorCentavos, pagadorEmail: email.trim(), comprador: compradorEnvio, inicio: mensal ? null : primeiraCobranca });
      } catch (x) { setErro((x as Error).message); setEnviando(false); return; }
    }
    // 2) o pagamento do primeiro ano, por link (cartão parcelado, Pix ou boleto); na renovação mensal não há esse passo
    let pedidoId: string | null = null;
    let linkPedido: string | null = null;
    if (!mensal) {
      try {
        pedidoId = await criarPedido(empresa.id, { plano, ciclo: item.ciclo, admin, padrao, premium, valorCentavos, parcelas, descricao: descricaoDaCobranca(item), renovacao });
      } catch (x) {
        if (renovId) { try { await cancelarAssinatura(renovId); } catch { /* a renovação sem link não cobra nada; o operador a vê e cancela */ } }
        setErro(`${(x as Error).message}${renovId ? ' A renovação que tinha sido criada foi desfeita.' : ''}`); setEnviando(false); await carregar(); return;
      }
      if (compradorEnvio) {
        try { await definirCompradorDoPedido(pedidoId, compradorEnvio); setComprador(compradorVazio()); }
        catch (x) { setErroAcao(`Cobrança criada, mas os dados da nota fiscal não foram salvos: ${(x as Error).message} Use "Dados para a nota" na cobrança depois de paga.`); }
      }
      try { linkPedido = await gerarLinkDoPedido(pedidoId); }
      catch (x) { setErroAcao(`Cobrança criada, mas o link de pagamento não saiu: ${(x as Error).message} Use "Gerar link" na lista para tentar de novo.`); }
    }
    // 3) o link em que o cliente cadastra o cartão
    let linkRenov: string | null = null;
    if (renovId) {
      try { linkRenov = await gerarLinkDaAssinatura(renovId); }
      catch (x) { setErroAcao(a => `${a ? a + ' ' : ''}Renovação criada, mas o link do cartão não saiu: ${(x as Error).message} Use "Gerar link da renovação" abaixo para tentar de novo.`); }
    }
    if (comRenovacao && (linkRenov || linkPedido)) {
      setMensagem(mensagemParaCliente({ plano, tipo, valorPrimeiroAno: mensal ? null : valorCentavos, parcelas, valorRenovacao, primeiraCobranca, linkPrimeiroAno: linkPedido, linkRenovacao: linkRenov, emailMercadoPago: email.trim() }));
      avisar('Links gerados. Copie a mensagem e envie ao cliente.');
    } else if (linkPedido) avisar('Cobrança criada. Copie o link e envie ao cliente.');
    setValorTexto(null); setValorRenovTexto(null); setEmail(''); setEnviando(false);
    await carregar(); onFeito();
  }

  async function agir(p: PedidoCobranca, fn: () => Promise<unknown>, ok: string) {
    setOcupado(p.id); setErroAcao(null);
    try { await fn(); avisar(ok); await carregar(); onFeito(); }
    catch (x) { setErroAcao((x as Error).message); await carregar(); onFeito(); }   // a ação pode ter feito parte do trabalho
    finally { setOcupado(null); }
  }
  const copiar = (link: string, campo: HTMLInputElement | null) => copiarTexto(link, campo, avisar);

  return (
    <Dialogo titulo={`Cobrança · ${empresa.nome}`} onFechar={onFechar}>
      <div className="stack" style={{ minWidth: 'min(640px, 88vw)', gap: 14 }}>
        {renovacoes && <RenovacaoAtual lista={renovacoes} recarregar={carregarRenovacoes} onFeito={() => { carregarPedidos(); onFeito(); }} />}

        {emAndamento ? (
          <p className="note">Esta empresa já tem uma renovação em andamento (acima). Para gerar uma nova cobrança, cancele a renovação antes.</p>
        ) : (
          <form className="stack" onSubmit={gerar} style={{ gap: 10 }} aria-label="Nova cobrança">
            <h3 style={{ margin: 0, fontSize: 15 }}>Nova cobrança</h3>
            {renovacoes === null && <div className="banner" role="note">A renovação no cartão (automática ou mensal) fica disponível depois de atualizar o banco (migração 54). Por enquanto, só o pagamento avulso por link.</div>}
            <label className="fld">Plano
              <select value={plano} onChange={e => { setPlano(e.target.value as PlanoCobranca); setValorTexto(null); setValorRenovTexto(null); }}>
                <option value="individual">Individual (pessoa física, 1 projeto, 12 meses)</option>
                <option value="empresa">Empresa</option>
              </select>
            </label>
            {plano === 'empresa' && (
              <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
                <label className="fld" style={{ flex: '1 1 120px' }}>Administradores
                  <input className="in" type="number" min={1} max={50} inputMode="numeric" value={admin} onChange={e => setAdmin(num(e.target.value))} /></label>
                <label className="fld" style={{ flex: '1 1 120px' }}>Usuários padrão
                  <input className="in" type="number" min={0} max={5000} inputMode="numeric" value={padrao} onChange={e => { setPadrao(num(e.target.value)); setValorTexto(null); setValorRenovTexto(null); }} /></label>
                <label className="fld" style={{ flex: '1 1 120px' }}>Usuários premium
                  <input className="in" type="number" min={0} max={5000} inputMode="numeric" value={premium} onChange={e => { setPremium(num(e.target.value)); setValorTexto(null); setValorRenovTexto(null); }} /></label>
              </div>
            )}
            {comRenovacao && (
              <fieldset className="stack" style={{ gap: 6, border: 'none', margin: 0, padding: 0 }}>
                <legend style={{ fontWeight: 600, marginBottom: 4 }}>Renovação</legend>
                <label className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                  <input type="radio" name="renovacao" checked={tipo === 'automatica'} onChange={() => { setTipo('automatica'); setValorTexto(null); }} />
                  <span><b>Renovação automática</b> <span className="note">(renova por mais 12 meses, e assim por diante, até cancelar)</span></span>
                </label>
                <label className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                  <input type="radio" name="renovacao" checked={tipo === 'mensal'} onChange={() => { setTipo('mensal'); setValorTexto(null); }} />
                  <span><b>Renovação mensal</b> <span className="note">(o cartão é cobrado todo mês, até cancelar)</span></span>
                </label>
              </fieldset>
            )}
            <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
              <label className="fld" style={{ flex: '1 1 180px' }}>{mensal ? 'Valor por mês (R$)' : comRenovacao ? 'Valor do primeiro ano (R$)' : 'Valor (R$)'}
                <input className="in" inputMode="decimal" aria-label={mensal ? 'Valor mensal em reais' : 'Valor da cobrança em reais'} value={valorTexto ?? (sugerido / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  onChange={e => setValorTexto(e.target.value)} />
              </label>
              {!mensal && (
                <label className="fld" style={{ flex: '1 1 180px' }}>Parcelas no cartão
                  <select value={parcelas} disabled={maxParcelas === 1} onChange={e => setParcelasEscolhidas(Number(e.target.value))}>
                    {Array.from({ length: maxParcelas }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n === 1 ? 'À vista' : `Até ${n}x`}</option>)}
                  </select>
                </label>
              )}
              {comRenovacao && !mensal && (
                <label className="fld" style={{ flex: '1 1 180px' }}>Valor de cada renovação (R$)
                  <input className="in" inputMode="decimal" aria-label="Valor de cada renovação em reais" value={valorRenovTexto ?? ((valorCentavos ?? 0) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    onChange={e => setValorRenovTexto(e.target.value)} />
                </label>
              )}
            </div>
            {comRenovacao && (
              <label className="fld">E-mail da conta do Mercado Pago de quem vai pagar
                <input className="in" type="email" autoComplete="off" maxLength={200} value={email} onChange={e => setEmail(e.target.value)} /></label>
            )}
            {!mensal && fimAtual && (
              <label className="row" style={{ gap: 8 }}>
                <input type="checkbox" checked={somar} onChange={e => setSomar(e.target.checked)} />
                <span>Renovação: somar ao plano atual, que vai até {dataBr(fimAtual)} <span className="note">(desmarque se o plano atual ainda não foi pago e deve contar a partir do pagamento)</span></span>
              </label>
            )}
            {aviso && (
              <div className="banner" role="note" aria-label="Aviso da renovação">
                <b>{aviso.titulo}</b>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{aviso.linhas.map(l => <li key={l}>{l}</li>)}</ul>
              </div>
            )}
            {!mensal && (
              <span className="note"><b>Depois do pagamento o plano vai até {dataBr(fimPrevisto)}.</b>{' '}
                {plano === 'empresa'
                  ? <>Sugerido: {emReais(sugerido)} ({emReais(PRECO_EMPRESA_PADRAO_MES)} por usuário padrão e {emReais(PRECO_EMPRESA_PREMIUM_MES)} por premium, por mês; paga 10 meses no ano; o administrador não é cobrado; mínimo {MINIMO_USUARIOS_EMPRESA} usuários). Pode ajustar o valor.</>
                  : <>Sugerido: {emReais(PRECO_INDIVIDUAL)} por projeto, 12 meses. Pode ajustar o valor.</>}
                {' '}O cliente paga por cartão, Pix ou boleto; ao aprovar, o plano é liberado sozinho. O link vale por 30 dias.
              </span>
            )}
            {mensal && (
              <span className="note">Sugerido: {emReais(sugerido)} por mês{plano === 'empresa' ? ` (${emReais(PRECO_EMPRESA_PADRAO_MES)} por usuário padrão e ${emReais(PRECO_EMPRESA_PREMIUM_MES)} por premium; mínimo ${MINIMO_USUARIOS_EMPRESA} usuários)` : ''}. Pode ajustar o valor.</span>
            )}
            <details>
              <summary style={{ cursor: 'pointer' }}><b>Dados para a nota fiscal</b> <span className="note">(CPF ou CNPJ e endereço de quem paga; pode deixar para depois do pagamento)</span></summary>
              <div style={{ marginTop: 8 }}><CompradorCampos valor={comprador} onMudar={setComprador} prefixo="nova cobrança" /></div>
            </details>
            {mostraProblema && <div className="banner" role="alert">{problema}</div>}
            {erroComprador && <div className="banner" role="alert">{erroComprador}</div>}
            {erro && <div className="banner" role="alert">{erro}</div>}
            <div className="row">
              <span className="spacer" />
              <button className="btn primary" disabled={!podeEnviar}>{enviando ? 'Gerando…' : mensal ? `Criar renovação mensal de ${valorCentavos ? emReais(valorCentavos) : ''}` : comRenovacao ? 'Gerar links do plano e da renovação' : `Gerar link de ${valorCentavos ? emReais(valorCentavos) : 'pagamento'}`}</button>
            </div>
          </form>
        )}

        {mensagem && (
          <div className="stack" style={{ gap: 6 }} role="group" aria-label="Mensagem para o cliente">
            <b>Mensagem para o cliente</b>
            <span className="note">Copie e envie por e-mail ou WhatsApp. Ela traz os links e explica como e quando o cliente será cobrado.</span>
            <textarea className="in" readOnly rows={10} aria-label="Texto da mensagem para o cliente" value={mensagem} onFocus={e => e.currentTarget.select()} />
            <div className="row"><button className="btn small primary" onClick={ev => copiarTexto(mensagem, ev.currentTarget.parentElement?.previousElementSibling as HTMLTextAreaElement | null, avisar, 'Mensagem copiada.')}>Copiar mensagem para o cliente</button></div>
          </div>
        )}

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
                    {podeCancelarNota(p.nota) && (
                      <label className="row" style={{ gap: 8 }}>
                        <input type="checkbox" checked={cancelarNotaJunto} onChange={e => setCancelarNotaJunto(e.target.checked)} />
                        <span>Cancelar também a nota fiscal{p.nota?.numero ? ` nº ${p.nota.numero}` : ''} <span className="note">(avisa a prefeitura; o prazo para cancelar nota depende do município)</span></span>
                      </label>
                    )}
                    <div className="row" style={{ gap: 8 }}>
                      <button className="btn small danger" disabled={ocupado === p.id}
                        onClick={() => agir(p, async () => {
                          await devolverPedido(p.id, encerrarPlano);
                          if (cancelarNotaJunto && podeCancelarNota(p.nota)) {
                            try { await cancelarNotaDoPedido(p.id); }
                            catch (x) { throw new Error(`Pagamento devolvido, mas a nota fiscal NÃO foi cancelada: ${(x as Error).message} Cancele pelo botão da nota.`); }
                          }
                        }, 'Pagamento devolvido.').then(() => setDevolvendo(null))}>Confirmar devolução</button>
                      <button className="btn small" onClick={() => setDevolvendo(null)}>Voltar</button>
                    </div>
                  </div>
                ) : (
                  <div className="row"><button className="btn small" onClick={() => { setDevolvendo(p.id); setEncerrarPlano(dentroDos7Dias(p, agora)); setCancelarNotaJunto(true); setErroAcao(null); }}>Devolver pagamento</button></div>
                ))}
                {'comprador' in p && (p.status === 'pago' || (p.status === 'estornado' && p.nota)) && (() => {   // sem a migração 52 o banco não traz esses campos: nada de nota na tela
                  
                  const nota = p.nota ?? null, temDados = !!p.comprador, sit = situacaoDaNota(nota, temDados);
                  const pode = p.status === 'pago' && podeEmitirNota(nota);
                  return (
                    <div className="stack" style={{ gap: 6 }} role="group" aria-label="Nota fiscal">
                      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                        <span className={`pill ${sit.cls}`}>{sit.texto}</span>
                        {linkAbreviel(nota?.link_pdf) && <a className="btn small" href={nota.link_pdf} target="_blank" rel="noopener noreferrer">Abrir PDF da nota</a>}
                        {linkAbreviel(nota?.link_xml) && <a className="btn small" href={nota.link_xml} target="_blank" rel="noopener noreferrer">Baixar XML</a>}
                      </div>
                      {nota?.motivo && <span className="note">{nota.motivo}</span>}
                      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                        {pode && temDados && <button className="btn small primary" disabled={ocupado === p.id}
                          onClick={() => agir(p, async () => {
                            const r = await emitirNotaDoPedido(p.id);
                            if (r.resultado === 'ja_emitida') throw new Error('Já existe uma nota fiscal deste pedido. Se ela é de teste, mude o ambiente do servidor para produção antes de emitir a de verdade.');
                          }, 'Nota enviada. A prefeitura responde em instantes: clique em "Atualizar".')}>{nota ? 'Tentar de novo' : 'Emitir nota fiscal'}</button>}
                        {pode && <button className="btn small" disabled={ocupado === p.id}
                          onClick={() => { setEditandoDados(editandoDados === p.id ? null : p.id); setDadosEdicao(compradorDoPedido(p.comprador)); setErroAcao(null); }}>
                          {temDados ? 'Dados para a nota' : 'Informar dados para a nota'}</button>}
                        {nota && ['pendente', 'emitindo', 'cancelando'].includes(nota.status) && <button className="btn small" disabled={ocupado === p.id} onClick={() => agir(p, async () => undefined, 'Situação atualizada.')}>Atualizar</button>}
                        {podeCancelarNota(nota) && cancelandoNota !== p.id && <button className="btn small danger" disabled={ocupado === p.id} onClick={() => { setCancelandoNota(p.id); setErroAcao(null); }}>Cancelar nota</button>}
                      </div>
                      {cancelandoNota === p.id && (
                        <div className="card stack" style={{ padding: 10, gap: 8 }} role="group" aria-label="Confirmar cancelamento da nota">
                          <b>Cancelar a nota fiscal{nota?.numero ? ` nº ${nota.numero}` : ''}?</b>
                          <span className="note">O cancelamento é pedido à prefeitura e não pode ser desfeito; o prazo e as regras dependem do município. Isso não devolve o pagamento.</span>
                          <div className="row" style={{ gap: 8 }}>
                            <button className="btn small danger" disabled={ocupado === p.id}
                              onClick={() => agir(p, () => cancelarNotaDoPedido(p.id), 'Cancelamento pedido. A prefeitura responde em instantes: clique em "Atualizar".').then(() => setCancelandoNota(null))}>Confirmar cancelamento</button>
                            <button className="btn small" onClick={() => setCancelandoNota(null)}>Voltar</button>
                          </div>
                        </div>
                      )}
                      {editandoDados === p.id && (
                        <form className="card stack" style={{ padding: 10, gap: 8 }} aria-label="Dados para a nota"
                          onSubmit={ev => {
                            ev.preventDefault();
                            const problemaDados = erroDoComprador(dadosEdicao);
                            if (problemaDados) { setErroAcao(problemaDados); return; }
                            agir(p, () => definirCompradorDoPedido(p.id, compradorParaEnvio(dadosEdicao)), 'Dados da nota salvos.').then(() => setEditandoDados(null));
                          }}>
                          <CompradorCampos valor={dadosEdicao} onMudar={setDadosEdicao} prefixo="nota" />
                          <div className="row" style={{ gap: 8 }}>
                            <button className="btn small primary" disabled={ocupado === p.id}>Salvar dados</button>
                            <button type="button" className="btn small" onClick={() => setEditandoDados(null)}>Voltar</button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })()}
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
