// Função de servidor: aviso (webhook) do eNotas / Nota Gateway quando uma nota chega a um estado final
// (Autorizada, Negada, Cancelada ou CancelamentoNegado). Guarda número, código de verificação, links do PDF e do XML ou o motivo da recusa.
// 1) confere o token do webhook (cabeçalho x-token, o mesmo cadastrado no painel do eNotas): aviso sem o token certo é recusado (401);
// 2) ignora (200) o que não é nosso: outro idExterno, outra empresa do eNotas ou estado intermediário;
// 3) entrega ao banco (registrar_nota), que aceita aviso repetido e fora de ordem.
// Responde 200 quando tratou ou não é para nós; 5xx quando vale o eNotas tentar de novo (ele repete até 15 vezes em cerca de 4 horas).
// Segredos: ENOTAS_WEBHOOK_TOKEN (obrigatório), ENOTAS_EMPRESA_ID (opcional aqui: se existir, só aceita avisos dessa empresa).
// No painel do eNotas, cadastre o webhook com Content-Type JSON e o mesmo token.
// Publique com "Verify JWT" DESLIGADO: o eNotas não manda token do Supabase; a proteção é o x-token.

import { iguaisSemPressa, linkSeguro, motivoCurto, pedidoDoIdExterno, situacaoDoAviso } from './aviso.ts';

const URL_BASE = Deno.env.get('SUPABASE_URL')!;
const SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const resposta = (status: number, corpo: Record<string, unknown>) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async req => {
  if (req.method !== 'POST') return resposta(405, { erro: 'Método não permitido' });
  const esperado = (Deno.env.get('ENOTAS_WEBHOOK_TOKEN') ?? '').trim();
  if (!esperado) return resposta(503, { erro: 'Nota fiscal ainda não configurada.' });
  if (!iguaisSemPressa(req.headers.get('x-token') ?? '', esperado)) return resposta(401, { erro: 'Token inválido.' });

  let a: Record<string, unknown>;
  try { a = await req.json(); } catch { return resposta(400, { erro: 'Aviso inválido.' }); }

  const empresa = (Deno.env.get('ENOTAS_EMPRESA_ID') ?? '').trim();
  if (empresa && a.empresaId && String(a.empresaId) !== empresa) return resposta(200, { ignorado: 'aviso de outra empresa' });
  const alvo = pedidoDoIdExterno(a.nfeIdExterno);
  if (!alvo) return resposta(200, { ignorado: 'nota que não é de uma cobrança do FCapEx' });
  const situacao = situacaoDoAviso(a.nfeStatus);
  if (!situacao) return resposta(200, { ignorado: 'situação sem tratamento' });

  const r = await fetch(`${URL_BASE}/rest/v1/rpc/registrar_nota`, {
    method: 'POST',
    headers: { apikey: SERVICO, Authorization: `Bearer ${SERVICO}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      p_pedido: alvo.pedido, p_status: situacao,
      p_nfe_id: typeof a.nfeId === 'string' ? a.nfeId : null,
      p_numero: a.nfeNumero == null ? null : String(a.nfeNumero).slice(0, 40),
      p_codigo: a.nfeCodigoVerificacao == null ? null : String(a.nfeCodigoVerificacao).slice(0, 80),
      p_pdf: linkSeguro(a.nfeLinkPdf), p_xml: linkSeguro(a.nfeLinkXml),
      p_motivo: situacao === 'negada' || situacao === 'cancelamento_negado' ? motivoCurto(a.nfeMotivoStatus, 500) || null : null,
    }),
  });
  if (!r.ok) return resposta(500, { erro: `Banco respondeu ${r.status}: ${(await r.text()).slice(0, 300)}` });
  return resposta(200, await r.json() as Record<string, unknown>);
});
