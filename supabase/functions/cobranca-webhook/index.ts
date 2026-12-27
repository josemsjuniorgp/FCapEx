// Função de servidor: aviso (webhook) do Mercado Pago quando um pagamento muda de situação.
// 1) confere a assinatura (x-signature) com o segredo do webhook: aviso sem assinatura válida é recusado (401);
// 2) NÃO confia no conteúdo do aviso: consulta o pagamento na API do Mercado Pago com o token do FCapEx;
// 3) entrega ao banco (registrar_pagamento_mp), que confere o valor, não duplica e aplica o contrato.
// 4) pagamento recém-aprovado: pede a nota fiscal à função nota-fiscal (etapa separada; se falhar, o pagamento continua valendo).
// Responde 200 quando o aviso foi tratado ou não é para nós; 5xx quando vale o Mercado Pago tentar de novo.
// Segredos (Edge Functions > Secrets): MP_ACCESS_TOKEN (token da aplicação), MP_WEBHOOK_SECRET (assinatura secreta do webhook),
//   MP_API_BASE (opcional; padrão https://api.mercadopago.com — os testes apontam para um Mercado Pago de mentira).
// Publique com "Verify JWT" DESLIGADO: o Mercado Pago não manda token do Supabase; a proteção é a assinatura.

import { assinaturaValida, registroDoPagamento, type PagamentoMp } from './mercadopago.ts';

const URL_BASE = Deno.env.get('SUPABASE_URL')!;
const SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const resposta = (status: number, corpo: Record<string, unknown>) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async req => {
  if (req.method !== 'POST') return resposta(405, { erro: 'Método não permitido' });
  const segredo = Deno.env.get('MP_WEBHOOK_SECRET');
  const token = Deno.env.get('MP_ACCESS_TOKEN');
  if (!segredo || !token) return resposta(503, { erro: 'Cobrança ainda não configurada.' });
  const apiBase = (Deno.env.get('MP_API_BASE') ?? 'https://api.mercadopago.com').replace(/\/+$/, '');

  const url = new URL(req.url);
  let corpo: Record<string, unknown> = {};
  try { corpo = await req.json(); } catch { /* o Mercado Pago às vezes manda só a query */ }
  const dataId = String(url.searchParams.get('data.id') ?? (corpo.data as Record<string, unknown> | undefined)?.id ?? '');
  const tipo = String(url.searchParams.get('type') ?? corpo.type ?? '');

  const ok = await assinaturaValida({ segredo, cabecalho: req.headers.get('x-signature'), requestId: req.headers.get('x-request-id'), dataId });
  if (!ok) return resposta(401, { erro: 'Assinatura inválida.' });
  if (tipo !== 'payment' || !/^\d{1,20}$/.test(dataId)) return resposta(200, { ignorado: 'tipo de aviso sem tratamento' });

  // a verdade vem da API do Mercado Pago, não do aviso
  let pagamento: PagamentoMp;
  try {
    const r = await fetch(`${apiBase}/v1/payments/${dataId}`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.status === 404) return resposta(200, { ignorado: 'pagamento não encontrado' });
    if (!r.ok) return resposta(502, { erro: `Mercado Pago respondeu ${r.status}` });
    pagamento = await r.json();
  } catch (e) {
    return resposta(502, { erro: `Falha ao consultar o Mercado Pago: ${String(e).slice(0, 200)}` });
  }

  const reg = registroDoPagamento(pagamento);
  if (!reg) return resposta(200, { ignorado: 'pagamento que não é de uma cobrança do FCapEx' });

  const r = await fetch(`${URL_BASE}/rest/v1/rpc/registrar_pagamento_mp`, {
    method: 'POST',
    headers: { apikey: SERVICO, Authorization: `Bearer ${SERVICO}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_pedido: reg.pedido, p_mp_id: reg.mp_id, p_status: reg.status, p_valor_centavos: reg.valor_centavos, p_metodo: reg.metodo, p_parcelas: reg.parcelas }),
  });
  if (!r.ok) return resposta(500, { erro: `Banco respondeu ${r.status}: ${(await r.text()).slice(0, 300)}` });
  const resultado = await r.json() as { resultado?: string };

  // Pagamento recém-confirmado: pede a nota fiscal à função nota-fiscal (que fala com o eNotas). Etapa SEPARADA: se a função não estiver
  // no ar, faltar configuração ou o eNotas falhar, o pagamento e o plano já estão salvos e o operador emite/tenta de novo pelo painel.
  // Só no primeiro aviso de um pagamento aprovado; avisos repetidos do Mercado Pago ("ja_aplicado") não pedem nada.
  if (['aplicado', 'pago_sem_contrato', 'pago_apos_cancelar'].includes(resultado.resultado ?? '')) {
    const pedir = fetch(`${URL_BASE}/functions/v1/nota-fiscal`, {
      method: 'POST', headers: { apikey: SERVICO, Authorization: `Bearer ${SERVICO}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ pedido_id: reg.pedido, acao: 'emitir' }), signal: AbortSignal.timeout(30000),
    }).then(x => x.body?.cancel()).catch(() => undefined);
    const rt = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;
    if (rt?.waitUntil) rt.waitUntil(pedir); else await pedir;   // com waitUntil o Mercado Pago recebe o 200 sem esperar a nota
  }
  return resposta(200, resultado);
});
