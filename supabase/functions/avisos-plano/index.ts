// Função de servidor: avisos de fim de plano (30, 7 e 1 dia antes do somente leitura e da exclusão).
// Roda uma vez por dia, chamada pelo agendamento do banco (veja CONTEXTO.md, "Fim do plano").
// 1) pergunta ao banco quais avisos faltam (avisos_plano_pendentes); 2) manda o e-mail aos administradores da empresa via Resend;
// 3) só depois de enviar, registra em avisos_plano (assim, se o e-mail falhar, tenta de novo no dia seguinte).
// Segredos da função (Edge Functions > Secrets):
//   AVISOS_SEGREDO    senha do agendamento: a chamada precisa mandá-la no cabeçalho x-cron-secret.
//   AVISOS_INATIVIDADE (opcional) "ligado" para mandar os avisos de conta Grátis sem acesso (23 dias). Ausente = não manda.
//   RESEND_API_KEY    chave do Resend (a mesma do formulário de contato).
//   AVISOS_REMETENTE  (opcional) remetente. Padrão: FCapEx <nao-responda@fcapex.com.br>
// Publique com "Verify JWT" DESLIGADO (a proteção é o x-cron-secret).

import { CONTATO, montarMensagem, type AvisoPlano } from './mensagem.ts';

const URL_BASE = Deno.env.get('SUPABASE_URL')!;
const SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const comoServico = { apikey: SERVICO, Authorization: `Bearer ${SERVICO}`, 'Content-Type': 'application/json' };
const resposta = (status: number, corpo: Record<string, unknown>) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });

/** Comparação de tamanho fixo (não vaza em qual letra a senha errou). */
function igual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

interface Pendente extends AvisoPlano { empresa_id: string; emails: string[]; referencia?: string }

async function enviar(para: string[], m: { assunto: string; texto: string; html: string }): Promise<string | null> {
  const chave = Deno.env.get('RESEND_API_KEY');
  if (!chave) return 'RESEND_API_KEY não configurada';
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('AVISOS_REMETENTE') ?? 'FCapEx <nao-responda@fcapex.com.br>',
        to: para, reply_to: CONTATO, subject: m.assunto, html: m.html, text: m.texto,
      }),
    });
    return r.ok ? null : `Resend respondeu ${r.status}: ${(await r.text()).slice(0, 300)}`;
  } catch (e) {
    return `falha ao chamar o Resend: ${String(e).slice(0, 300)}`;
  }
}

Deno.serve(async req => {
  if (req.method !== 'POST') return resposta(405, { erro: 'Método não permitido' });
  const segredo = Deno.env.get('AVISOS_SEGREDO');
  if (!segredo) return resposta(500, { erro: 'AVISOS_SEGREDO não configurado' });
  if (!igual(req.headers.get('x-cron-secret') ?? '', segredo)) return resposta(401, { erro: 'Não autorizado' });

  const lista = await fetch(`${URL_BASE}/rest/v1/rpc/avisos_plano_pendentes`, { method: 'POST', headers: comoServico, body: '{}' });
  if (!lista.ok) return resposta(500, { erro: 'Não foi possível consultar os avisos', detalhe: (await lista.text()).slice(0, 300) });
  const pendentes = (await lista.json()) as Pendente[];

  // Avisos de inatividade (plano Grátis sem acesso há 23 dias): só saem com AVISOS_INATIVIDADE = ligado (a chave nasce desligada).
  if (Deno.env.get('AVISOS_INATIVIDADE') === 'ligado') {
    const inat = await fetch(`${URL_BASE}/rest/v1/rpc/avisos_inatividade_pendentes`, { method: 'POST', headers: comoServico, body: '{}' });
    if (!inat.ok) return resposta(500, { erro: 'Não foi possível consultar os avisos de inatividade', detalhe: (await inat.text()).slice(0, 300) });
    pendentes.push(...((await inat.json()) as Pendente[]));
  }

  const enviados: string[] = [];
  const falhas: { empresa: string; motivo: string }[] = [];
  for (const p of pendentes) {
    if (!p.emails?.length) { falhas.push({ empresa: p.empresa_nome, motivo: 'a empresa não tem administrador com e-mail' }); continue; }
    const erro = await enviar(p.emails, montarMensagem(p));
    if (erro) { falhas.push({ empresa: p.empresa_nome, motivo: erro }); continue; }
    const reg = await fetch(`${URL_BASE}/rest/v1/avisos_plano`, {
      method: 'POST', headers: { ...comoServico, Prefer: 'resolution=ignore-duplicates' },
      body: JSON.stringify({ empresa_id: p.empresa_id, tipo: p.tipo, dias: p.dias, referencia: p.referencia ?? p.data_evento }),
    });
    if (!reg.ok) { falhas.push({ empresa: p.empresa_nome, motivo: `e-mail enviado, mas o registro falhou (${reg.status})` }); continue; }
    enviados.push(`${p.empresa_nome} · ${p.tipo} · ${p.dias} dia(s)`);
  }
  return resposta(200, { pendentes: pendentes.length, enviados, falhas });
});
