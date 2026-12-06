// Função de servidor: pedido de contato / demonstração vindo da página inicial (visitante sem login).
// 1) valida e grava na tabela contatos_comerciais (fonte da verdade: o pedido nunca se perde);
// 2) avisa por e-mail via Resend. O e-mail é "melhor esforço": se falhar ou não estiver configurado, o pedido continua salvo.
// Configuração (segredos da função, no painel do Supabase > Edge Functions > Secrets):
//   CONTATO_DESTINO   e-mail(s) que recebem o aviso, separados por vírgula. Para trocar o destino, basta mudar este valor.
//   RESEND_API_KEY    chave da API do Resend.
//   CONTATO_REMETENTE (opcional) remetente. Padrão: FCapEx <nao-responda@fcapex.com.br>
// Sem dependências externas.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const resposta = (status: number, corpo: Record<string, unknown>) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const URL_BASE = Deno.env.get('SUPABASE_URL')!;
const SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const comoServico = { apikey: SERVICO, Authorization: `Bearer ${SERVICO}`, 'Content-Type': 'application/json' };

const INTERESSES: Record<string, string> = {
  demonstracao: 'Demonstração do sistema', individual: 'Plano Individual', empresa: 'Plano Empresa', outro: 'Outro assunto',
};
const LIMITE_POR_EMAIL_HORA = 3;
const LIMITE_GERAL_HORA = 40;

const limpa = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const esc = (t: string) => t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

async function api(caminho: string, init: RequestInit = {}) {
  const r = await fetch(URL_BASE + caminho, { ...init, headers: { ...comoServico, ...(init.headers ?? {}) } });
  const texto = await r.text();
  let corpo: unknown = null;
  try { corpo = texto ? JSON.parse(texto) : null; } catch { corpo = texto; }
  return { ok: r.ok, status: r.status, corpo };
}

/** Tenta avisar por e-mail. Devolve null se saiu, ou o motivo se não saiu. */
async function avisar(c: { nome: string; email: string; empresa: string; telefone: string; interesse: string; usuarios: number | null; mensagem: string }): Promise<string | null> {
  const chave = Deno.env.get('RESEND_API_KEY');
  const destino = (Deno.env.get('CONTATO_DESTINO') ?? '').split(',').map(s => s.trim()).filter(Boolean);
  if (!chave) return 'RESEND_API_KEY não configurada';
  if (!destino.length) return 'CONTATO_DESTINO não configurado';
  const linhas: [string, string][] = [
    ['Nome', c.nome], ['E-mail', c.email], ['Empresa', c.empresa || '—'], ['Telefone', c.telefone || '—'],
    ['Interesse', INTERESSES[c.interesse]], ['Usuários', c.usuarios ? String(c.usuarios) : '—'], ['Mensagem', c.mensagem || '—'],
  ];
  const html = `<h2>Novo pedido de contato no FCapEx</h2><table cellpadding="6" style="border-collapse:collapse">${
    linhas.map(([k, v]) => `<tr><td style="border:1px solid #ddd"><b>${esc(k)}</b></td><td style="border:1px solid #ddd">${esc(v).replace(/\n/g, '<br>')}</td></tr>`).join('')
  }</table><p>Para responder, use o botão Responder do seu e-mail: a resposta vai para ${esc(c.email)}.</p>`;
  const texto = 'Novo pedido de contato no FCapEx\n\n' + linhas.map(([k, v]) => `${k}: ${v}`).join('\n');
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('CONTATO_REMETENTE') ?? 'FCapEx <nao-responda@fcapex.com.br>',
        to: destino, reply_to: c.email,
        subject: `[FCapEx] ${INTERESSES[c.interesse]}: ${c.nome}`, html, text: texto,
      }),
    });
    if (!r.ok) return `Resend respondeu ${r.status}: ${(await r.text()).slice(0, 300)}`;
    return null;
  } catch (e) {
    return `falha ao chamar o Resend: ${String(e).slice(0, 300)}`;
  }
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return resposta(405, { erro: 'Método não permitido' });

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return resposta(400, { erro: 'Pedido inválido.' }); }

  // campo-isca: pessoas não veem nem preenchem; robôs sim. Responde como se tivesse dado certo, sem gravar.
  if (limpa(b.site, 200)) return resposta(200, { ok: true });

  const nome = limpa(b.nome, 120), email = limpa(b.email, 200).toLowerCase();
  const empresa = limpa(b.empresa, 160), telefone = limpa(b.telefone, 40);
  const interesse = limpa(b.interesse, 30), mensagem = String(b.mensagem ?? '').replace(/\r/g, '').trim().slice(0, 2000);
  const usuariosBruto = b.usuarios === '' || b.usuarios == null ? null : Number(b.usuarios);
  if (nome.length < 2) return resposta(400, { erro: 'Informe o seu nome.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length < 5) return resposta(400, { erro: 'E-mail inválido.' });
  if (!(interesse in INTERESSES)) return resposta(400, { erro: 'Escolha o assunto.' });
  if (usuariosBruto !== null && (!Number.isInteger(usuariosBruto) || usuariosBruto < 1 || usuariosBruto > 100000))
    return resposta(400, { erro: 'Número de usuários inválido.' });
  if (b.privacidade !== true) return resposta(400, { erro: 'É preciso concordar com a Política de Privacidade para enviar.' });

  // limite de pedidos por hora (por e-mail e geral), contra abuso
  const desde = encodeURIComponent(new Date(Date.now() - 3600_000).toISOString());
  const recentes = await api(`/rest/v1/contatos_comerciais?select=email&criado_em=gte.${desde}&limit=${LIMITE_GERAL_HORA + 1}`);
  if (!recentes.ok) return resposta(500, { erro: 'Não foi possível registrar o pedido agora. Tente novamente em instantes.' });
  const lista = recentes.corpo as { email: string }[];
  if (lista.length >= LIMITE_GERAL_HORA || lista.filter(r => r.email === email).length >= LIMITE_POR_EMAIL_HORA)
    return resposta(429, { erro: 'Recebemos muitos pedidos em pouco tempo. Tente novamente mais tarde.' });

  const dados = { nome, email, empresa: empresa || null, telefone: telefone || null, interesse, usuarios: usuariosBruto, mensagem: mensagem || null };
  const ins = await api('/rest/v1/contatos_comerciais?select=id', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(dados) });
  if (!ins.ok) return resposta(500, { erro: 'Não foi possível registrar o pedido agora. Tente novamente em instantes.' });
  const id = (ins.corpo as { id: string }[])[0]?.id;

  const erro = await avisar({ nome, email, empresa, telefone, interesse, usuarios: usuariosBruto, mensagem });
  if (id) await api(`/rest/v1/contatos_comerciais?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify(erro ? { email_enviado: false, email_erro: erro } : { email_enviado: true, email_erro: null }) });
  return resposta(200, { ok: true });
});
