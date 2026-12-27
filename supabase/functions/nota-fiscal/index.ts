// Função de servidor: emite e cancela a nota fiscal de serviço (NFS-e) de uma cobrança paga, pelo eNotas (Nota Gateway).
// Quem chama:
//   * o próprio servidor (cobranca-webhook), com a chave de serviço, logo depois de um pagamento aprovado: só "emitir";
//   * o operador, pelo painel (sessão de quem opera a plataforma): "emitir" (ou tentar de novo) e "cancelar".
// Fluxo de "emitir": o banco reserva a nota (preparar_nota: pedido pago, dados do comprador, sem duplicar) -> POST no eNotas ->
//   registra "emitindo" (ou "erro", que o operador vê e pode tentar de novo). A resposta final (autorizada/negada) chega depois, pelo nota-webhook.
// Fluxo de "cancelar": o banco só deixa cancelar nota autorizada (preparar_cancelamento_nota) -> DELETE no eNotas; o resultado chega pelo nota-webhook.
// Falhar aqui NUNCA desfaz o pagamento nem o plano: a nota é uma etapa separada e repetível.
// Segredos (Edge Functions > Secrets): ENOTAS_API_KEY, ENOTAS_EMPRESA_ID, ENOTAS_ISS_ALIQUOTA, ENOTAS_ITEM_LC116 e/ou ENOTAS_CODIGO_SERVICO;
//   opcionais: ENOTAS_AMBIENTE (producao; o padrão é homologacao = teste), ENOTAS_CNAE, ENOTAS_DESCRICAO_PREFIXO, ENOTAS_SERVICO_EXTRA (JSON), ENOTAS_API_BASE.
// Publique com "Verify JWT" LIGADO.

import { iguaisSemPressa, lerConfig, montarNota, motivoCurto, type PedidoParaNota } from './nota.ts';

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
const rpc = (nome: string, args: Record<string, unknown>) =>
  fetch(`${URL_BASE}/rest/v1/rpc/${nome}`, { method: 'POST', headers: comoServico, body: JSON.stringify(args) });
const registrar = (pedido: string, status: string, extra: Record<string, unknown> = {}) =>
  rpc('registrar_nota', { p_pedido: pedido, p_status: status, ...extra });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return resposta(405, { erro: 'Método não permitido' });

  // quem chama: o servidor (chave de serviço) ou um operador logado
  const auth = req.headers.get('Authorization') ?? '';
  const interno = iguaisSemPressa(auth, `Bearer ${SERVICO}`);
  let operador: string | null = null;
  if (!interno) {
    const eu = await fetch(`${URL_BASE}/auth/v1/user`, { headers: { apikey: ANON, Authorization: auth } });
    if (!eu.ok) return resposta(401, { erro: 'É preciso estar logado.' });
    const usuario = (await eu.json()) as { id?: string };
    const op = await fetch(`${URL_BASE}/rest/v1/rpc/eh_operador`, { method: 'POST', headers: { apikey: ANON, Authorization: auth, 'Content-Type': 'application/json' }, body: '{}' });
    if (!op.ok || (await op.json()) !== true || !usuario.id) return resposta(403, { erro: 'Sem permissão.' });
    operador = usuario.id;
  }

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return resposta(400, { erro: 'Pedido inválido.' }); }
  const id = String(b.pedido_id ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return resposta(400, { erro: 'Cobrança inválida.' });
  const acao = String(b.acao ?? 'emitir');
  if (acao !== 'emitir' && acao !== 'cancelar') return resposta(400, { erro: 'Ação inválida.' });
  if (acao === 'cancelar' && interno) return resposta(403, { erro: 'Sem permissão.' });

  const lida = lerConfig(n => Deno.env.get(n));
  if (!lida.ok) return resposta(503, { erro: `Nota fiscal ainda não configurada no servidor: faltam ${lida.faltam.join(', ')}.` });
  const cfg = lida.config;
  const cabecalho = { Authorization: `Basic ${cfg.chave}`, 'Content-Type': 'application/json' };
  const urlNotas = `${cfg.apiBase}/v1/empresas/${encodeURIComponent(cfg.empresaId)}/nfes`;

  if (acao === 'cancelar') {
    const pr = await rpc('preparar_cancelamento_nota', { p_pedido: id, p_operador: operador });
    if (!pr.ok) return resposta(500, { erro: 'Não consegui preparar o cancelamento. Tente de novo.' });
    const prep = (await pr.json()) as { resultado: string; id_externo?: string; status?: string };
    if (prep.resultado === 'sem_nota') return resposta(404, { erro: 'Esta cobrança não tem nota fiscal.' });
    if (prep.resultado === 'ja_cancelada') return resposta(200, { resultado: 'ja_cancelada' });
    if (prep.resultado === 'ja_cancelando') return resposta(200, { resultado: 'ja_cancelando' });
    if (prep.resultado === 'nao_cancelavel') return resposta(409, { erro: 'Só dá para cancelar uma nota já autorizada.' });
    if (prep.resultado !== 'pronto' || !prep.id_externo) return resposta(500, { erro: 'Resposta inesperada do banco.' });
    let falha = '';
    try {
      const r = await fetch(`${urlNotas}/porIdExterno/${encodeURIComponent(prep.id_externo)}`, { method: 'DELETE', headers: cabecalho });
      if (!r.ok) falha = `O eNotas recusou o cancelamento (${r.status}): ${motivoCurto(await r.text())}`;
    } catch (e) { falha = `Falha ao falar com o eNotas: ${motivoCurto(e, 200)}`; }
    if (falha) {
      await registrar(id, 'autorizada', { p_motivo: falha });   // nada mudou na nota: volta a "autorizada" com o motivo à vista
      return resposta(502, { erro: falha });
    }
    return resposta(200, { resultado: 'cancelamento_pedido' });
  }

  // emitir
  const pr = await rpc('preparar_nota', { p_pedido: id, p_ambiente: cfg.ambiente, p_operador: operador });
  if (!pr.ok) return resposta(500, { erro: 'Não consegui preparar a nota. Tente de novo.' });
  const prep = (await pr.json()) as { resultado: string; status?: string; id_externo?: string; descricao?: string; valor_centavos?: number; comprador?: PedidoParaNota['comprador'] };
  if (prep.resultado === 'pedido_desconhecido') return resposta(404, { erro: 'Cobrança não encontrada.' });
  if (prep.resultado === 'pedido_nao_pago') return resposta(409, { erro: 'Só se emite nota de uma cobrança paga.' });
  if (prep.resultado === 'sem_comprador') return resposta(409, { erro: 'Faltam os dados do comprador para a nota. Preencha em "Dados para a nota".' });
  if (prep.resultado === 'ja_emitida') return resposta(200, { resultado: 'ja_emitida', status: prep.status ?? null });
  if (prep.resultado !== 'pronto' || !prep.id_externo || !prep.comprador) return resposta(500, { erro: 'Resposta inesperada do banco.' });

  const corpo = montarNota({ id_externo: prep.id_externo, descricao: String(prep.descricao ?? ''), valor_centavos: Number(prep.valor_centavos), comprador: prep.comprador }, cfg);
  let falha = '';
  let nfeId: string | null = null;
  try {
    const r = await fetch(urlNotas, { method: 'POST', headers: cabecalho, body: JSON.stringify(corpo) });
    const texto = await r.text();
    if (!r.ok) falha = `O eNotas recusou o pedido (${r.status}): ${motivoCurto(texto)}`;
    else { try { const j = JSON.parse(texto) as { nfeId?: unknown }; if (typeof j.nfeId === 'string') nfeId = j.nfeId; } catch { /* resposta sem corpo: segue */ } }
  } catch (e) { falha = `Falha ao falar com o eNotas: ${motivoCurto(e, 200)}`; }

  if (falha) {
    await registrar(id, 'erro', { p_motivo: falha });
    return resposta(502, { erro: falha });
  }
  await registrar(id, 'emitindo', { p_nfe_id: nfeId });
  return resposta(200, { resultado: 'enviada', ambiente: cfg.ambiente });
});
