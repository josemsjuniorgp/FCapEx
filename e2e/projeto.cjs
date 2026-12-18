// Espaço do projeto: abas, parâmetros independentes por projeto, "Copiar de outro projeto" sem vínculo, padrões da empresa.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 700)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  const abrir = async nome => { await U.nav(p).getByRole('link', { name: 'Projetos', exact: true }).click(); await p.locator('.proj-card', { hasText: nome }).getByRole('button', { name: 'Abrir projeto' }).click(); await p.getByRole('tab', { name: 'CapEx' }).waitFor(); };
  await passo('conta, empresa, cliente e padrão da empresa (um BDI)', async () => {
    await p.goto(SITE + '/entrar');
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');   // a conta só é criada depois de escolher o plano
    await p.getByLabel('E-mail').fill(`prj${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Projetos'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente P'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await U.nav(p).getByRole('link', { name: 'Padrões da empresa' }).click();
    await p.getByRole('tab', { name: 'BDI' }).click();
    await p.getByRole('button', { name: 'Novo BDI' }).click();
    const c = p.locator('section.bdi-card.novo');
    await c.getByLabel('Nome do BDI').fill('BDI Padrão'); await c.getByLabel('Lucro (%)').fill('10');
    await c.getByRole('button', { name: 'Criar BDI' }).click(); await p.getByText('BDI Padrão criado.').waitFor();
  });
  await passo('projeto novo nasce com a cópia dos padrões (BDI e tributos)', async () => {
    await U.nav(p).getByRole('link', { name: 'Projetos', exact: true }).click();
    for (const n of ['Projeto Alfa', 'Projeto Beta']) {
      await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill(n);
      await p.getByRole('button', { name: 'Criar projeto' }).click(); await p.getByRole('heading', { name: n }).waitFor();
    }
    await abrir('Projeto Alfa');
    const abas = (await p.locator('.estudo-abas button').allInnerTexts()).join('|');
    if (abas !== 'Visão geral|CapEx|OpEx|Cronograma|BDI|CPU|Escalation|Parâmetros|Maturidade|Modelo de Negócio') throw new Error('abas: ' + abas);
    await p.getByRole('tab', { name: 'BDI' }).click();
    await p.locator('section.bdi-card input[aria-label="Nome do BDI"][value="BDI Padrão"]').waitFor();
    await p.getByRole('tab', { name: 'Parâmetros' }).click();
    await p.getByRole('cell', { name: 'COFINS', exact: true }).first().waitFor();
  });
  await passo('Visão geral: o card "Configuração própria" tem os atalhos BDI, Parâmetros e Maturidade como botões, sem "Copiar de outro projeto"', async () => {
    await abrir('Projeto Alfa'); await p.getByRole('tab', { name: 'Visão geral' }).click();
    const card = p.locator('section.card', { has: p.getByRole('heading', { name: 'Configuração própria do projeto' }) });
    await card.waitFor(); await card.screenshot({ path: `${S}/shots/projeto-visao-config.png` });
    if (await card.getByRole('button', { name: 'Copiar de outro projeto…' }).count()) throw new Error('o card não deveria ter o botão "Copiar de outro projeto…"');
    for (const [nome, aba] of [['BDI', 'BDI'], ['Parâmetros', 'Parâmetros'], ['Maturidade', 'Maturidade']]) {
      const botao = card.getByRole('button', { name: nome, exact: true });
      if (!(await botao.getAttribute('class')).split(' ').includes('btn')) throw new Error(`"${nome}" deveria ser um botão padrão (.btn)`);
      await botao.click();
      await p.getByRole('tab', { name: aba, exact: true, selected: true }).waitFor();
      await p.getByRole('tab', { name: 'Visão geral' }).click(); await card.waitFor();
    }
    // a cópia continua disponível dentro da aba Parâmetros
    await p.getByRole('tab', { name: 'Parâmetros' }).click();
    await p.getByRole('button', { name: 'Copiar de outro projeto…' }).waitFor();
  });
  await passo('mudar o ISS no Alfa não altera o Beta nem o padrão (parâmetros independentes)', async () => {
    const campo = p.getByRole('row', { name: /^ISS/ }).locator('input.in.num').first();
    await campo.fill('9'); await campo.blur(); await p.waitForTimeout(500);
    await abrir('Projeto Beta'); await p.getByRole('tab', { name: 'Parâmetros' }).click();
    const iss = await p.getByRole('row', { name: /^ISS/ }).locator('input.in.num').first().inputValue();
    if (iss !== '5,00') throw new Error('ISS do Beta: ' + iss);
    await abrir('Projeto Alfa'); await p.getByRole('tab', { name: 'Parâmetros' }).click();
    const ia = await p.getByRole('row', { name: /^ISS/ }).locator('input.in.num').first().inputValue();
    if (ia !== '9,00') throw new Error('ISS do Alfa não gravou: ' + ia);
    await abrir('Projeto Beta'); await p.getByRole('tab', { name: 'Parâmetros' }).click();
  });
  await passo('Copiar de outro projeto (Alfa → Beta): traz o ISS 9% e o Beta continua independente', async () => {
    await p.getByRole('heading', { name: 'Parâmetros de cálculo' }).waitFor();
    await p.locator('.estudo-corpo > .stack > .row').getByRole('button', { name: 'Copiar de outro projeto…' }).click();
    const d = p.getByRole('dialog', { name: /Copiar para Projeto Beta/ });
    await d.getByLabel('Origem da cópia').selectOption({ label: 'Projeto Alfa' });
    await d.getByRole('button', { name: 'Copiar' }).click(); await p.getByText(/Dados copiados/).waitFor();
    const iss = async () => p.getByRole('row', { name: /^ISS/ }).locator('input.in.num').first().inputValue();
    for (let i = 0; i < 30 && await iss() !== '9,00'; i++) await p.waitForTimeout(150);
    if (await iss() !== '9,00') throw new Error('ISS depois de copiar: ' + await iss());
    const campo = p.getByRole('row', { name: /^ISS/ }).locator('input.in.num').first();
    await campo.fill('3'); await campo.blur(); await p.waitForTimeout(500);
    await abrir('Projeto Alfa'); await p.getByRole('tab', { name: 'Parâmetros' }).click();
    const a = await p.getByRole('row', { name: /^ISS/ }).locator('input.in.num').first().inputValue();
    if (a !== '9,00') throw new Error('Alfa mudou junto: ' + a);
  });
  await passo('Visão geral e abas OpEx/Cronograma aparecem; menu enxuto', async () => {
    await p.getByRole('tab', { name: 'Visão geral' }).click();
    await p.getByRole('heading', { name: 'Montadores deste projeto' }).waitFor();
    await p.getByRole('tab', { name: 'OpEx' }).click(); await p.getByRole('heading', { name: 'Orçamentos de OpEx do projeto' }).waitFor();
    await p.getByRole('tab', { name: 'Cronograma' }).click(); await p.getByRole('button', { name: 'Começar com uma EAP inicial' }).waitFor();
    const menu = (await p.locator('nav.side .nav-item').allInnerTexts()).map(x => x.trim()).join('|');
    if (menu !== 'Projetos|Biblioteca|Padrões da empresa|Carteira de Investimentos|Equipe|Plano|Chamados|Ajuda e Curso') throw new Error('menu: ' + menu);
  });
  await passo('mudar o padrão da empresa não altera projetos que já existem', async () => {
    await U.nav(p).getByRole('link', { name: 'Projetos', exact: true }).click();
    await U.nav(p).getByRole('link', { name: 'Padrões da empresa' }).click();
    const campo = p.getByRole('row', { name: /^ISS/ }).locator('input.in.num').first();
    await campo.fill('7'); await campo.blur(); await p.waitForTimeout(500);
    await abrir('Projeto Alfa'); await p.getByRole('tab', { name: 'Parâmetros' }).click();
    const a = await p.getByRole('row', { name: /^ISS/ }).locator('input.in.num').first().inputValue();
    if (a !== '9,00') throw new Error('Alfa: ' + a);
  });
  await b.close();
})();
