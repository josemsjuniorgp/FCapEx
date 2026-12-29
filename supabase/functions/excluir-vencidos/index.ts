// Função de servidor: resumo diário das empresas vencidas (plano terminado) que aguardam a decisão do responsável.
// ESTA FUNÇÃO NÃO APAGA NADA. O nome "excluir-vencidos" foi mantido só para não mexer no agendamento que já existe (pg_cron); até a
// versão anterior ela excluía sozinha as empresas vencidas e avisadas. Agora a exclusão é sempre decisão manual do operador, na aba
// "Vencidas" do painel: renovar o contrato (a empresa volta para Ativas), mover para Excluídas (reversível) ou apagar de vez.
// Roda uma vez por dia, chamada pelo agendamento do banco (veja docs/operacao/fim-do-plano.md). Se houver empresas aguardando decisão,
// manda UM e-mail de resumo para CONTATO_DESTINO; se não houver nenhuma, não manda nada.
// Segredos (Edge Functions > Secrets):
//   AVISOS_SEGREDO       senha do agendamento (a mesma do avisos-plano): a chamada manda no cabeçalho x-cron-secret.
//   RESEND_API_KEY, CONTATO_DESTINO, AVISOS_REMETENTE  para o resumo por e-mail (os mesmos das outras funções).
// Os segredos EXCLUSAO_AUTOMATICA e EXCLUSAO_MAXIMO deixaram de ter efeito (podem ser apagados dos Secrets).
// Publique com "Verify JWT" DESLIGADO (a proteção é o x-cron-secret).

import { montarResumoVencidas, type EmpresaVencida } from './relatorio.ts';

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

/** Devolve true se o e-mail foi aceito pelo serviço de envio. */
async function enviarResumo(r: { assunto: string; texto: string }): Promise<boolean> {
  const chave = Deno.env.get('RESEND_API_KEY');
  const para = (Deno.env.get('CONTATO_DESTINO') ?? '').split(',').map(s => s.trim()).filter(Boolean);
  if (!chave || !para.length) return false;
  try {
    const e = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: Deno.env.get('AVISOS_REMETENTE') ?? 'FCapEx <nao-responda@fcapex.com.br>', to: para, subject: r.assunto, text: r.texto }),
    });
    return e.ok;
  } catch { return false; }   // o resumo é cortesia: as empresas continuam na aba Vencidas do painel
}

Deno.serve(async req => {
  if (req.method !== 'POST') return resposta(405, { erro: 'Método não permitido' });
  const segredo = Deno.env.get('AVISOS_SEGREDO');
  if (!segredo) return resposta(500, { erro: 'AVISOS_SEGREDO não configurado' });
  if (!igual(req.headers.get('x-cron-secret') ?? '', segredo)) return resposta(401, { erro: 'Não autorizado' });

  const lista = await fetch(`${URL_BASE}/rest/v1/rpc/empresas_vencidas_aguardando`, { method: 'POST', headers: comoServico, body: '{}' });
  if (!lista.ok) return resposta(500, { erro: 'Não foi possível consultar as empresas vencidas', detalhe: (await lista.text()).slice(0, 300) });
  const vencidas = (await lista.json()) as EmpresaVencida[];

  const resumo = montarResumoVencidas(vencidas);
  const enviado = resumo ? await enviarResumo(resumo) : false;
  return resposta(200, { modo: 'resumo', apagou: 0, aguardando_decisao: vencidas.length, resumo_enviado: enviado });
});
