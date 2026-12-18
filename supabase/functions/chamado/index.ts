// Função de servidor: um usuário logado abre um chamado de suporte.
// 1) confere quem é (token da sessão) e se faz parte da empresa;
// 2) grava na tabela chamados (fonte da verdade: o chamado nunca se perde);
// 3) avisa por e-mail via Resend, com Reply-To na pessoa: quem atende responde pelo próprio e-mail.
//    O e-mail é "melhor esforço": se falhar ou não estiver configurado, o chamado continua salvo e aparece no painel.
// Empresa congelada ou com plano encerrado também abre chamado (é justamente quando mais precisa falar com a gente).
// Segredos (os mesmos da função "contato"): CONTATO_DESTINO, RESEND_API_KEY e, opcional, CONTATO_REMETENTE.
// Sem dependências externas.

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
const LIMITE_POR_PESSOA_HORA = 5;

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
async function avisar(c: { numero: number; email: string; empresa: string; plano: string; assunto: string; mensagem: string }): Promise<string | null> {
  const chave = Deno.env.get('RESEND_API_KEY');
  const destino = (Deno.env.get('CONTATO_DESTINO') ?? '').split(',').map(s => s.trim()).filter(Boolean);
  if (!chave) return 'RESEND_API_KEY não configurada';
  if (!destino.length) return 'CONTATO_DESTINO não configurado';
  const linhas: [string, string][] = [['Chamado', `#${c.numero}`], ['De', c.email], ['Empresa', c.empresa], ['Plano', c.plano], ['Assunto', c.assunto], ['Mensagem', c.mensagem]];
  const html = `<h2>Novo chamado no FCapEx</h2><table cellpadding="6" style="border-collapse:collapse">${
    linhas.map(([k, v]) => `<tr><td style="border:1px solid #ddd"><b>${esc(k)}</b></td><td style="border:1px solid #ddd">${esc(v).replace(/\n/g, '<br>')}</td></tr>`).join('')
  }</table><p>Para responder, use o botão Responder do seu e-mail: a resposta vai para ${esc(c.email)}. Depois, marque o chamado como resolvido no painel.</p>`;
  const texto = 'Novo chamado no FCapEx\n\n' + linhas.map(([k, v]) => `${k}: ${v}`).join('\n');
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('CONTATO_REMETENTE') ?? 'FCapEx <nao-responda@fcapex.com.br>',
        to: destino, reply_to: c.email,
        subject: `[FCapEx] Chamado #${c.numero}: ${c.assunto}`, html, text: texto,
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

  // quem está chamando (valida o token da sessão no serviço de autenticação)
  const eu = await fetch(`${URL_BASE}/auth/v1/user`, { headers: { apikey: ANON, Authorization: req.headers.get('Authorization') ?? '' } });
  if (!eu.ok) return resposta(401, { erro: 'É preciso estar logado.' });
  const usuario = await eu.json() as { id: string; email?: string };
  const email = limpa(usuario.email, 200).toLowerCase();
  if (!usuario.id || email.length < 5) return resposta(401, { erro: 'É preciso estar logado.' });

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return resposta(400, { erro: 'Pedido inválido.' }); }
  const empresa = String(b.empresa_id ?? '');
  const assunto = limpa(b.assunto, 120);
  const mensagem = String(b.mensagem ?? '').replace(/\r/g, '').trim().slice(0, 4000);
  if (!/^[0-9a-f-]{36}$/i.test(empresa)) return resposta(400, { erro: 'Empresa inválida.' });
  if (assunto.length < 3) return resposta(400, { erro: 'Informe o assunto (pelo menos 3 letras).' });
  if (mensagem.length < 3) return resposta(400, { erro: 'Escreva a mensagem.' });

  // só quem faz parte da empresa (ou quem opera a plataforma) abre chamado por ela; empresa excluída não
  const emp = await api(`/rest/v1/empresas?select=nome,plano,excluida_em&id=eq.${empresa}`);
  const dadosEmpresa = Array.isArray(emp.corpo) ? (emp.corpo as { nome: string; plano: string; excluida_em: string | null }[])[0] : undefined;
  if (!dadosEmpresa) return resposta(403, { erro: 'Você não faz parte desta empresa.' });
  const membro = await api(`/rest/v1/membros?select=papel&empresa_id=eq.${empresa}&usuario_id=eq.${usuario.id}`);
  const ehMembro = !dadosEmpresa.excluida_em && Array.isArray(membro.corpo) && membro.corpo.length > 0;
  const op = await api(`/rest/v1/administradores_plataforma?select=usuario_id&usuario_id=eq.${usuario.id}`);
  const ehOperador = Array.isArray(op.corpo) && op.corpo.length > 0;
  if (!ehMembro && !ehOperador) return resposta(403, { erro: 'Você não faz parte desta empresa.' });

  // limite por hora, contra abuso
  const desde = encodeURIComponent(new Date(Date.now() - 3600_000).toISOString());
  const recentes = await api(`/rest/v1/chamados?select=id&usuario_id=eq.${usuario.id}&criado_em=gte.${desde}&limit=${LIMITE_POR_PESSOA_HORA + 1}`);
  if (!recentes.ok) return resposta(500, { erro: 'Não foi possível registrar o chamado agora. Tente novamente em instantes.' });
  if ((recentes.corpo as unknown[]).length >= LIMITE_POR_PESSOA_HORA)
    return resposta(429, { erro: 'Você abriu muitos chamados em pouco tempo. Tente novamente mais tarde.' });

  const ins = await api('/rest/v1/chamados?select=id,numero', {
    method: 'POST', headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ empresa_id: empresa, usuario_id: usuario.id, email, assunto, mensagem }),
  });
  const criado = ins.ok && Array.isArray(ins.corpo) ? (ins.corpo as { id: string; numero: number }[])[0] : undefined;
  if (!criado) return resposta(500, { erro: 'Não foi possível registrar o chamado agora. Tente novamente em instantes.' });

  const erro = await avisar({ numero: criado.numero, email, empresa: dadosEmpresa.nome, plano: dadosEmpresa.plano, assunto, mensagem });
  await api(`/rest/v1/chamados?id=eq.${criado.id}`, { method: 'PATCH', body: JSON.stringify(erro ? { email_enviado: false, email_erro: erro } : { email_enviado: true, email_erro: null }) });
  return resposta(200, { ok: true, numero: criado.numero });
});
