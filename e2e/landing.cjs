// Página inicial (landing): visitante vê a apresentação na raiz; os botões levam ao cadastro e ao login; sem rolagem lateral no celular.
const { chromium } = require('playwright');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('  [erro de página]', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; } };

  await passo('a raiz mostra a página inicial para quem não entrou', async () => {
    await p.goto(SITE);
    await p.getByRole('heading', { level: 1, name: /Do orçamento de CapEx à decisão de investimento/ }).waitFor();
    await p.getByRole('link', { name: 'Criar conta' }).first().waitFor();
    await p.screenshot({ path: `${S}/shots/landing-1-topo.png` });
  });
  await passo('as abas Orçar, Operar e Decidir trocam o conteúdo', async () => {
    const painel = p.getByRole('tabpanel');
    await p.getByRole('tab', { name: 'Operar' }).click();
    await painel.getByText('Cronograma e Gantt').waitFor();
    await p.getByRole('tab', { name: 'Decidir' }).click();
    await painel.getByText('Carteira de Investimentos').waitFor();
    await p.getByRole('tab', { name: 'Orçar' }).click();
    await painel.getByText('Maturidade e classe AACE').waitFor();
  });
  await passo('seções: planos conforme os Termos, perguntas e rodapé legal', async () => {
    for (const n of ['Grátis', 'Individual', 'Empresa']) await p.locator('#planos').getByRole('heading', { name: n, exact: true }).waitFor();
    for (const t of ['R$ 1.490', '1 usuário = 4 pessoas', 'R$ 400', 'R$ 350 por usuário/mês']) await p.locator('#planos').getByText(t).first().waitFor();
    const d = p.locator('#perguntas details').first(); await d.locator('summary').click();
    if (!(await d.evaluate(e => e.open))) throw new Error('a pergunta não abriu');
    await p.getByRole('link', { name: 'Termos de Uso' }).waitFor();
    await p.locator('#planos').scrollIntoViewIfNeeded();
    await p.screenshot({ path: `${S}/shots/landing-2-planos.png` });
  });
  await passo('Criar conta leva ao cadastro já aberto; Entrar leva ao login; dá para voltar ao site', async () => {
    await p.goto(SITE);
    await p.locator('.lp-topo').getByRole('link', { name: 'Criar conta' }).click();
    await p.getByRole('heading', { name: 'Criar conta', level: 1 }).waitFor();
    await p.getByRole('link', { name: /Conhecer o FCapEx/ }).click();
    await p.getByRole('heading', { level: 1, name: /Do orçamento de CapEx/ }).waitFor();
    await p.locator('.lp-topo').getByRole('link', { name: 'Entrar' }).click();
    await p.getByRole('heading', { name: 'Entrar', level: 1 }).waitFor();
  });
  await passo('outros endereços sem login continuam pedindo entrada', async () => {
    await p.goto(SITE + '/biblioteca'); await p.getByRole('heading', { name: 'Entrar', level: 1 }).waitFor();
  });
  await passo('no celular não há rolagem lateral e o menu cabe', async () => {
    const m = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
    const q = await m.newPage(); q.setDefaultTimeout(15000);
    await q.goto(SITE);
    await q.getByRole('heading', { level: 1, name: /Do orçamento de CapEx/ }).waitFor();
    const sobra = await q.evaluate(() => { const el = document.querySelector('.lp'); return el.scrollWidth - el.clientWidth; });
    if (sobra > 1) throw new Error('rolagem lateral de ' + sobra + 'px');
    await q.screenshot({ path: `${S}/shots/landing-3-celular.png` });
    await q.locator('.lp').evaluate(el => el.scrollTo(0, el.scrollHeight));
    await q.getByRole('link', { name: 'Privacidade' }).waitFor();
    await m.close();
  });
  console.log('FIM');
  await b.close();
})();
