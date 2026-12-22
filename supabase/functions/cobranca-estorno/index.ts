// Função de servidor: o operador devolve um pagamento (valor inteiro) pelo painel.
// 1) confere quem é (token da sessão) e se é quem opera a plataforma (eh_operador);
// 2) lê o pedido e o pagamento aprovado; consulta o pagamento na API do Mercado Pago;
// 3) se ainda está aprovado, pede a devolução (POST /v1/payments/{id}/refunds); se já foi devolvido, só registra;
// 4) só depois de o Mercado Pago aceitar, grava no banco (registrar_estorno): pedido "estornado", auditoria e, se pedido, fim do plano.
// Repetir a chamada é seguro (chave de idempotência e checagem prévia). Se o Mercado Pago recusar, NADA muda no banco.
// Segredos: MP_ACCESS_TOKEN, MP_API_BASE (opcional). Publique com "Verify JWT" LIGADO.

import { decidirEstorno, type PagamentoDoPedido } from './estorno.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const resposta = (status: number, corpo: Record<string, unknown>) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const URL_BASE = Deno.env.get('SUPABASE_URL')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const comoServico = { apikey: SERVICO, Authorization: `Bearer ${SERVICO}`, 'Content-Type': 'application/json' };

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return resposta(405, { erro: 'Método não permitido' });
  const token = Deno.env.get('MP_ACCESS_TOKEN');
  if (!token) return resposta(503, { erro: 'Cobrança ainda não configurada: faltam as credenciais do Mercado Pago.' });
  const apiBase = (Deno.env.get('MP_API_BASE') ?? 'https://api.mercadopago.com').replace(/\/+$/, '');

  // quem chama: logado e operador
  const auth = req.headers.get('Authorization') ?? '';
  const eu = await fetch(`${URL_BASE}/auth/v1/user`, { headers: { apikey: ANON, Authorization: auth } });
  if (!eu.ok) return resposta(401, { erro: 'É preciso estar logado.' });
  const usuario = (await eu.json()) as { id?: string };
  const op = await fetch(`${URL_BASE}/rest/v1/rpc/eh_operador`, { method: 'POST', headers: { apikey: ANON, Authorization: auth, 'Content-Type': 'application/json' }, body: '{}' });
  if (!op.ok || (await op.json()) !== true || !usuario.id) return resposta(403, { erro: 'Sem permissão.' });

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return resposta(400, { erro: 'Pedido inválido.' }); }
  const id = String(b.pedido_id ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return resposta(400, { erro: 'Cobrança inválida.' });
  const encerrar = b.encerrar_plano === true;

  const lido = await fetch(`${URL_BASE}/rest/v1/pedidos?id=eq.${id}&select=id,status`, { headers: comoServico });
  const pedido = lido.ok ? ((await lido.json()) as { id: string; status: string }[])[0] : undefined;
  if (!pedido) return resposta(404, { erro: 'Cobrança não encontrada.' });
  const lidos = await fetch(`${URL_BASE}/rest/v1/pagamentos?pedido_id=eq.${id}&select=mp_pagamento_id,status`, { headers: comoServico });
  const pagamentos = lidos.ok ? ((await lidos.json()) as PagamentoDoPedido[]) : [];

  const previa = decidirEstorno(pedido.status, pagamentos, null);
  if (previa.acao === 'recusar') return resposta(previa.status, { erro: previa.erro });

  // situação real do pagamento no Mercado Pago
  let statusMp: string;
  try {
    const r = await fetch(`${apiBase}/v1/payments/${previa.pagamento}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) return resposta(502, { erro: `O Mercado Pago respondeu ${r.status} ao consultar o pagamento: ${(await r.text()).slice(0, 300)}` });
    statusMp = String(((await r.json()) as { status?: string }).status ?? '');
  } catch (e) { return resposta(502, { erro: `Falha ao falar com o Mercado Pago: ${String(e).slice(0, 200)}` }); }

  const decisao = decidirEstorno(pedido.status, pagamentos, statusMp);
  if (decisao.acao === 'recusar') return resposta(decisao.status, { erro: decisao.erro });
  if (decisao.acao === 'devolver') {
    try {
      const r = await fetch(`${apiBase}/v1/payments/${decisao.pagamento}/refunds`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Idempotency-Key': `estorno-${decisao.pagamento}` }, body: '{}',
      });
      if (!r.ok) return resposta(502, { erro: `O Mercado Pago recusou a devolução (${r.status}): ${(await r.text()).slice(0, 300)}` });
    } catch (e) { return resposta(502, { erro: `Falha ao falar com o Mercado Pago: ${String(e).slice(0, 200)}` }); }
  }

  const g = await fetch(`${URL_BASE}/rest/v1/rpc/registrar_estorno`, {
    method: 'POST', headers: comoServico, body: JSON.stringify({ p_pedido: id, p_operador: usuario.id, p_encerrar: encerrar }),
  });
  if (!g.ok) return resposta(500, { erro: 'O Mercado Pago devolveu o valor, mas não consegui registrar aqui. Tente de novo: a devolução não se repete.' });
  return resposta(200, await g.json() as Record<string, unknown>);
});
