// Função de servidor: aviso (webhook) do Mercado Pago quando um pagamento ou uma assinatura muda de situação.
// 1) confere a assinatura (x-signature) com o segredo do webhook: aviso sem assinatura válida é recusado (401);
// 2) NÃO confia no conteúdo do aviso: consulta o recurso na API do Mercado Pago com o token do FCapEx;
// 3) entrega ao banco (registrar_pagamento_mp), que confere o valor, não duplica e aplica o contrato.
// 4) pagamento recém-aprovado: pede a nota fiscal à função nota-fiscal (etapa separada; se falhar, o pagamento continua valendo).
// 5) assinatura mensal (D3): "subscription_preapproval" traz a situação da assinatura (registrar_assinatura_mp) e
//    "subscription_authorized_payment" traz cada cobrança mensal (registrar_cobranca_assinatura: cria o pedido do mês e renova o plano).
//    O aviso "payment" de uma mensalidade também é entendido, quando a referência é a de uma assinatura nossa.
// Responde 200 quando o aviso foi tratado ou não é para nós; 5xx quando vale o Mercado Pago tentar de novo.
// Segredos (Edge Functions > Secrets): MP_ACCESS_TOKEN (token da aplicação), MP_WEBHOOK_SECRET (assinatura secreta do webhook),
//   MP_API_BASE (opcional; padrão https://api.mercadopago.com — os testes apontam para um Mercado Pago de mentira).
// Publique com "Verify JWT" DESLIGADO: o Mercado Pago não manda token do Supabase; a proteção é a assinatura.

import { assinaturaValida, registroDoPagamento, type PagamentoMp, type RegistroPagamento } from './mercadopago.ts';
import { idDeAssinaturaValido, registroDaAssinatura, registroDaCobranca, type AssinaturaMp, type CobrancaMp } from './assinatura.ts';

const URL_BASE = Deno.env.get('SUPABASE_URL')!;
const SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const resposta = (status: number, corpo: Record<string, unknown>) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
const rpc = (nome: string, args: Record<string, unknown>) =>
  fetch(`${URL_BASE}/rest/v1/rpc/${nome}`, {
    method: 'POST', headers: { apikey: SERVICO, Authorization: `Bearer ${SERVICO}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args),
  });

// Pagamento recém-confirmado: pede a nota fiscal à função nota-fiscal (que fala com o eNotas). Etapa SEPARADA: se a função não estiver
// no ar, faltar configuração ou o eNotas falhar, o pagamento e o plano já estão salvos e o operador emite/tenta de novo pelo painel.
// Só no primeiro aviso de um pagamento aprovado; avisos repetidos do Mercado Pago ("ja_aplicado") não pedem nada.
async function pedirNotaSePreciso(resultado: string | undefined, pedido: string) {
  if (!['aplicado', 'pago_sem_contrato', 'pago_apos_cancelar'].includes(resultado ?? '')) return;
  const pedir = fetch(`${URL_BASE}/functions/v1/nota-fiscal`, {
    method: 'POST', headers: { apikey: SERVICO, Authorization: `Bearer ${SERVICO}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ pedido_id: pedido, acao: 'emitir' }), signal: AbortSignal.timeout(30000),
  }).then(x => x.body?.cancel()).catch(() => undefined);
  const rt = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(pedir); else await pedir;   // com waitUntil o Mercado Pago recebe o 200 sem esperar a nota
}

// Mensalidade que chegou como "payment" (a referência é o id de uma assinatura nossa). Nulo = também não é de assinatura.
async function mensalidade(reg: RegistroPagamento): Promise<{ resultado?: string; pedido?: string } | 'erro' | null> {
  const r = await rpc('registrar_cobranca_assinatura', {
    p_assinatura: reg.pedido, p_mp_assinatura_id: null, p_mp_pagamento_id: reg.mp_id, p_status: reg.status,
    p_valor_centavos: reg.valor_centavos, p_metodo: reg.metodo, p_parcelas: reg.parcelas,
  });
  if (r.status === 404) return null;   // banco sem a migração das assinaturas: a função não existe, o aviso segue como "pedido_desconhecido"
  if (!r.ok) return 'erro';
  const res = await r.json() as { resultado?: string; pedido?: string };
  return res.resultado === 'assinatura_desconhecida' ? null : res;
}

Deno.serve(async req => {
  if (req.method !== 'POST') return resposta(405, { erro: 'Método não permitido' });
  const segredo = Deno.env.get('MP_WEBHOOK_SECRET');
  const token = Deno.env.get('MP_ACCESS_TOKEN');
  if (!segredo || !token) return resposta(503, { erro: 'Cobrança ainda não configurada.' });
  const apiBase = (Deno.env.get('MP_API_BASE') ?? 'https://api.mercadopago.com').replace(/\/+$/, '');
  const consultar = (caminho: string) => fetch(`${apiBase}${caminho}`, { headers: { Authorization: `Bearer ${token}` } });

  const url = new URL(req.url);
  let corpo: Record<string, unknown> = {};
  try { corpo = await req.json(); } catch { /* o Mercado Pago às vezes manda só a query */ }
  const dataId = String(url.searchParams.get('data.id') ?? (corpo.data as Record<string, unknown> | undefined)?.id ?? '');
  const tipo = String(url.searchParams.get('type') ?? corpo.type ?? '');

  const ok = await assinaturaValida({ segredo, cabecalho: req.headers.get('x-signature'), requestId: req.headers.get('x-request-id'), dataId });
  if (!ok) return resposta(401, { erro: 'Assinatura inválida.' });

  // ---- assinatura mensal: situação da assinatura
  if (tipo === 'subscription_preapproval') {
    if (!idDeAssinaturaValido(dataId)) return resposta(200, { ignorado: 'identificador de assinatura inválido' });
    let a: AssinaturaMp;
    try {
      const r = await consultar(`/preapproval/${dataId}`);
      if (r.status === 404) return resposta(200, { ignorado: 'assinatura não encontrada' });
      if (!r.ok) return resposta(502, { erro: `Mercado Pago respondeu ${r.status}` });
      a = await r.json();
    } catch (e) { return resposta(502, { erro: `Falha ao consultar o Mercado Pago: ${String(e).slice(0, 200)}` }); }
    const reg = registroDaAssinatura(a);
    if (!reg) return resposta(200, { ignorado: 'assinatura sem dados que sirvam' });
    let alvo = reg.assinatura;
    if (!alvo) {   // sem a nossa referência: tenta pelo identificador do Mercado Pago
      const q = await rpc('assinatura_do_mp', { p_mp_id: reg.mp_id });
      if (q.ok) { const v = await q.json(); alvo = typeof v === 'string' ? v : null; }
    }
    if (!alvo) return resposta(200, { ignorado: 'assinatura que não é do FCapEx' });
    const r = await rpc('registrar_assinatura_mp', { p_assinatura: alvo, p_mp_id: reg.mp_id, p_status: reg.status, p_valor_centavos: reg.valor_centavos, p_proxima: reg.proxima });
    if (!r.ok) return resposta(500, { erro: `Banco respondeu ${r.status}: ${(await r.text()).slice(0, 300)}` });
    return resposta(200, await r.json());
  }

  // ---- assinatura mensal: cada cobrança (com o pagamento dela)
  if (tipo === 'subscription_authorized_payment') {
    if (!/^\d{1,20}$/.test(dataId)) return resposta(200, { ignorado: 'identificador de cobrança inválido' });
    let c: CobrancaMp;
    try {
      const r = await consultar(`/authorized_payments/${dataId}`);
      if (r.status === 404) return resposta(200, { ignorado: 'cobrança não encontrada' });
      if (!r.ok) return resposta(502, { erro: `Mercado Pago respondeu ${r.status}` });
      c = await r.json();
    } catch (e) { return resposta(502, { erro: `Falha ao consultar o Mercado Pago: ${String(e).slice(0, 200)}` }); }
    const cob = registroDaCobranca(c);
    if (!cob) return resposta(200, { ignorado: 'cobrança ainda sem pagamento' });
    let pagamento: PagamentoMp;
    try {
      const r = await consultar(`/v1/payments/${cob.pagamento}`);
      if (r.status === 404) return resposta(200, { ignorado: 'pagamento não encontrado' });
      if (!r.ok) return resposta(502, { erro: `Mercado Pago respondeu ${r.status}` });
      pagamento = await r.json();
    } catch (e) { return resposta(502, { erro: `Falha ao consultar o Mercado Pago: ${String(e).slice(0, 200)}` }); }
    if (pagamento.currency_id && pagamento.currency_id !== 'BRL') return resposta(200, { ignorado: 'pagamento em outra moeda' });
    let alvo = cob.assinatura;
    if (!alvo && cob.mp_assinatura_id) {
      const q = await rpc('assinatura_do_mp', { p_mp_id: cob.mp_assinatura_id });
      if (q.ok) { const v = await q.json(); alvo = typeof v === 'string' ? v : null; }
    }
    if (!alvo) return resposta(200, { ignorado: 'cobrança que não é de uma assinatura do FCapEx' });
    const valor = Math.round(Number(pagamento.transaction_amount ?? 0) * 100);
    const r = await rpc('registrar_cobranca_assinatura', {
      p_assinatura: alvo, p_mp_assinatura_id: cob.mp_assinatura_id, p_mp_pagamento_id: cob.pagamento,
      p_status: String(pagamento.status ?? c.payment?.status ?? '').slice(0, 40),
      p_valor_centavos: Number.isFinite(valor) && valor >= 0 ? valor : 0,
      p_metodo: pagamento.payment_type_id ? String(pagamento.payment_type_id).slice(0, 40) : null,
      p_parcelas: Math.max(1, Math.floor(Number(pagamento.installments) || 1)),
    });
    if (!r.ok) return resposta(500, { erro: `Banco respondeu ${r.status}: ${(await r.text()).slice(0, 300)}` });
    const res = await r.json() as { resultado?: string; pedido?: string };
    if (res.pedido) await pedirNotaSePreciso(res.resultado, res.pedido);
    return resposta(200, res);
  }

  if (tipo !== 'payment' || !/^\d{1,20}$/.test(dataId)) return resposta(200, { ignorado: 'tipo de aviso sem tratamento' });

  // a verdade vem da API do Mercado Pago, não do aviso
  let pagamento: PagamentoMp;
  try {
    const r = await consultar(`/v1/payments/${dataId}`);
    if (r.status === 404) return resposta(200, { ignorado: 'pagamento não encontrado' });
    if (!r.ok) return resposta(502, { erro: `Mercado Pago respondeu ${r.status}` });
    pagamento = await r.json();
  } catch (e) {
    return resposta(502, { erro: `Falha ao consultar o Mercado Pago: ${String(e).slice(0, 200)}` });
  }

  const reg = registroDoPagamento(pagamento);
  if (!reg) return resposta(200, { ignorado: 'pagamento que não é de uma cobrança do FCapEx' });

  const r = await rpc('registrar_pagamento_mp', { p_pedido: reg.pedido, p_mp_id: reg.mp_id, p_status: reg.status, p_valor_centavos: reg.valor_centavos, p_metodo: reg.metodo, p_parcelas: reg.parcelas });
  if (!r.ok) return resposta(500, { erro: `Banco respondeu ${r.status}: ${(await r.text()).slice(0, 300)}` });
  let resultado = await r.json() as { resultado?: string; pedido?: string };
  let pedido = reg.pedido;

  // a referência pode ser a de uma assinatura (mensalidade): nesse caso o pedido do mês é criado aqui
  // (num banco sem a migração das assinaturas a função não existe: o aviso fica como "pedido_desconhecido", como sempre foi)
  if (resultado.resultado === 'pedido_desconhecido') {
    const m = await mensalidade(reg).catch(() => null);
    if (m === 'erro') return resposta(500, { erro: 'Não consegui registrar a mensalidade. O Mercado Pago vai tentar de novo.' });
    if (m) { resultado = m; if (m.pedido) pedido = m.pedido; }
  }

  await pedirNotaSePreciso(resultado.resultado, pedido);
  return resposta(200, resultado);
});
