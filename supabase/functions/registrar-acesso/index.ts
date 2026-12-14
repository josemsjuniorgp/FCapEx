// Função de servidor: registro de acessos à aplicação (Marco Civil da Internet, art. 15).
// O app chama uma vez a cada acesso (login ou nova sessão do navegador), com o token da pessoa. A função confirma quem é,
// lê o IP de origem nos cabeçalhos da requisição (o navegador não consegue informar o próprio IP de forma confiável) e grava
// em registros_acesso: usuário, IP, navegador e hora (UTC). A limpeza (6 meses) é feita pelo banco: limpar_registros_acesso().
// Publique com "Verify JWT" LIGADO. Sem dependências externas e sem segredos além dos que o Supabase já injeta.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const resposta = (status: number, corpo: Record<string, unknown>) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

import { ipDeOrigem } from './ip.ts';

const URL_BASE = Deno.env.get('SUPABASE_URL')!;
const SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY') ?? SERVICO;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return resposta(405, { erro: 'Método não permitido' });
  const auth = req.headers.get('authorization') ?? '';
  if (!auth.toLowerCase().startsWith('bearer ')) return resposta(401, { erro: 'Sem login' });

  // quem é a pessoa: o próprio serviço de autenticação confirma o token
  const u = await fetch(`${URL_BASE}/auth/v1/user`, { headers: { apikey: ANON, Authorization: auth } });
  if (!u.ok) return resposta(401, { erro: 'Login inválido' });
  const id = ((await u.json()) as { id?: string }).id;
  if (!id) return resposta(401, { erro: 'Login inválido' });

  const r = await fetch(`${URL_BASE}/rest/v1/registros_acesso`, {
    method: 'POST',
    headers: { apikey: SERVICO, Authorization: `Bearer ${SERVICO}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ usuario_id: id, ip: ipDeOrigem(req.headers), agente: (req.headers.get('user-agent') ?? '').slice(0, 300) }),
  });
  if (!r.ok) return resposta(500, { erro: 'Não foi possível registrar o acesso' });
  return resposta(200, { ok: true });
});
