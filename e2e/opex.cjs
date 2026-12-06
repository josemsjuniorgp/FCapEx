// Montador de OpEx do projeto: orçamentos de OpEx (criar, linhas, renomear, excluir) e uso nos estudos (escolher orçamentos + OpEx adicional).
const { chromium } = require('playwright');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1600, height: 950 }, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 900)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  const kpi = async rot => (await p.locator('.estudo-kpi').filter({ has: p.locator('small', { hasText: new RegExp('^' + rot) }) }).locator('b').innerText()).replace(/\s/g, ' ');
  const inserir = async vals => {
    const antes = await p.locator('.estudo-tab tbody tr:not(.estudo-total)').count();
    await p.getByRole('button', { name: 'Inserir linha' }).click();
    for (let i = 0; i < 30 && await p.locator('.estudo-tab tbody tr:not(.estudo-total)').count() === antes; i++) await p.waitForTimeout(100);
    const lin = p.locator('.estudo-tab tbody tr:not(.estudo-total)').last(); await lin.click();
    const cab = (await p.locator('.estudo-tab thead tr.h th').allInnerTexts()).map(x => x.trim());
    for (const [h, v] of vals) {
      const td = lin.locator('td').nth(cab.findIndex(x => x.startsWith(h)));
      if (h === 'Fixo / Variável') { await td.locator('select').selectOption(v); await p.waitForTimeout(250); continue; }
      const i = td.locator('input'); await i.fill(v); await i.press('Enter'); await p.waitForTimeout(300);
    }
  };
  await passo('conta, empresa, cliente e projeto', async () => {
    await p.goto(SITE + '/entrar');
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');   // a conta só é criada depois de escolher o plano
    await p.getByLabel('E-mail').fill(`opx${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa OpEx'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente O'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Planta Nova'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Planta Nova' }).waitFor();
  });
  await passo('aba OpEx começa vazia e cria o orçamento "Operação e manutenção"', async () => {
    await U.aba(p, 'OpEx');
    await p.getByRole('heading', { name: 'Orçamentos de OpEx do projeto' }).waitFor();
    await p.getByText('Nenhum orçamento de OpEx ainda.').waitFor();
    await p.getByRole('button', { name: 'Novo orçamento de OpEx' }).click(); await p.getByRole('menuitem', { name: /Em branco/ }).click();
    await p.getByLabel('Nome do orçamento de OpEx').fill('Operação e manutenção');
    await p.getByRole('button', { name: 'Criar orçamento' }).click();
    await p.getByRole('heading', { name: 'Operação e manutenção' }).waitFor();
  });
  await passo('linhas do orçamento: energia (fixo) e insumos (variável)', async () => {
    await inserir([['Descrição', 'Energia elétrica'], ['Quantidade', '12'], ['Preço', '50000']]);
    await inserir([['Descrição', 'Insumos'], ['Fixo / Variável', 'variavel'], ['Unid', 't'], ['Quantidade', '1000'], ['Preço', '40']]);
    await p.locator('.estudo-total', { hasText: '640.000,00' }).waitFor();
    await p.locator('.estudo-total', { hasText: /Fixo R\$ 600\.000,00 · Variável R\$ 40\.000,00/ }).waitFor();
    await p.screenshot({ path: `${S}/shots/70-opex-orcamento.png` });
  });
  await passo('lista mostra o custo anual e a Visão geral resume o OpEx', async () => {
    await p.getByRole('button', { name: /Orçamentos de OpEx/ }).first().click();
    const card = p.locator('.px-card', { hasText: 'Operação e manutenção' });
    await card.getByText('R$ 640.000,00 / ano').waitFor();
    await card.getByText('2 linhas').waitFor();
    await p.getByRole('tab', { name: 'Visão geral' }).click();
    await p.locator('tr', { hasText: 'OpEx — custos de operação' }).getByText('1 orçamento').waitFor();
  });
  await passo('renomear o orçamento', async () => {
    await p.getByRole('tab', { name: 'OpEx' }).click();
    await p.locator('.px-card', { hasText: 'Operação e manutenção' }).getByRole('button', { name: 'Renomear' }).click();
    await p.getByLabel('Novo nome').fill('O&M 1'); await p.getByRole('button', { name: 'Salvar' }).click();
    await p.locator('.px-card', { hasText: 'O&M 1' }).waitFor();
  });
  await passo('novo estudo já usa o orçamento; o OpEx entra no cálculo', async () => {
    await p.getByRole('tab', { name: 'Modelo de Negócio' }).click();
    await p.getByRole('button', { name: 'Novo estudo' }).click();
    await p.getByLabel('Nome da alternativa').fill('Alternativa OpEx');
    await p.getByRole('button', { name: 'Criar estudo' }).click();
    await p.locator('.px-cab', { hasText: 'Alternativa OpEx' }).waitFor();
    await p.getByRole('tab', { name: 'OpEx' }).click();
    if (!(await p.getByLabel('Usar O&M 1').isChecked())) throw new Error('orçamento deveria vir marcado');
    await p.locator('table.t tr', { hasText: 'O&M 1' }).getByText('640.000,00').waitFor();
    const v = await kpi('OpEx anual');
    if (!/R\$ 0,6 mi/.test(v)) throw new Error('KPI OpEx anual: ' + v);
  });
  await passo('desmarcar zera o OpEx; OpEx adicional do estudo soma de novo', async () => {
    await p.getByLabel('Usar O&M 1').uncheck(); await p.waitForTimeout(500);
    let v = await kpi('OpEx anual');
    if (!/R\$ 0,0 mi/.test(v)) throw new Error('após desmarcar: ' + v);
    await p.getByLabel('Usar O&M 1').check(); await p.waitForTimeout(500);
    await inserir([['Descrição', 'Seguro extra'], ['Quantidade', '1'], ['Preço', '400000']]);
    await p.locator('.estudo-total', { hasText: '400.000,00' }).waitFor();
    v = await kpi('OpEx anual');
    if (!/R\$ 1,0 mi/.test(v)) throw new Error('orçamento + adicional: ' + v);
  });
  await passo('a escolha persiste ao recarregar a página', async () => {
    await p.reload(); await p.getByRole('tab', { name: 'OpEx' }).click();
    await p.getByLabel('Usar O&M 1').waitFor();
    if (!(await p.getByLabel('Usar O&M 1').isChecked())) throw new Error('escolha perdida');
    const v = await kpi('OpEx anual'); if (!/R\$ 1,0 mi/.test(v)) throw new Error('após recarregar: ' + v);
  });
  await passo('excluir o orçamento: estudo deixa de contar esse OpEx', async () => {
    await U.aba(p, 'OpEx');
    await p.locator('.px-card', { hasText: 'O&M 1' }).getByRole('button', { name: 'Excluir' }).click();
    await p.getByRole('button', { name: 'Excluir orçamento' }).click();
    await p.getByText('Nenhum orçamento de OpEx ainda.').waitFor();
    await p.getByRole('tab', { name: 'Modelo de Negócio' }).click();
    await p.getByRole('button', { name: 'Abrir' }).first().click();
    await p.getByRole('tab', { name: 'OpEx' }).click();
    await p.getByText('Este projeto ainda não tem orçamentos de OpEx.').waitFor();
    const v = await kpi('OpEx anual'); if (!/R\$ 0,4 mi/.test(v)) throw new Error('só o adicional: ' + v);
  });
  await b.close();
})();
