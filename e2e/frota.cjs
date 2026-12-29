// Montador de frota e equipamentos: ativo (compra financiada ou locação), manutenção por hora, diesel por hora e margem;
// as linhas geradas (locação fixa e diesel variável) entram no OpEx e no quadro de custo por tonelada do estudo.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1100 }, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(15000); U.monitorar(p); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 900)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  const linha = i => p.locator('table.t').filter({ has: p.getByText('Horas/ano') }).locator('tbody tr').nth(i);
  const campo = async (el, v) => { await el.fill(v); await el.press('Enter'); await p.waitForTimeout(450); };
  const kpi = async rot => (await p.locator('.estudo-kpi').filter({ has: p.locator('small', { hasText: new RegExp('^' + rot) }) }).first().locator('b').innerText()).replace(/\s/g, ' ');
  const equip = async (i, d) => {
    await p.getByRole('button', { name: '+ Equipamento' }).click(); await p.waitForTimeout(450);
    const r = linha(i);
    await campo(r.getByLabel('Equipamento', { exact: true }), d.nome);
    await campo(r.getByLabel('Área', { exact: true }), d.area);
    await campo(r.locator('input[aria-label^="Quantidade"]'), String(d.qtd));
    await r.locator('select').selectOption(d.modo); await p.waitForTimeout(450);
    await campo(r.locator('input[aria-label^="Valor"]'), String(d.valor));
    await campo(r.locator('input[aria-label^="Horas"]'), String(d.horas));
    await campo(r.locator('input[aria-label^="Diesel"]'), String(d.diesel));
    await campo(r.locator('input[aria-label^="Manutenção"]'), String(d.manut));
  };
  await passo('conta, empresa, cliente e projeto', async () => {
    await p.goto(SITE + '/entrar');
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');   // a conta só é criada depois de escolher o plano
    await p.getByLabel('E-mail').fill(`fro${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Frota'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente F'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Planta Frota'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Planta Frota' }).waitFor();
  });
  await passo('menu: "Frota e equipamentos" é montador e abre o orçamento vazio', async () => {
    await U.aba(p, 'OpEx');
    await p.getByRole('button', { name: 'Novo orçamento de OpEx' }).click();
    if ((await p.getByRole('menuitem', { name: /Frota e equipamentos/ }).getAttribute('aria-disabled')) === 'true') throw new Error('frota deveria estar habilitada');
    await p.getByRole('menuitem', { name: /Frota e equipamentos/ }).click();
    await p.getByRole('button', { name: 'Criar orçamento' }).click();
    await p.getByRole('heading', { name: 'Frota e equipamentos' }).waitFor();
    await p.getByText('Nenhum equipamento ainda.').first().waitFor();
  });
  await passo('equipamentos: compra financiada e locação; aviso sem preço do diesel', async () => {
    await equip(0, { nome: 'Carregadeira 980', area: 'Mina', qtd: 2, modo: 'compra', valor: 3102000, horas: 1000, diesel: 30, manut: 40 });
    await equip(1, { nome: 'Empilhadeira 2,5 t', area: 'Expedição e logística', qtd: 3, modo: 'locacao', valor: 12000, horas: 2000, diesel: 6, manut: 10 });
    await p.getByText(/Informe o preço do diesel/).waitFor();
    await campo(p.getByLabel('Preço do diesel (R$ por litro)'), '5');
    // carregadeiras: 2 × 797.500,80 = 1.595.001,60 · manutenção 80.000 · × 1,25 = 2.093.752,00 · diesel 60.000 l × 5 = 300.000
    // empilhadeiras: 3 × 12.000 × 12 = 432.000 · manutenção 60.000 · × 1,25 = 615.000 · diesel 36.000 l × 5 = 180.000
    await linha(0).locator('td').nth(8).getByText('2.093.752').waitFor();
    await linha(0).locator('td').nth(9).getByText('300.000').waitFor();
    await linha(1).locator('td').nth(8).getByText('615.000').waitFor();
    await linha(1).locator('td').nth(9).getByText('180.000').waitFor();
    if (await p.getByText(/Informe o preço do diesel/).count()) throw new Error('o aviso deveria sumir');
    const loc = await kpi('Locação e manutenção'); if (!/R\$ 2,71 mi/.test(loc)) throw new Error('locação: ' + loc);
    const die = await kpi('Diesel'); if (!/R\$ 0,48 mi/.test(die)) throw new Error('diesel: ' + die);
    const tot = await kpi('Custo anual'); if (!/R\$ 3,19 mi/.test(tot)) throw new Error('total: ' + tot);
    if ((await kpi('Equipamentos')) !== '5') throw new Error('unidades');
    await p.screenshot({ path: `${S}/shots/82-montador-frota.png`, fullPage: true });
  });
  await passo('a taxa e a margem mexem no custo (margem 0 → sem os 25%)', async () => {
    await campo(p.getByLabel('Margem sobre locação e manutenção (%)'), '0');
    await linha(1).locator('td').nth(8).getByText('492.000').waitFor();     // 432.000 + 60.000
    await campo(p.getByLabel('Margem sobre locação e manutenção (%)'), '25');
    await linha(1).locator('td').nth(8).getByText('615.000').waitFor();
  });
  await passo('a lista mostra equipamentos, unidades e a divisão locação / diesel', async () => {
    await p.getByRole('button', { name: /Orçamentos de OpEx/ }).first().click();
    const card = p.locator('.px-card', { hasText: 'Frota e equipamentos' });
    await card.getByText('2 equipamentos · 5 unidades').waitFor();
    await card.getByText(/Locação R\$\s2,71 mi · Diesel R\$\s480\.000,00/).waitFor();
    await card.getByText(/R\$\s3\.188\.752,00 \/ ano/).waitFor();
  });
  await passo('quadro de custo por tonelada: locação (fixo) e diesel (variável), por área', async () => {
    await p.getByRole('tab', { name: 'Modelo de Negócio' }).click();
    await p.getByRole('button', { name: 'Novo estudo' }).click(); await p.getByLabel('Nome da alternativa').fill('Estudo da frota');
    await p.getByRole('button', { name: 'Criar estudo' }).click(); await p.locator('.px-cab', { hasText: 'Estudo da frota' }).waitFor();
    await p.getByRole('tab', { name: 'Resultados' }).click();
    await campo(p.getByLabel('Produção de referência'), '100000');
    await p.locator('.estudo-kpi', { hasText: 'Custo industrial' }).getByText('R$ 31,89/t').waitFor();
    await p.locator('.estudo-kpi', { hasText: 'Custo fixo' }).getByText('84,9%').waitFor();
    await p.locator('.estudo-kpi', { hasText: 'Custo variável' }).getByText('15,1%').waitFor();
    const tab = p.locator('table.t').filter({ has: p.getByText('Grupo de custo') }).first();
    await tab.locator('tr', { hasText: 'Locação de equipamentos' }).getByText('montador de frota').waitFor();
    await tab.locator('tr', { hasText: 'Diesel (equipamentos móveis)' }).getByText('montador de frota').waitFor();
    const area = p.locator('table.t').filter({ has: p.getByText('Fixo (R$ mi)') });
    await area.locator('tr', { hasText: 'Mina' }).getByText('2,39').first().waitFor();
    await area.locator('tr', { hasText: 'Expedição e logística' }).getByText('0,80').first().waitFor();
    await p.screenshot({ path: `${S}/shots/83-quadro-frota.png`, fullPage: true });
  });
  await passo('excluir um equipamento recalcula o custo e as linhas geradas', async () => {
    await U.aba(p, 'OpEx');
    await p.locator('.px-card', { hasText: 'Frota e equipamentos' }).getByRole('button', { name: 'Abrir' }).click();
    await p.getByRole('heading', { name: 'Frota e equipamentos' }).waitFor();
    await linha(1).getByRole('button', { name: 'Excluir' }).click(); await U.assentar(p);
    const tot = await kpi('Custo anual'); if (!/R\$ 2,39 mi/.test(tot)) throw new Error('total: ' + tot);
    await p.reload(); await p.getByRole('heading', { name: 'Frota e equipamentos' }).waitFor();
    if ((await kpi('Equipamentos')) !== '2') throw new Error('não persistiu');
  });
  await b.close();
})();
