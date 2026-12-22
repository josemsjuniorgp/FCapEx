// Função de servidor: gera o link de pagamento (Checkout Pro do Mercado Pago) de uma cobrança já criada (pelo operador no painel, ou pelo administrador da empresa na página Plano).
// 1) confere quem é (token da sessão) e se pode gerar o link DESTE pedido (pode_gerar_link: o operador sempre; o administrador só com o autoatendimento ligado);
// 2) lê o pedido (aberto e dentro do prazo) e cria a preferência de pagamento no Mercado Pago, com o pedido como referência;
// 3) guarda o link no pedido e devolve. Repetir a chamada devolve o mesmo link (idempotente).
// Segredos: MP_ACCESS_TOKEN, MP_API_BASE (opcional), SITE_URL (opcional; padrão https://www.fcapex.com.br).
// Publique com "Verify JWT" LIGADO.

import { montarPreferencia, type PedidoParaLink } from './preferencia.ts';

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

interface Pedido extends PedidoParaLink { status: string; link_pagamento: string | null }

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return resposta(405, { erro: 'Método não permitido' });
  const token = Deno.env.get('MP_ACCESS_TOKEN');
  if (!token) return resposta(503, { erro: 'Cobrança ainda não configurada: faltam as credenciais do Mercado Pago.' });
  const apiBase = (Deno.env.get('MP_API_BASE') ?? 'https://api.mercadopago.com').replace(/\/+$/, '');
  const site = (Deno.env.get('SITE_URL') ?? 'https://www.fcapex.com.br').replace(/\/+$/, '') + '/';

  // quem chama: precisa estar logado
  const auth = req.headers.get('Authorization') ?? '';
  const eu = await fetch(`${URL_BASE}/auth/v1/user`, { headers: { apikey: ANON, Authorization: auth } });
  if (!eu.ok) return resposta(401, { erro: 'É preciso estar logado.' });

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return resposta(400, { erro: 'Pedido inválido.' }); }
  const id = String(b.pedido_id ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return resposta(400, { erro: 'Cobrança inválida.' });

  // e pode gerar o link deste pedido (o banco decide, com a sessão de quem chamou)
  const pode = await fetch(`${URL_BASE}/rest/v1/rpc/pode_gerar_link`, { method: 'POST', headers: { apikey: ANON, Authorization: auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_pedido: id }) });
  if (!pode.ok || (await pode.json()) !== true) return resposta(403, { erro: 'Sem permissão.' });

  const lido = await fetch(`${URL_BASE}/rest/v1/pedidos?id=eq.${id}&select=id,descricao,valor_centavos,parcelas_max,expira_em,status,link_pagamento`, { headers: comoServico });
  const achados = lido.ok ? await lido.json() as Pedido[] : [];
  const pedido = achados[0];
  if (!pedido) return resposta(404, { erro: 'Cobrança não encontrada.' });
  if (pedido.status !== 'aberto') return resposta(409, { erro: 'Esta cobrança não está em aberto.' });
  if (new Date(pedido.expira_em) <= new Date()) return resposta(409, { erro: 'Esta cobrança expirou. Gere uma nova.' });
  if (pedido.link_pagamento) return resposta(200, { link: pedido.link_pagamento });

  const pref = montarPreferencia(pedido, { urlBase: URL_BASE, site });
  let criada: { id?: string; init_point?: string };
  try {
    const r = await fetch(`${apiBase}/checkout/preferences`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Idempotency-Key': pedido.id }, body: JSON.stringify(pref),
    });
    if (!r.ok) return resposta(502, { erro: `O Mercado Pago recusou criar o link (${r.status}): ${(await r.text()).slice(0, 300)}` });
    criada = await r.json();
  } catch (e) {
    return resposta(502, { erro: `Falha ao falar com o Mercado Pago: ${String(e).slice(0, 200)}` });
  }
  if (!criada.init_point) return resposta(502, { erro: 'O Mercado Pago não devolveu o link de pagamento.' });

  const salvo = await fetch(`${URL_BASE}/rest/v1/pedidos?id=eq.${pedido.id}&status=eq.aberto`, {
    method: 'PATCH', headers: { ...comoServico, Prefer: 'return=minimal' },
    body: JSON.stringify({ link_pagamento: criada.init_point, mp_preferencia_id: criada.id ?? null, atualizado_em: new Date().toISOString() }),
  });
  if (!salvo.ok) return resposta(500, { erro: 'O link foi criado, mas não consegui guardá-lo. Tente de novo.' });
  return resposta(200, { link: criada.init_point });
});
