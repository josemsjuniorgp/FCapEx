// Gera as capturas de tela do manual (docs/manual/img). Não faz parte da suíte padrão: rode com  npm run test:e2e -- manual
// Para cada capítulo há um bloco; quando uma tela mudar, rode de novo e as imagens do manual se atualizam.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const SITE = 'http://127.0.0.1:5173';
const IMG = path.join(__dirname, '..', 'docs', 'manual', 'img');
fs.mkdirSync(IMG, { recursive: true });
const EMAIL_EXEMPLO = 'maria.silva@exemplo.com.br';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
  const p = await ctx.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); process.exit(1); } };
  // troca o e-mail real (com carimbo de tempo) pelo e-mail de exemplo nos textos da página, para as imagens ficarem limpas
  const limpa = real => p.evaluate(([r, ex]) => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) if (n.nodeValue.includes(r)) n.nodeValue = n.nodeValue.split(r).join(ex);
    document.querySelectorAll('[title]').forEach(e => { if (e.title.includes(r)) e.title = e.title.split(r).join(ex); });
  }, [real, EMAIL_EXEMPLO]);
  const foto = (el, nome) => el.screenshot({ path: path.join(IMG, nome) });
  const card = () => p.locator('form.card, section.card').first();

  // ------------------------------------------------------------ Capítulo 2 — Primeiros passos
  await passo('tela de entrada', async () => {
    await p.goto(SITE); await p.getByRole('heading', { name: 'Entrar' }).waitFor();
    await foto(card(), '02-01-entrar.png');
  });
  await passo('criar conta (formulário preenchido)', async () => {
    await p.getByRole('button', { name: 'Não tem conta? Criar conta' }).click();
    await p.getByLabel('E-mail').fill(EMAIL_EXEMPLO); await p.getByLabel('Senha').fill('minhasenha123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await foto(card(), '02-02-criar-conta.png');
  });
  await passo('mensagem de conta criada (confirmação por e-mail, como na produção)', async () => {
    await p.route('**/auth/v1/signup*', r => r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ id: '11111111-1111-1111-1111-111111111111', aud: 'authenticated', role: '', email: EMAIL_EXEMPLO, created_at: new Date().toISOString(), app_metadata: {}, user_metadata: {} }) }));
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByText(/Conta criada\. Confirme pelo link/).waitFor();
    await foto(card(), '02-03-conta-criada.png');
    await p.unroute('**/auth/v1/signup*');
  });
  await passo('e-mail de confirmação (modelo do e-mail)', async () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'templates', 'confirmacao.html'), 'utf8').replace('{{ .ConfirmationURL }}', '#');
    const q = await ctx.newPage(); await q.setViewportSize({ width: 640, height: 420 });
    await q.setContent(html); await foto(q.locator('table').nth(1), '02-04-email-confirmacao.png'); await q.close();
  });
  await passo('esqueci minha senha', async () => {
    await p.getByRole('button', { name: 'Voltar para entrar' }).click();
    await p.getByRole('button', { name: 'Esqueci minha senha' }).click();
    await p.getByLabel('E-mail').fill(EMAIL_EXEMPLO);
    await p.getByRole('button', { name: 'Enviar link' }).click();
    await p.getByText(/Se houver uma conta com este e-mail/).waitFor();
    await foto(card(), '02-05-esqueci-senha.png');
  });
  const real = `maria.${Date.now()}@exemplo.com.br`;
  await passo('conta de verdade (local, sem confirmação) e tela de cadastro da empresa', async () => {
    await p.goto(SITE);
    await p.getByRole('button', { name: 'Não tem conta? Criar conta' }).click();
    await p.getByLabel('E-mail').fill(real); await p.getByLabel('Senha').fill('minhasenha123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').waitFor();
    await p.getByPlaceholder('Nome da empresa').fill('Construtora Exemplo');
    await limpa(real);
    await foto(card(), '02-06-criar-empresa.png');
  });
  await passo('tela inicial e menu lateral', async () => {
    await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('navigation', { name: 'Navegação' }).waitFor(); await p.waitForTimeout(600);
    await limpa(real);
    await p.screenshot({ path: path.join(IMG, '02-07-tela-inicial.png') });
    await foto(p.getByRole('navigation', { name: 'Navegação' }), '02-08-menu-lateral.png');
  });
  await passo('Termos de Uso (página pública)', async () => {
    await p.goto(SITE + '/termos'); await p.getByRole('heading', { name: 'Termos de Uso', level: 1 }).waitFor();
    await p.screenshot({ path: path.join(IMG, '02-09-termos.png'), clip: { x: 0, y: 0, width: 1280, height: 640 } });
  });
  await b.close();
  console.log('Imagens em', IMG);
})();
