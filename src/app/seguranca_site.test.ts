import { describe, expect, it } from 'vitest';

// Vigia a configuração de segurança do site (cabeçalhos da Vercel e arquivos públicos): se alguém tirar um cabeçalho,
// afrouxar a CSP ou deixar o security.txt vencer, o teste falha.
// Os arquivos entram como texto bruto pelo Vite (sem tipos do Node, como em src/ajuda/documentos.ts).
const brutos = import.meta.glob(['../../vercel.json', '../../public/robots.txt', '../../public/sitemap.xml', '../../public/.well-known/security.txt', '../landing/Landing.tsx'],
  { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const ler = (c: string) => {
  const t = brutos[Object.keys(brutos).find(k => k.endsWith('/' + c))!];
  if (typeof t !== 'string') throw new Error('arquivo não encontrado: ' + c);
  return t;
};
const vercel = JSON.parse(ler('vercel.json')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
const cabecalhos = Object.fromEntries(vercel.headers.find(h => h.source === '/(.*)')!.headers.map(h => [h.key.toLowerCase(), h.value]));
const diretivas = Object.fromEntries(cabecalhos['content-security-policy'].split(';').map(d => d.trim()).filter(Boolean)
  .map(d => { const [nome, ...v] = d.split(/\s+/); return [nome, v]; })) as Record<string, string[]>;

describe('cabeçalhos de segurança (vercel.json)', () => {
  it('vale para o site inteiro e traz os cabeçalhos esperados', () => {
    for (const k of ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy']) {
      expect(cabecalhos[k], k).toBeTruthy();
    }
    expect(cabecalhos['x-content-type-options']).toBe('nosniff');
    expect(cabecalhos['x-frame-options']).toBe('DENY');
  });
  it('CSP: nada de script embutido nem eval, sem plugins, sem iframe de terceiros', () => {
    expect(diretivas['default-src']).toEqual(["'self'"]);
    expect(diretivas['script-src']).toEqual(["'self'"]);       // sem 'unsafe-inline' nem 'unsafe-eval'
    expect(diretivas['object-src']).toEqual(["'none'"]);
    expect(diretivas['frame-ancestors']).toEqual(["'none'"]);
    expect(diretivas['base-uri']).toEqual(["'self'"]);
    expect(diretivas['form-action']).toEqual(["'self'"]);
    expect(cabecalhos['content-security-policy']).not.toMatch(/unsafe-eval|(^|\s)\*(\s|;|$)|(^|\s)http:/);
    expect(diretivas['upgrade-insecure-requests']).toBeDefined();
  });
  it('CSP: o navegador só fala com o próprio site, o Supabase do projeto e o Sentry', () => {
    const alvos = diretivas['connect-src'];
    expect(alvos).toContain("'self'");
    expect(alvos).toContain('https://fpqhmdszcejrspezvvtb.supabase.co');
    expect(alvos).toContain('wss://fpqhmdszcejrspezvvtb.supabase.co');
    expect(alvos.filter(a => a !== "'self'" && !/supabase\.co$|sentry\.io$/.test(a))).toEqual([]);
  });
  it('mantém a regra de reescrita do aplicativo de página única', () => {
    expect((vercel as unknown as { rewrites: { source: string }[] }).rewrites[0].source).toBe('/((?!assets/).*)');
  });
});

describe('arquivos públicos', () => {
  it('robots.txt libera o site público, esconde a área logada e aponta o sitemap', () => {
    const r = ler('public/robots.txt');
    expect(r).toMatch(/^User-agent: \*$/m);
    expect(r).toMatch(/^Disallow: \/entrar$/m);
    expect(r).toMatch(/^Disallow: \/px\/$/m);
    expect(r).toMatch(/^Sitemap: https:\/\/www\.fcapex\.com\.br\/sitemap\.xml$/m);
  });
  it('sitemap.xml lista só as páginas públicas, no endereço com www', () => {
    const urls = [...ler('public/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    expect(urls).toEqual(['https://www.fcapex.com.br/', 'https://www.fcapex.com.br/termos', 'https://www.fcapex.com.br/privacidade']);
  });
  it('security.txt tem contato, endereço canônico e não está para vencer (renovar a data Expires a cada ano)', () => {
    const s = ler('public/.well-known/security.txt');
    expect(s).toMatch(/^Contact: mailto:contato@fcapex\.com\.br$/m);
    expect(s).toMatch(/^Contact: https:\/\/www\.fcapex\.com\.br\/#contato$/m);
    expect(s).toMatch(/^Canonical: https:\/\/www\.fcapex\.com\.br\/\.well-known\/security\.txt$/m);
    const exp = new Date(/^Expires: (.+)$/m.exec(s)![1]);
    const dias = (exp.getTime() - Date.now()) / 86_400_000;
    expect(dias, 'security.txt vence em menos de 30 dias: atualize o campo Expires (máximo de 1 ano à frente)').toBeGreaterThan(30);
    expect(dias, 'a RFC 9116 pede no máximo 1 ano').toBeLessThan(366);
  });
  it('o formulário do contato (usado como canal de segurança) existe na página de apresentação', () => {
    expect(ler('landing/Landing.tsx')).toContain('id="contato"');
  });
});
