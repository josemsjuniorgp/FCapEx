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
  // os avisos flutuantes (toast) somem do ar por conta própria; nas fotos eles só atrapalham
  const semAviso = () => p.addStyleTag({ content: '.toast{display:none !important}' }).catch(() => {});
  const foto = async (el, nome) => { await semAviso(); await el.screenshot({ path: path.join(IMG, nome) }); };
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
    await semAviso(); await p.screenshot({ path: path.join(IMG, '02-07-tela-inicial.png') });
    await foto(p.getByRole('navigation', { name: 'Navegação' }), '02-08-menu-lateral.png');
  });
  await passo('Termos de Uso (página pública)', async () => {
    await p.goto(SITE + '/termos'); await p.getByRole('heading', { name: 'Termos de Uso', level: 1 }).waitFor();
    await semAviso(); await p.screenshot({ path: path.join(IMG, '02-09-termos.png'), clip: { x: 0, y: 0, width: 1280, height: 640 } });
  });

  // a partir daqui a página volta para dentro do sistema, já logada, como Administradora
  const main = () => p.locator('main.main');
  const irMenu = nome => p.getByRole('navigation', { name: 'Navegação' }).getByRole('link', { name: nome, exact: true }).click();
  await p.goto(SITE); await p.getByRole('navigation', { name: 'Navegação' }).waitFor();

  // ------------------------------------------------------------ Capítulo 3 — Equipe e permissões
  const convidado = `joao.${Date.now()}@exemplo.com.br`, EX2 = 'joao.souza@exemplo.com.br';
  const limpa2 = () => limpa(real).then(() => p.evaluate(([r, ex]) => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) if (n.nodeValue.includes(r)) n.nodeValue = n.nodeValue.split(r).join(ex);
    document.querySelectorAll('input').forEach(i => { if (i.value === r) i.value = ex; });
  }, [convidado, EX2]));
  await passo('equipe: tela e formulário de convite', async () => {
    await irMenu('Equipe'); await p.getByRole('heading', { name: /Equipe/ }).waitFor(); await p.waitForTimeout(400);
    await limpa2(); await foto(main().locator('div.stack').first(), '03-01-equipe.png');
  });
  await passo('equipe: lista de papéis', async () => {
    await p.getByPlaceholder('e-mail da pessoa').fill(convidado);
    await p.locator('.card.row select').selectOption({ label: 'Orçamentista' });
    await limpa2(); await foto(p.locator('.card.row').first(), '03-02-convidar.png');
  });
  await passo('equipe: convite pendente', async () => {
    await p.getByRole('button', { name: 'Convidar' }).click();
    await p.getByText('convite pendente').waitFor(); await p.waitForTimeout(500);
    await limpa2(); await foto(main().locator('div.stack').first(), '03-03-convite-pendente.png');
  });

  // ------------------------------------------------------------ Capítulo 4 — Clientes e projetos
  await passo('projetos: criar cliente', async () => {
    await irMenu('Projetos');
    await p.getByRole('button', { name: '+ Novo cliente' }).click();
    await p.getByPlaceholder('Nome do cliente').fill('Siderúrgica Exemplo');
    await limpa(real); await foto(p.locator('.cli-rodape'), '04-01-novo-cliente.png');
    await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('heading', { name: 'Siderúrgica Exemplo' }).waitFor();
  });
  await passo('projetos: formulário de novo projeto', async () => {
    await p.getByRole('button', { name: 'Novo projeto' }).click();
    await p.getByPlaceholder('Nome do projeto').fill('Planta de Britagem');
    await p.getByLabel('Fase do projeto').fill('FEL 2');
    await p.getByLabel('Classe AACE').selectOption('4');
    await foto(p.locator('.card.row').first(), '04-02-novo-projeto.png');
    await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Planta de Britagem' }).waitFor();
  });
  await passo('projeto: visão geral', async () => {
    await p.getByRole('button', { name: 'Abrir projeto' }).first().click();
    await p.getByRole('tab', { name: 'Visão geral' }).waitFor(); await p.waitForTimeout(900); await limpa(real); await semAviso(); await p.screenshot({ path: path.join(IMG, '04-03-visao-geral.png') });
    await foto(p.locator('nav.estudo-abas'), '04-04-abas.png');
  });
  await passo('projeto: nome e data de partida', async () => {
    await foto(p.locator('section.visao-nome'), '04-05-nome-partida.png');
  });
  await passo('projeto: aba Maturidade (fase e classe)', async () => {
    await p.getByRole('tab', { name: 'Maturidade', exact: true }).click();
    await p.getByRole('heading', { name: 'Fase e classe do projeto' }).waitFor(); await p.waitForTimeout(400);
    await foto(p.locator('section.estudo-bloco').filter({ has: p.getByRole('heading', { name: 'Fase e classe do projeto' }) }), '04-06-fase-classe.png');
  });
  await passo('projetos: cartão do projeto na lista', async () => {
    await irMenu('Projetos'); await p.getByRole('button', { name: 'Abrir projeto' }).first().waitFor(); await p.waitForTimeout(400);
    await foto(p.locator('article.proj-card').first(), '04-07-cartao-projeto.png');
  });

  // ------------------------------------------------------------ Capítulo 5 — Padrões da empresa e parâmetros do projeto
  await passo('padrões da empresa: parâmetros (moedas, tributos, fretes)', async () => {
    await p.getByRole('button', { name: 'Padrões da empresa' }).click();
    await p.getByRole('heading', { name: 'Padrões da empresa' }).waitFor(); await p.waitForTimeout(500);
    await semAviso(); await p.screenshot({ path: path.join(IMG, '05-01-padroes.png') });
    await foto(p.locator('section.card').filter({ has: p.getByRole('heading', { name: 'Moedas e câmbio' }) }), '05-02-moedas.png');
    await foto(p.locator('section.card').filter({ has: p.getByRole('heading', { name: 'Tributos', exact: true }) }), '05-03-tributos.png');
    await foto(p.locator('section.card').filter({ has: p.getByRole('heading', { name: 'Fretes nacionais' }) }), '05-04-fretes.png');
  });
  await passo('padrões da empresa: BDI', async () => {
    await p.getByRole('tab', { name: 'BDI' }).click();
    await p.getByRole('button', { name: 'Novo BDI' }).click();
    await p.getByLabel('Nome do BDI').fill('BDI Obras Civis');
    const v = { 'Administração central (%)': '3,00', 'Seguros (%)': '0,80', 'Garantias (%)': '0,50', 'Riscos (%)': '1,00', 'Despesas financeiras (%)': '1,20', 'Lucro (%)': '7,40' };
    for (const [k, x] of Object.entries(v)) await p.getByLabel(k, { exact: true }).fill(x);
    await p.waitForTimeout(300); await foto(p.locator('section.bdi-card').first(), '05-05-bdi.png');
    await p.getByRole('button', { name: 'Criar BDI' }).click(); await p.getByRole('button', { name: 'Novo BDI' }).waitFor(); await p.getByLabel('Nome do BDI').first().waitFor();
  });
  await passo('parâmetros do projeto e copiar de outro projeto', async () => {
    await irMenu('Projetos'); await p.getByRole('button', { name: 'Abrir projeto' }).first().click();
    await p.getByRole('tab', { name: 'Visão geral' }).waitFor();
    await p.getByRole('tab', { name: 'Parâmetros', exact: true }).click();
    await p.getByRole('heading', { name: 'Parâmetros de cálculo' }).waitFor();
    await p.getByRole('button', { name: 'Copiar de outro projeto…' }).waitFor(); await p.waitForTimeout(500);
    await semAviso(); await p.screenshot({ path: path.join(IMG, '05-06-parametros-projeto.png') });
    await p.getByRole('button', { name: 'Copiar de outro projeto…' }).click();
    await p.getByLabel('Origem da cópia').waitFor(); await p.waitForTimeout(300);
    await semAviso(); await p.screenshot({ path: path.join(IMG, '05-07-copiar.png') });
  });
  await b.close();
  console.log('Imagens em', IMG);
})();
