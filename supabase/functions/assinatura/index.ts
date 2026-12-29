// Função de servidor: cria o link da renovação no cartão (mensal ou automática anual) no Mercado Pago, atualiza a situação dela e a cancela. SÓ para quem opera a plataforma.
//   * acao "link": o banco confirma que a assinatura ainda aguarda (preparar_assinatura_link) -> POST /preapproval (pendente) -> guarda o link.
//     O cliente abre o link, escolhe o cartão no Mercado Pago e a assinatura passa a "ativa" pelo aviso (cobranca-webhook). Repetir devolve o mesmo link.
//   * acao "atualizar": consulta GET /preapproval/{id} na hora e registra a situação (a mesma regra do aviso automático do Mercado Pago, que pode não chegar).
//     Não renova plano nem emite nota: cobranças aprovadas continuam vindo só pelo aviso de pagamento.
//   * acao "cancelar": PUT /preapproval/{id} com status cancelled; só se o Mercado Pago aceitar a assinatura vira "cancelada" (e a auditoria registra quem).
//     O plano já pago continua até o fim do período; nada é devolvido por aqui.
// Segredos: MP_ACCESS_TOKEN, MP_API_BASE (opcional), SITE_URL (opcional; padrão https://www.fcapex.com.br).
// Publique com "Verify JWT" LIGADO.

import { type AssinaturaMp, idDeAssinaturaValido, iguaisSemPressa, jaCanceladaNoMercadoPago, montarAssinatura, motivoCurto, registroDaAssinatura, resumoDaAtualizacao } from './mp.ts';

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
const rpc = (nome: string, args: Record<string, unknown>) =>
  fetch(`${URL_BASE}/rest/v1/rpc/${nome}`, { method: 'POST', headers: { apikey: SERVICO, Authorization: `Bearer ${SERVICO}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return resposta(405, { erro: 'Método não permitido' });
  const token = Deno.env.get('MP_ACCESS_TOKEN');
  if (!token) return resposta(503, { erro: 'Cobrança ainda não configurada: faltam as credenciais do Mercado Pago.' });
  const apiBase = (Deno.env.get('MP_API_BASE') ?? 'https://api.mercadopago.com').replace(/\/+$/, '');
  const site = (Deno.env.get('SITE_URL') ?? 'https://www.fcapex.com.br').replace(/\/+$/, '') + '/';

  // quem chama: um operador logado (a chave de serviço não vale aqui)
  const auth = req.headers.get('Authorization') ?? '';
  if (iguaisSemPressa(auth, `Bearer ${SERVICO}`)) return resposta(403, { erro: 'Sem permissão.' });
  const eu = await fetch(`${URL_BASE}/auth/v1/user`, { headers: { apikey: ANON, Authorization: auth } });
  if (!eu.ok) return resposta(401, { erro: 'É preciso estar logado.' });
  const usuario = (await eu.json()) as { id?: string };
  const op = await fetch(`${URL_BASE}/rest/v1/rpc/eh_operador`, { method: 'POST', headers: { apikey: ANON, Authorization: auth, 'Content-Type': 'application/json' }, body: '{}' });
  if (!op.ok || (await op.json()) !== true || !usuario.id) return resposta(403, { erro: 'Sem permissão.' });

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return resposta(400, { erro: 'Pedido inválido.' }); }
  const id = String(b.assinatura_id ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return resposta(400, { erro: 'Assinatura inválida.' });
  const acao = String(b.acao ?? 'link');
  if (acao !== 'link' && acao !== 'cancelar' && acao !== 'atualizar') return resposta(400, { erro: 'Ação inválida.' });
  const cabecalho = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  if (acao === 'atualizar') {
    const pr = await rpc('preparar_cancelamento_assinatura', { p_assinatura: id });   // só lê: devolve o identificador no Mercado Pago
    if (!pr.ok) return resposta(500, { erro: 'Não consegui consultar a renovação. Tente de novo.' });
    const prep = (await pr.json()) as { resultado: string; mp_assinatura_id?: string | null };
    if (prep.resultado === 'assinatura_desconhecida') return resposta(404, { erro: 'Assinatura não encontrada.' });
    if (prep.resultado === 'ja_cancelada') return resposta(200, { resultado: 'ja_cancelada', mensagem: resumoDaAtualizacao('ja_cancelada') });
    const mpId = prep.mp_assinatura_id ?? null;
    if (prep.resultado !== 'pronto') return resposta(500, { erro: 'Resposta inesperada do banco.' });
    if (!mpId || !idDeAssinaturaValido(mpId)) return resposta(409, { erro: 'Esta renovação ainda não tem assinatura no Mercado Pago. Gere o link e espere o cliente abri-lo.' });
    let a: AssinaturaMp;
    try {
      const r = await fetch(`${apiBase}/preapproval/${mpId}`, { headers: cabecalho });
      if (r.status === 404) return resposta(404, { erro: 'O Mercado Pago não encontrou esta assinatura.' });
      if (!r.ok) return resposta(502, { erro: `O Mercado Pago respondeu ${r.status}: ${motivoCurto(await r.text())}` });
      a = await r.json();
    } catch (e) { return resposta(502, { erro: `Falha ao falar com o Mercado Pago: ${motivoCurto(e, 200)}` }); }
    const reg = registroDaAssinatura(a);
    if (!reg || reg.mp_id !== mpId) return resposta(502, { erro: 'O Mercado Pago devolveu uma resposta que não serve para esta renovação.' });
    const rg = await rpc('registrar_assinatura_mp', { p_assinatura: id, p_mp_id: reg.mp_id, p_status: reg.status, p_valor_centavos: reg.valor_centavos, p_proxima: reg.proxima });
    if (!rg.ok) return resposta(500, { erro: 'Consultei o Mercado Pago, mas não consegui registrar aqui. Tente de novo.' });
    const saida = (await rg.json()) as { resultado: string; status?: string };
    return resposta(200, { resultado: saida.resultado, status: saida.status ?? null, status_mp: reg.status, mensagem: resumoDaAtualizacao(saida.resultado, saida.status) });
  }

  if (acao === 'cancelar') {
    const pr = await rpc('preparar_cancelamento_assinatura', { p_assinatura: id });
    if (!pr.ok) return resposta(500, { erro: 'Não consegui preparar o cancelamento. Tente de novo.' });
    const prep = (await pr.json()) as { resultado: string; mp_assinatura_id?: string | null };
    if (prep.resultado === 'assinatura_desconhecida') return resposta(404, { erro: 'Assinatura não encontrada.' });
    if (prep.resultado === 'ja_cancelada') return resposta(200, { resultado: 'ja_cancelada' });
    if (prep.resultado !== 'pronto') return resposta(500, { erro: 'Resposta inesperada do banco.' });
    const mpId = prep.mp_assinatura_id ?? null;
    if (mpId) {
      if (!/^[0-9a-zA-Z]{8,64}$/.test(mpId)) return resposta(500, { erro: 'Identificador da assinatura inválido.' });
      try {
        const r = await fetch(`${apiBase}/preapproval/${mpId}`, { method: 'PUT', headers: cabecalho, body: JSON.stringify({ status: 'cancelled' }) });
        if (!r.ok) {
          const texto = await r.text();
          // já cancelada no Mercado Pago (ele cancela sozinho, por exemplo depois de recusar o cartão): segue e cancela aqui também
          if (!jaCanceladaNoMercadoPago(r.status, texto)) return resposta(502, { erro: `O Mercado Pago recusou o cancelamento (${r.status}): ${motivoCurto(texto)}` });
        }
      } catch (e) { return resposta(502, { erro: `Falha ao falar com o Mercado Pago: ${motivoCurto(e, 200)}` }); }
    }
    const rg = await rpc('registrar_assinatura_mp', { p_assinatura: id, p_mp_id: mpId, p_status: 'cancelled', p_operador: usuario.id });
    if (!rg.ok) return resposta(500, { erro: 'O Mercado Pago cancelou, mas não consegui registrar aqui. O aviso dele ajusta a situação em instantes.' });
    return resposta(200, { resultado: 'cancelada' });
  }

  // link
  const pr = await rpc('preparar_assinatura_link', { p_assinatura: id });
  if (!pr.ok) return resposta(500, { erro: 'Não consegui preparar a assinatura. Tente de novo.' });
  const prep = (await pr.json()) as { resultado: string; link?: string; status?: string; valor_centavos?: number; pagador_email?: string; inicio?: string | null; plano?: 'individual' | 'empresa'; meses?: number };
  if (prep.resultado === 'assinatura_desconhecida') return resposta(404, { erro: 'Assinatura não encontrada.' });
  if (prep.resultado === 'ja_tem_link' && prep.link) return resposta(200, { link: prep.link });
  if (prep.resultado === 'nao_aguardando') return resposta(409, { erro: 'Esta assinatura não está aguardando o cartão do cliente.' });
  if (prep.resultado !== 'pronto' || !prep.pagador_email) return resposta(500, { erro: 'Resposta inesperada do banco.' });

  const corpo = montarAssinatura({ id, valor_centavos: Number(prep.valor_centavos), pagador_email: prep.pagador_email, inicio: prep.inicio ?? null,
    plano: prep.plano === 'individual' ? 'individual' : 'empresa', meses: prep.meses === 12 ? 12 : 1 }, { site });
  let criada: { id?: string; init_point?: string };
  try {
    const r = await fetch(`${apiBase}/preapproval`, { method: 'POST', headers: { ...cabecalho, 'X-Idempotency-Key': id }, body: JSON.stringify(corpo) });
    if (!r.ok) return resposta(502, { erro: `O Mercado Pago recusou criar a assinatura (${r.status}): ${motivoCurto(await r.text())}` });
    criada = await r.json();
  } catch (e) { return resposta(502, { erro: `Falha ao falar com o Mercado Pago: ${motivoCurto(e, 200)}` }); }
  if (!criada.init_point || !criada.id) return resposta(502, { erro: 'O Mercado Pago não devolveu o link da assinatura.' });

  const rg = await rpc('registrar_assinatura_link', { p_assinatura: id, p_mp_id: criada.id, p_link: criada.init_point, p_inicio: prep.inicio ?? null });
  if (!rg.ok) return resposta(500, { erro: 'O link foi criado, mas não consegui guardá-lo. Tente de novo.' });
  return resposta(200, { link: criada.init_point });
});
