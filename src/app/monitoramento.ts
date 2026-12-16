/**
 * Monitoramento de erros (Sentry). Só liga quando existe VITE_SENTRY_DSN; sem a chave, nada é carregado nem enviado.
 * Privacidade: não enviamos e-mail, IP do usuário, cabeçalhos, conteúdo de formulários nem trilha de cliques — só o erro, a página (sem
 * parâmetros) e o navegador. O texto do erro pode citar um valor do banco (ex.: código de um Mapa); por isso mensagens são cortadas.
 */
interface Evento {
  user?: unknown; extra?: unknown; contexts?: unknown; breadcrumbs?: unknown; server_name?: unknown; tags?: Record<string, unknown>;
  request?: { url?: string; headers?: unknown; cookies?: unknown; data?: unknown; query_string?: unknown };
  exception?: { values?: { value?: string }[] };
  message?: string;
}

const LIMITE_MENSAGEM = 300;
const semParametros = (url?: string) => (url ? url.split(/[?#]/)[0] : url);

/** Tira de um evento tudo o que identifica a pessoa ou traz conteúdo; mantém o tipo do erro, a pilha e a página. */
export function limparEvento<T extends Evento>(ev: T): T {
  delete ev.user; delete ev.extra; delete ev.server_name; delete ev.contexts;
  ev.breadcrumbs = [];
  if (ev.request) {
    ev.request = { url: semParametros(ev.request.url) };
  }
  for (const v of ev.exception?.values ?? []) if (typeof v.value === 'string' && v.value.length > LIMITE_MENSAGEM) v.value = v.value.slice(0, LIMITE_MENSAGEM) + '…';
  if (typeof ev.message === 'string' && ev.message.length > LIMITE_MENSAGEM) ev.message = ev.message.slice(0, LIMITE_MENSAGEM) + '…';
  return ev;
}

type Sentry = typeof import('@sentry/browser');
let sentry: Sentry | null = null;
export const monitoramentoAtivo = () => sentry !== null;

/**
 * Só as chaves que o monitoramento usa. NUNCA passe o objeto de variáveis do Vite inteiro: o Vite embute no site tudo o que começa com VITE_,
 * inclusive as variáveis de sistema da Vercel (VITE_VERCEL_*), que trazem a mensagem do último commit, o repositório e a branch.
 */
const envDoBuild = (): Record<string, string | undefined> => ({
  VITE_SENTRY_DSN: import.meta.env.VITE_SENTRY_DSN, VITE_AMBIENTE: import.meta.env.VITE_AMBIENTE,
  VITE_VERSAO: import.meta.env.VITE_VERSAO, MODE: import.meta.env.MODE,
});

/** Liga o monitoramento se houver DSN. `ambiente`: producao, homologacao ou desenvolvimento. Devolve se ligou. */
export async function iniciarMonitoramento(env: Record<string, string | undefined> = envDoBuild()): Promise<boolean> {
  const dsn = env.VITE_SENTRY_DSN?.trim();
  if (!dsn) return false;
  try {
    const S = await import('@sentry/browser');
    S.init({
      dsn,
      environment: env.VITE_AMBIENTE || env.MODE || 'producao',
      release: env.VITE_VERSAO || undefined,
      // por padrão o SDK coleta usuário, cookies, cabeçalhos e corpos de requisição: desligamos tudo
      dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
      tracesSampleRate: 0,
      maxBreadcrumbs: 0,
      beforeBreadcrumb: () => null,
      beforeSend: ev => limparEvento(ev as Evento) as typeof ev,
    });
    sentry = S;
    return true;
  } catch { return false; }
}

/** Registra um erro tratado (ex.: capturado pela tela de falha). Sem monitoramento, não faz nada. */
export function registrarErro(e: unknown, onde?: string) {
  if (!sentry) return;
  sentry.withScope(escopo => { if (onde) escopo.setTag('onde', onde); sentry!.captureException(e); });
}
