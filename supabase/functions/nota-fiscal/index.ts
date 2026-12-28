// Função de servidor: emite, consulta e cancela a nota fiscal de serviço (NFS-e) de uma cobrança paga, pelo eNotas Emissor (API de Vendas).
// Quem chama:
//   * o próprio servidor (cobranca-webhook), com a chave de serviço, logo depois de um pagamento aprovado: só "emitir";
//   * o operador, pelo painel (sessão de quem opera a plataforma): "emitir" (ou tentar de novo), "consultar" (botão Atualizar) e "cancelar".
// Fluxo de "emitir": o banco reserva a nota (preparar_nota: pedido pago, dados do comprador, sem duplicar) -> POST /vendas no eNotas (a nota sai na hora)
//   -> registra "emitindo" (ou "erro", que o operador vê e pode tentar de novo) -> consulta a venda mais algumas vezes para já pegar o resultado.
// O eNotas Emissor não avisa por webhook nesta API: o resultado (número, PDF, XML) vem de GET /vendas/{id}, que "consultar" repete a pedido.
// Fluxo de "cancelar": o banco só deixa cancelar nota autorizada (preparar_cancelamento_nota) -> POST /vendas/{id}/cancelar; se o eNotas respondeu ok, a nota fica "cancelada"
//   (ponto a confirmar no primeiro teste real: se a prefeitura responder depois, ajustar para ficar "cancelando" até a consulta).
// Falhar aqui NUNCA desfaz o pagamento nem o plano: a nota é uma etapa separada e repetível.
// Segredos (Edge Functions > Secrets): ENOTAS_API_KEY e ENOTAS_AMBIENTE = producao (o eNotas não tem teste);
//   opcionais: ENOTAS_ISS_ALIQUOTA, ENOTAS_DESCRICAO_PREFIXO, ENOTAS_SERVICO_EXTRA (JSON, vai na venda), ENOTAS_PRODUTO_EXTRA (JSON, vai no produto), ENOTAS_API_BASE.
// Publique com "Verify JWT" LIGADO.

import { iguaisSemPressa, lerConfig, lerVenda, montarVenda, motivoCurto, type ConfigNota, type PedidoParaNota } from './nota.ts';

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
const espera = (ms: number) => new Promise(r => setTimeout(r, ms));

interface LinhaNota { status: string; nfe_id: string | null }
async function lerNotaGuardada(pedido: string): Promise<LinhaNota | null> {
  const r = await fetch(`${URL_BASE}/rest/v1/notas_fiscais?pedido_id=eq.${pedido}&select=status,nfe_id`, { headers: comoServico });
  if (!r.ok) return null;
  const linhas = (await r.json()) as LinhaNota[];
  return linhas[0] ?? null;
}

/** Consulta a venda no eNotas e grava o que mudou. Devolve a situação guardada depois da consulta (ou null se nada mudou / falhou). */
async function consultarEGravar(pedido: string, nota: LinhaNota, cfg: ConfigNota): Promise<{ status: string | null; falha?: string }> {
  if (!nota.nfe_id) return { status: null, falha: 'A nota ainda não tem o código da venda no eNotas.' };
  let corpo: unknown;
  try {
    const r = await fetch(`${cfg.apiBase}/vendas/${encodeURIComponent(nota.nfe_id)}`, { headers: { Authorization: `Basic ${cfg.chave}` } });
    const texto = await r.text();
    if (!r.ok) return { status: null, falha: `O eNotas respondeu ${r.status} à consulta: ${motivoCurto(texto)}` };
    corpo = JSON.parse(texto);
  } catch (e) { return { status: null, falha: `Falha ao consultar o eNotas: ${motivoCurto(e, 200)}` }; }
  const l = lerVenda(corpo);

  if (nota.status === 'emitindo') {
    if (l.status === 'autorizada') {
      await registrar(pedido, 'autorizada', { p_nfe_id: nota.nfe_id, p_numero: l.numero, p_codigo: l.codigo, p_pdf: l.pdf, p_xml: l.xml });
      return { status: 'autorizada' };
    }
    if (l.status === 'negada') {
      await registrar(pedido, 'negada', { p_nfe_id: nota.nfe_id, p_motivo: l.motivo ?? 'A prefeitura negou a nota.' });
      return { status: 'negada' };
    }
    // ainda sem resposta (ou situação que não sabemos ler): fica "emitindo", com a situação do eNotas à vista para o operador
    await registrar(pedido, 'emitindo', { p_nfe_id: nota.nfe_id, p_motivo: l.situacaoBruta !== null ? `Aguardando a prefeitura (situação ${l.situacaoBruta} no eNotas).` : null });
    return { status: 'emitindo' };
  }
  if (nota.status === 'cancelando' && l.status === 'cancelada') {
    await registrar(pedido, 'cancelada', { p_nfe_id: nota.nfe_id });
    return { status: 'cancelada' };
  }
  return { status: nota.status };
}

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
  if (acao !== 'emitir' && acao !== 'cancelar' && acao !== 'consultar') return resposta(400, { erro: 'Ação inválida.' });
  if (acao === 'cancelar' && interno) return resposta(403, { erro: 'Sem permissão.' });

  const lida = lerConfig(n => Deno.env.get(n));
  if (!lida.ok) return resposta(503, { erro: `Nota fiscal ainda não configurada no servidor: faltam ${lida.faltam.join(', ')}.` });
  const cfg = lida.config;
  const cabecalho = { Authorization: `Basic ${cfg.chave}`, 'Content-Type': 'application/json' };

  if (acao === 'consultar') {
    const nota = await lerNotaGuardada(id);
    if (!nota) return resposta(404, { erro: 'Esta cobrança não tem nota fiscal.' });
    if (nota.status !== 'emitindo' && nota.status !== 'cancelando') return resposta(200, { resultado: 'sem_mudanca', status: nota.status });
    const c = await consultarEGravar(id, nota, cfg);
    if (c.falha) return resposta(502, { erro: c.falha });
    return resposta(200, { resultado: 'consultada', status: c.status });
  }

  if (acao === 'cancelar') {
    const pr = await rpc('preparar_cancelamento_nota', { p_pedido: id, p_operador: operador });
    if (!pr.ok) return resposta(500, { erro: 'Não consegui preparar o cancelamento. Tente de novo.' });
    const prep = (await pr.json()) as { resultado: string; id_externo?: string; status?: string };
    if (prep.resultado === 'sem_nota') return resposta(404, { erro: 'Esta cobrança não tem nota fiscal.' });
    if (prep.resultado === 'ja_cancelada') return resposta(200, { resultado: 'ja_cancelada' });
    if (prep.resultado === 'ja_cancelando') return resposta(200, { resultado: 'ja_cancelando' });
    if (prep.resultado === 'nao_cancelavel') return resposta(409, { erro: 'Só dá para cancelar uma nota já autorizada.' });
    if (prep.resultado !== 'pronto') return resposta(500, { erro: 'Resposta inesperada do banco.' });
    const nota = await lerNotaGuardada(id);
    let falha = '';
    if (!nota?.nfe_id) falha = 'A nota não tem o código da venda no eNotas; cancele pelo painel do eNotas.';
    else {
      try {
        const r = await fetch(`${cfg.apiBase}/vendas/${encodeURIComponent(nota.nfe_id)}/cancelar`, { method: 'POST', headers: cabecalho, body: '{}' });
        if (!r.ok) falha = `O eNotas recusou o cancelamento (${r.status}): ${motivoCurto(await r.text())}`;
      } catch (e) { falha = `Falha ao falar com o eNotas: ${motivoCurto(e, 200)}`; }
    }
    if (falha) {
      await registrar(id, 'autorizada', { p_motivo: falha });   // nada mudou na nota: volta a "autorizada" com o motivo à vista
      return resposta(502, { erro: falha });
    }
    await registrar(id, 'cancelada', { p_nfe_id: nota?.nfe_id ?? null });
    return resposta(200, { resultado: 'cancelada' });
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

  const corpo = montarVenda({ id_externo: prep.id_externo, descricao: String(prep.descricao ?? ''), valor_centavos: Number(prep.valor_centavos), comprador: prep.comprador }, cfg);
  let falha = '';
  let vendaId: string | null = null;
  try {
    const r = await fetch(`${cfg.apiBase}/vendas`, { method: 'POST', headers: cabecalho, body: JSON.stringify(corpo) });
    const texto = await r.text();
    if (!r.ok) falha = `O eNotas recusou o pedido (${r.status}): ${motivoCurto(texto)}`;
    else {
      try { const j = JSON.parse(texto) as { vendaId?: unknown }; if (typeof j.vendaId === 'string') vendaId = j.vendaId; } catch { /* sem corpo legível */ }
      if (!vendaId) falha = 'O eNotas aceitou a venda mas não devolveu o código dela (vendaId).';
    }
  } catch (e) { falha = `Falha ao falar com o eNotas: ${motivoCurto(e, 200)}`; }

  if (falha) {
    await registrar(id, 'erro', { p_motivo: falha });
    return resposta(502, { erro: falha });
  }
  await registrar(id, 'emitindo', { p_nfe_id: vendaId });

  // a prefeitura costuma responder em segundos: tenta pegar o resultado já (2 consultas); se não vier, o botão Atualizar continua daqui
  let situacao: string | null = 'emitindo';
  for (let i = 0; i < 2 && situacao === 'emitindo'; i++) {
    await espera(i === 0 ? 2000 : 3000);
    const c = await consultarEGravar(id, { status: 'emitindo', nfe_id: vendaId }, cfg);
    if (c.falha) break;
    situacao = c.status;
  }
  return resposta(200, { resultado: 'enviada', ambiente: cfg.ambiente, status: situacao });
});
