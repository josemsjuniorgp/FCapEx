import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Dialogo, dataHora, useAviso } from '../app/ui';
import { cancelarPedidoDoCliente, criarPedidoDoCliente, gerarLinkDoPedido, listarPedidosDoCliente, type PedidoDoCliente } from '../dados/api';
import { hojeSP, isoParaData, MINIMO_USUARIOS_EMPRESA, somarMeses } from '../dominio/contrato';
import type { Ciclo, SituacaoPlano } from '../dominio/planos';
import { emReais, mesesDaCobranca, parcelasMaximas, PRECO_EMPRESA_PADRAO_MES, PRECO_EMPRESA_PREMIUM_MES, PRECO_INDIVIDUAL, valorDaCobranca, type PlanoCobranca } from '../dominio/precos';

const num = (v: string) => (v === '' ? 0 : Math.max(0, Math.floor(Number(v))));
const dataBr = (d: string) => d.split('-').reverse().join('/');

function situacao(p: PedidoDoCliente): { texto: string; cls: string } {
  if (p.status === 'pago') return { texto: 'Paga', cls: 'p-ok' };
  if (p.status === 'estornado') return { texto: 'Devolvida', cls: 'p-err' };
  if (p.status === 'cancelado') return { texto: 'Cancelada', cls: 'p-mut' };
  return p.expirado ? { texto: 'Expirada', cls: 'p-err' } : { texto: 'Aguardando pagamento', cls: 'p-warn' };
}

/**
 * O administrador da empresa contrata ou renova o plano: escolhe o plano e as vagas, vê o valor (calculado no servidor; aqui é só a conta
 * para mostrar) e vai para a página de pagamento do Mercado Pago (cartão, Pix ou boleto). Ao aprovar, o plano é liberado sozinho.
 */
export function ContratarDialogo({ empresaId, plano, onFechar }: { empresaId: string; plano: SituacaoPlano; onFechar: () => void }) {
  const avisar = useAviso();
  const [pedidos, setPedidos] = useState<PedidoDoCliente[] | null>(null);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const contratoEmpresa = plano.plano === 'empresa' && !!plano.vagas;
  const [tipo, setTipo] = useState<PlanoCobranca>(plano.plano === 'individual' ? 'individual' : 'empresa');
  const [ciclo, setCiclo] = useState<Ciclo>('anual');
  const [padrao, setPadrao] = useState(contratoEmpresa ? plano.vagas!.padrao.total : 5);
  const [premium, setPremium] = useState(contratoEmpresa ? plano.vagas!.premium.total : 5);
  const [parcelasEscolhidas, setParcelasEscolhidas] = useState(12);
  const [pessoaFisica, setPessoaFisica] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [agora] = useState(() => Date.now());

  const item = { plano: tipo, ciclo: tipo === 'empresa' ? ciclo : null, padrao, premium };
  const valor = valorDaCobranca(item);
  const maxParcelas = parcelasMaximas(item);
  const parcelas = Math.min(parcelasEscolhidas, maxParcelas);

  // o plano vigente (mesmo plano, dentro do prazo) é renovado: soma ao fim atual; senão conta a partir do pagamento
  const fimAtual = plano.plano === tipo && plano.plano_fim && new Date(plano.plano_fim).getTime() > agora ? isoParaData(plano.plano_fim) : '';
  const fimPrevisto = somarMeses(fimAtual || hojeSP(), mesesDaCobranca(item));

  let problema: string | null = null;
  if (tipo === 'empresa') {
    const v = plano.vagas;
    if (padrao + premium < MINIMO_USUARIOS_EMPRESA) problema = `O plano Empresa precisa de no mínimo ${MINIMO_USUARIOS_EMPRESA} usuários (padrão + premium). Agora: ${padrao + premium}.`;
    else if (v && (padrao < v.padrao.usado || premium < v.premium.usado)) problema = `A empresa já usa ${v.padrao.usado} vagas padrão e ${v.premium.usado} premium: escolha ao menos isso.`;
    else if (fimAtual && contratoEmpresa && (padrao < plano.vagas!.padrao.total || premium < plano.vagas!.premium.total)) problema = 'Com o plano em vigor não é possível reduzir as vagas. Para reduzir, fale com a nossa equipe.';
  }
  const outroPlanoVigente = (plano.plano === 'individual' || plano.plano === 'empresa') && plano.plano !== tipo && !!plano.plano_fim && new Date(plano.plano_fim).getTime() > agora;
  const podeEnviar = !enviando && !problema && !outroPlanoVigente;

  const carregar = useCallback(async () => {
    try { setPedidos(await listarPedidosDoCliente(empresaId)); setErroLista(null); }
    catch (e) { setErroLista(e instanceof Error ? e.message : String(e)); }
  }, [empresaId]);
  useEffect(() => { carregar(); }, [carregar]);

  async function pagar(e: FormEvent) {
    e.preventDefault(); setErro(null); setEnviando(true);
    let link: string;
    try {
      const id = await criarPedidoDoCliente(empresaId, { plano: tipo, ciclo: item.ciclo, padrao, premium, parcelas, pessoaFisica: tipo === 'individual' || pessoaFisica });
      try { link = await gerarLinkDoPedido(id); }
      catch (x) { setErro(`A cobrança foi criada, mas o link de pagamento não saiu: ${(x as Error).message} Tente de novo pela lista abaixo.`); setEnviando(false); await carregar(); return; }
    } catch (x) { setErro((x as Error).message); setEnviando(false); return; }
    window.location.assign(link);
  }

  async function agir(p: PedidoDoCliente, fn: () => Promise<unknown>, ok: string, depois?: (r: unknown) => void) {
    setOcupado(p.id);
    try { const r = await fn(); if (depois) depois(r); else { avisar(ok); await carregar(); } }
    catch (x) { avisar((x as Error).message); }
    finally { setOcupado(null); }
  }

  return (
    <Dialogo titulo="Contratar ou renovar o plano" onFechar={onFechar}>
      <div className="stack" style={{ minWidth: 'min(620px, 88vw)', gap: 14 }}>
        <form className="stack" onSubmit={pagar} style={{ gap: 10 }}>
          <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
            <label className="fld" style={{ flex: '1 1 180px' }}>Plano
              <select value={tipo} onChange={e => setTipo(e.target.value as PlanoCobranca)}>
                <option value="empresa">Empresa</option>
                <option value="individual">Individual (1 projeto, 12 meses)</option>
              </select>
            </label>
            {tipo === 'empresa' && (
              <label className="fld" style={{ flex: '1 1 180px' }}>Pagamento
                <select value={ciclo} onChange={e => setCiclo(e.target.value as Ciclo)}>
                  <option value="anual">12 meses de uma vez (paga 10 meses)</option>
                  <option value="mensal">1 mês</option>
                </select>
              </label>
            )}
          </div>
          {tipo === 'empresa' && (
            <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
              <label className="fld" style={{ flex: '1 1 140px' }}>Usuários padrão
                <input className="in" type="number" min={0} max={5000} inputMode="numeric" value={padrao} onChange={e => setPadrao(num(e.target.value))} /></label>
              <label className="fld" style={{ flex: '1 1 140px' }}>Usuários premium
                <input className="in" type="number" min={0} max={5000} inputMode="numeric" value={premium} onChange={e => setPremium(num(e.target.value))} /></label>
            </div>
          )}
          <label className="fld" style={{ maxWidth: 260 }}>Parcelas no cartão
            <select value={parcelas} disabled={maxParcelas === 1} onChange={e => setParcelasEscolhidas(Number(e.target.value))}>
              {Array.from({ length: maxParcelas }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n === 1 ? 'À vista' : `Até ${n}x`}</option>)}
            </select>
          </label>
          {tipo === 'individual' && <p className="note" style={{ margin: 0 }}>O plano Individual é só para pessoa física (o download em Excel é liberado 7 dias depois do início do plano). Empresas contratam o plano Empresa.</p>}
          {tipo === 'empresa' && !plano.pessoa_fisica && (
            <label className="row" style={{ gap: 8 }}>
              <input type="checkbox" checked={pessoaFisica} onChange={e => setPessoaFisica(e.target.checked)} />
              <span>Estou contratando como pessoa física <span className="note">(o download em Excel é liberado 7 dias depois do início do plano)</span></span>
            </label>
          )}
          <div className="card stack" style={{ padding: 10, gap: 4 }} aria-live="polite">
            <div className="row"><span>Total</span><span className="spacer" /><b style={{ fontSize: 18 }} aria-label="Total a pagar">{emReais(valor)}</b></div>
            <span className="note">
              {fimAtual ? `Renovação: soma ao plano atual, que vai até ${dataBr(fimAtual)}. ` : ''}
              <b>Depois do pagamento o plano vai até {dataBr(fimPrevisto)}.</b>
              {tipo === 'empresa'
                ? <> {emReais(PRECO_EMPRESA_PADRAO_MES)} por usuário padrão e {emReais(PRECO_EMPRESA_PREMIUM_MES)} por premium, por mês; o administrador não é cobrado.</>
                : <> {emReais(PRECO_INDIVIDUAL)} por projeto, 12 meses.</>}
            </span>
          </div>
          {outroPlanoVigente && <div className="banner" role="alert">A empresa já tem outro plano em vigor. Para trocar de plano, fale com a nossa equipe.</div>}
          {problema && <div className="banner" role="alert">{problema}</div>}
          {erro && <div className="banner" role="alert">{erro}</div>}
          <span className="note">Você será levado à página segura do Mercado Pago, onde paga por cartão, Pix ou boleto. Ao aprovar, o plano é liberado sozinho e você volta para cá. O link vale por 30 dias.</span>
          <div className="row">
            <span className="spacer" />
            <button type="button" className="btn" onClick={onFechar}>Fechar</button>
            <button className="btn primary" disabled={!podeEnviar}>{enviando ? 'Preparando…' : `Ir para o pagamento · ${emReais(valor)}`}</button>
          </div>
        </form>

        <div className="stack" style={{ gap: 8 }}>
          <h3 style={{ margin: 0, fontSize: 15 }}>Suas cobranças</h3>
          {erroLista && <div className="banner" role="alert">{erroLista}</div>}
          {!erroLista && pedidos === null && <p className="note">Carregando…</p>}
          {pedidos?.length === 0 && <p className="note">Nenhuma cobrança ainda.</p>}
          {pedidos?.map(p => {
            const s = situacao(p);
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
                  Criada em {dataHora(p.criado_em)}
                  {p.status === 'pago' && p.pago_em ? ` · paga em ${dataHora(p.pago_em)}` : ''}
                  {aberta ? ` · vale até ${dataHora(p.expira_em)}` : ''}
                </span>
                {p.em_analise && <span className="note" role="status">Pagamento recebido. Estamos conferindo e liberamos o plano em breve.</span>}
                {aberta && (
                  <div className="row" style={{ gap: 8 }}>
                    <button className="btn small primary" disabled={ocupado === p.id}
                      onClick={() => agir(p, () => (p.link_pagamento ? Promise.resolve(p.link_pagamento) : gerarLinkDoPedido(p.id)), '', r => window.location.assign(String(r)))}>Pagar</button>
                    <button className="btn small danger" disabled={ocupado === p.id} onClick={() => agir(p, () => cancelarPedidoDoCliente(p.id), 'Cobrança cancelada.')}>Cancelar cobrança</button>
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
