// Função de servidor: exclusão automática dos dados de empresas já avisadas: plano Individual vencido (3 meses depois do fim do plano) e plano Grátis sem acesso por 30 dias.
// Roda uma vez por dia, chamada pelo agendamento do banco (veja docs/operacao/fim-do-plano.md). A exclusão é IRREVERSÍVEL, então:
//  - nasce em MODO SIMULAÇÃO: só lista quem seria excluído. Só apaga de verdade com o segredo EXCLUSAO_AUTOMATICA = ligada;
//  - apaga no máximo EXCLUSAO_MAXIMO empresas por execução (padrão 3);
//  - só entra quem o banco aponta como vencido E avisado (empresas_vencidas_para_exclusao), e o banco confere de novo ao excluir.
// Para cada empresa: 1) apaga os arquivos da biblioteca (o Storage não apaga por SQL); 2) exclui a empresa no banco (em cascata, com registro
// em exclusoes_plano); 3) apaga as contas de acesso das pessoas que ficaram sem nenhuma empresa; 4) manda um resumo para CONTATO_DESTINO.
// Segredos (Edge Functions > Secrets):
//   EXCLUSAO_AUTOMATICA  "ligada" para apagar de verdade (qualquer outro valor ou ausente = simulação).
//   EXCLUSAO_MAXIMO      (opcional) empresas por execução, 1 a 20. Padrão 3.
//   AVISOS_SEGREDO       senha do agendamento (a mesma do avisos-plano): a chamada manda no cabeçalho x-cron-secret.
//   RESEND_API_KEY, CONTATO_DESTINO, AVISOS_REMETENTE  para o resumo por e-mail (os mesmos das outras funções).
// Publique com "Verify JWT" DESLIGADO (a proteção é o x-cron-secret).

import { maximoPorExecucao, montarRelatorio, type Excluida, type Falha } from './relatorio.ts';

const URL_BASE = Deno.env.get('SUPABASE_URL')!;
const SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const comoServico = { apikey: SERVICO, Authorization: `Bearer ${SERVICO}`, 'Content-Type': 'application/json' };
const BUCKET = 'biblioteca';
const resposta = (status: number, corpo: Record<string, unknown>) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });

/** Comparação de tamanho fixo (não vaza em qual letra a senha errou). */
function igual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

interface Vencida { empresa_id: string; empresa_nome: string; plano: string; plano_fim: string | null; data_exclusao: string; avisos_enviados: number; motivo: string }

async function listarArquivos(empresa: string): Promise<string[]> {
  const r = await fetch(`${URL_BASE}/storage/v1/object/list/${BUCKET}`, {
    method: 'POST', headers: comoServico, body: JSON.stringify({ prefix: empresa, limit: 1000, offset: 0 }),
  });
  if (!r.ok) throw new Error(`não foi possível listar os arquivos (${r.status})`);
  return ((await r.json()) as { name: string; id: string | null }[]).filter(o => o.id).map(o => `${empresa}/${o.name}`);
}

/** Apaga todos os arquivos da empresa na biblioteca e confere que não sobrou nenhum. Devolve quantos apagou. */
async function apagarArquivos(empresa: string): Promise<number> {
  let total = 0;
  for (let volta = 0; volta < 50; volta++) {
    const lote = await listarArquivos(empresa);
    if (!lote.length) return total;
    const r = await fetch(`${URL_BASE}/storage/v1/object/${BUCKET}`, { method: 'DELETE', headers: comoServico, body: JSON.stringify({ prefixes: lote }) });
    if (!r.ok) throw new Error(`não foi possível apagar arquivos (${r.status})`);
    total += lote.length;
  }
  throw new Error('a biblioteca da empresa tem arquivos demais para uma execução');
}

async function apagarConta(id: string): Promise<boolean> {
  const r = await fetch(`${URL_BASE}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: comoServico });
  return r.ok || r.status === 404;
}

async function enviarResumo(r: { assunto: string; texto: string }): Promise<void> {
  const chave = Deno.env.get('RESEND_API_KEY');
  const para = (Deno.env.get('CONTATO_DESTINO') ?? '').split(',').map(s => s.trim()).filter(Boolean);
  if (!chave || !para.length) return;
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: Deno.env.get('AVISOS_REMETENTE') ?? 'FCapEx <nao-responda@fcapex.com.br>', to: para, subject: r.assunto, text: r.texto }),
    });
  } catch { /* o resumo é cortesia: a exclusão já está registrada em exclusoes_plano */ }
}

Deno.serve(async req => {
  if (req.method !== 'POST') return resposta(405, { erro: 'Método não permitido' });
  const segredo = Deno.env.get('AVISOS_SEGREDO');
  if (!segredo) return resposta(500, { erro: 'AVISOS_SEGREDO não configurado' });
  if (!igual(req.headers.get('x-cron-secret') ?? '', segredo)) return resposta(401, { erro: 'Não autorizado' });

  const lista = await fetch(`${URL_BASE}/rest/v1/rpc/empresas_vencidas_para_exclusao`, { method: 'POST', headers: comoServico, body: '{}' });
  if (!lista.ok) return resposta(500, { erro: 'Não foi possível consultar as empresas vencidas', detalhe: (await lista.text()).slice(0, 300) });
  const vencidas = (await lista.json()) as Vencida[];

  if (Deno.env.get('EXCLUSAO_AUTOMATICA') !== 'ligada') {
    return resposta(200, { modo: 'simulacao', aviso: 'Nada foi apagado. Para apagar de verdade, configure EXCLUSAO_AUTOMATICA = ligada.',
      candidatas: vencidas.map(v => ({ empresa: v.empresa_nome, plano: v.plano, motivo: v.motivo, exclusao_avisada_para: v.data_exclusao, avisos: v.avisos_enviados })) });
  }

  const maximo = maximoPorExecucao(Deno.env.get('EXCLUSAO_MAXIMO'));
  const excluidas: Excluida[] = [];
  const falhas: Falha[] = [];
  for (const v of vencidas.slice(0, maximo)) {
    try {
      const arquivos = await apagarArquivos(v.empresa_id);                 // antes do banco: depois que a empresa some, ninguém mais acharia esses arquivos
      const r = await fetch(`${URL_BASE}/rest/v1/rpc/excluir_empresa_vencida`, { method: 'POST', headers: comoServico, body: JSON.stringify({ emp: v.empresa_id, arquivos_apagados: arquivos }) });
      if (!r.ok) { falhas.push({ empresa: v.empresa_nome, motivo: `o banco recusou a exclusão (${r.status}): ${(await r.text()).slice(0, 200)}` }); continue; }
      const { usuarios_orfaos } = (await r.json()) as { usuarios_orfaos: string[] };
      let contas = 0;
      for (const id of usuarios_orfaos ?? []) {
        if (await apagarConta(id)) contas++;
        else falhas.push({ empresa: v.empresa_nome, motivo: `empresa excluída, mas uma conta de acesso (${id}) não foi apagada: apague no painel (Authentication)` });
      }
      excluidas.push({ empresa: v.empresa_nome, arquivos, contas });
    } catch (e) {
      falhas.push({ empresa: v.empresa_nome, motivo: String(e).slice(0, 300) });
    }
  }
  const relatorio = montarRelatorio(excluidas, falhas);
  if (relatorio) await enviarResumo(relatorio);
  return resposta(200, { modo: 'real', vencidas: vencidas.length, limite: maximo, excluidas, falhas });
});
