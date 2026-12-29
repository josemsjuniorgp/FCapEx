// Montador de energia elétrica: cargas (kW × fator de demanda) × horas → MWh × preço; as linhas geradas entram no OpEx e no quadro de custo por tonelada.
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
  const sub = async rot => (await p.locator('.estudo-kpi').filter({ has: p.locator('small', { hasText: new RegExp('^' + rot) }) }).first().locator('.kpi-sub').innerText()).replace(/\s/g, ' ');
  const carga = async (i, d) => {
    await p.getByRole('button', { name: '+ Carga' }).click(); await p.waitForTimeout(450);
    const r = linha(i);
    await campo(r.getByLabel('Equipamento', { exact: true }), d.nome);
    await campo(r.getByLabel('Área', { exact: true }), d.area);
    await campo(r.locator('input[aria-label^="Quantidade"]'), String(d.qtd));
    await r.locator('select').selectOption(d.tipo); await p.waitForTimeout(450);
    await campo(r.locator('input[aria-label^="Potência"]'), String(d.kw));
    if (d.horas) await campo(r.locator('input[aria-label^="Horas"]'), String(d.horas));
  };
  await passo('conta, empresa, cliente e projeto', async () => {
    await p.goto(SITE + '/entrar');
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');   // a conta só é criada depois de escolher o plano
    await p.getByLabel('E-mail').fill(`ene${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Energia'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente E'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Planta Energia'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Planta Energia' }).waitFor();
  });
  await passo('menu: "Energia elétrica" é montador e abre o orçamento vazio', async () => {
    await U.aba(p, 'OpEx');
    await p.getByRole('button', { name: 'Novo orçamento de OpEx' }).click();
    await p.getByRole('menuitem', { name: /Energia elétrica/ }).click();
    await p.getByRole('button', { name: 'Criar orçamento' }).click();
    await p.getByRole('heading', { name: 'Energia elétrica' }).first().waitFor();
    await p.getByText('Nenhuma carga ainda.').first().waitFor();
  });
  await passo('cargas: fator de demanda vem do tipo; aviso sem preço da energia', async () => {
    await carga(0, { nome: 'Elevador de argila', area: 'Processo principal', qtd: 1, tipo: 'motor', kw: 92.4 });
    await carga(1, { nome: 'Ventilador do filtro', area: 'Processo principal', qtd: 2, tipo: 'motor', kw: 300 });
    await carga(2, { nome: 'Iluminação', area: 'Utilidades e apoio', qtd: 1, tipo: 'ilumina', kw: 50, horas: 4000 });
    if (!(await linha(0).locator('input[aria-label^="Fator"]').inputValue()).startsWith('0,8')) throw new Error('FD do motor');
    if (!(await linha(2).locator('input[aria-label^="Fator"]').inputValue()).startsWith('1')) throw new Error('FD da iluminação');
    await p.getByText(/Informe o preço da energia/).waitFor();
    await campo(p.getByLabel('Preço da energia (R$ por MWh)'), '340');
    await campo(p.getByLabel('Produtividade da planta (t/h, opcional)'), '56,25');
    // demanda: 73,92 + 480 + 50 = 603,92 kW · MWh: 591,36 + 3.840 + 200 = 4.631,36 · custo: × 340 = 1.574.662,40
    await linha(0).locator('td').nth(7).getByText('73,9').waitFor();
    await linha(1).locator('td').nth(7).getByText('480,0').waitFor();
    await linha(1).locator('td').nth(9).getByText('1.305.600').waitFor();         // 3.840 MWh × 340
    await linha(2).locator('td').nth(9).getByText('68.000').waitFor();            // 200 MWh × 340
    if (await p.getByText(/Informe o preço da energia/).count()) throw new Error('o aviso deveria sumir');
    const inst = await kpi('Potência instalada'); if (inst !== '742 kW') throw new Error('instalada: ' + inst);
    const dem = await kpi('Demanda'); if (dem !== '604 kW') throw new Error('demanda: ' + dem);
    if (!/fator médio 0,81/.test(await sub('Demanda'))) throw new Error('fator médio: ' + await sub('Demanda'));
    const con = await kpi('Consumo'); if (con !== '4.631 MWh') throw new Error('consumo: ' + con);
    if (!/10,29 kWh\/t/.test(await sub('Consumo'))) throw new Error('kWh/t: ' + await sub('Consumo'));
    const cus = await kpi('Custo anual'); if (!/R\$ 1,57 mi/.test(cus)) throw new Error('custo: ' + cus);
    await p.screenshot({ path: `${S}/shots/84-montador-energia.png`, fullPage: true });
  });
  await passo('a lista mostra cargas, demanda, MWh e o custo anual', async () => {
    await p.getByRole('button', { name: /Orçamentos de OpEx/ }).first().click();
    const card = p.locator('.px-card', { hasText: 'Energia elétrica' });
    await card.getByText('3 cargas · 604 kW de demanda').waitFor();
    await card.getByText('4.631 MWh por ano').waitFor();
    await card.getByText(/R\$\s1\.574\.662,40 \/ ano/).waitFor();
  });
  await passo('quadro de custo por tonelada: energia (variável) por área', async () => {
    await p.getByRole('tab', { name: 'Modelo de Negócio' }).click();
    await p.getByRole('button', { name: 'Novo estudo' }).click(); await p.getByLabel('Nome da alternativa').fill('Estudo de energia');
    await p.getByRole('button', { name: 'Criar estudo' }).click(); await p.locator('.px-cab', { hasText: 'Estudo de energia' }).waitFor();
    await p.getByRole('tab', { name: 'Resultados' }).click();
    await campo(p.getByLabel('Produção de referência'), '100000');
    await p.locator('.estudo-kpi', { hasText: 'Custo industrial' }).getByText('R$ 15,75/t').waitFor();
    await p.locator('.estudo-kpi', { hasText: 'Custo variável' }).getByText('100,0%').waitFor();
    await p.locator('.estudo-kpi', { hasText: 'Custo fixo' }).getByText('0,0%').waitFor();
    const tab = p.locator('table.t').filter({ has: p.getByText('Grupo de custo') }).first();
    await tab.locator('tr', { hasText: 'Energia elétrica' }).getByText('montador de energia').waitFor();
    const area = p.locator('table.t').filter({ has: p.getByText('Fixo (R$ mi)') });
    await area.locator('tr', { hasText: 'Processo principal' }).getByText('1,51').first().waitFor();
    await area.locator('tr', { hasText: 'Utilidades e apoio' }).getByText('0,07').first().waitFor();
    await p.screenshot({ path: `${S}/shots/85-quadro-energia.png`, fullPage: true });
  });
  await passo('excluir uma carga recalcula tudo e persiste', async () => {
    await U.aba(p, 'OpEx');
    await p.locator('.px-card', { hasText: 'Energia elétrica' }).getByRole('button', { name: 'Abrir' }).click();
    await p.getByRole('heading', { name: 'Energia elétrica' }).first().waitFor();
    await linha(1).getByRole('button', { name: 'Excluir' }).click(); await U.assentar(p);
    // sobram o elevador (73,92 kW · 591,36 MWh) e a iluminação (50 kW · 200 MWh): 791,36 MWh × 340 = 269.062,40
    const cus = await kpi('Custo anual'); if (!/R\$ 0,27 mi/.test(cus)) throw new Error('custo: ' + cus);
    await p.reload(); await p.getByRole('heading', { name: 'Energia elétrica' }).first().waitFor();
    const inst = await kpi('Potência instalada'); if (inst !== '142 kW') throw new Error('não persistiu: ' + inst);
    if ((await p.getByLabel('Preço da energia (R$ por MWh)').inputValue()) !== '340,00') throw new Error('preço não persistiu');
  });
  await b.close();
})();
