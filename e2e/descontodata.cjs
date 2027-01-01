// Desconto do CapEx na data do gasto (opção das premissas do estudo) e escalation por Área no Excel da Carteira.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const ExcelJS = require('exceljs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1700, height: 1000 }, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(15000); U.monitorar(p); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 900)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  const novaTaxa = p.getByRole('region', { name: 'Nova taxa de escalation' });
  let cab;
  const lerCab = async () => { cab = (await p.locator('table.grid thead tr.h th').allInnerTexts()).map(x => x.replace(/fx$/, '').trim()); };
  const linha = (n = 0) => p.locator('table.grid tbody tr').nth(n);
  const celula = (h, n = 0) => linha(n).locator('td').nth(cab.indexOf(h));
  const escrever = async (h, v, n = 0) => { const i = celula(h, n).locator('input, textarea'); await i.fill(v); await i.press('Enter'); await p.waitForTimeout(300); };
  const data = async (h, v, n = 0) => { await celula(h, n).locator('input[type=date]').fill(v); await p.waitForTimeout(500); };
  const num = t => Number(t.replace(/\./g, '').replace(',', '.'));
  const valor = async (h, n = 0) => num((await celula(h, n).innerText()).trim());
  const confere = (rot, obtido, esp) => { if (Math.abs(obtido - esp) > 0.011) throw new Error(`${rot}: obtido ${obtido}, esperado ${esp.toFixed(2)}`); };
  const brl = t => num(t.replace(/[^\d.,-]/g, ''));
  const kpi = async rot => (await p.locator('.estudo-kpi').filter({ has: p.locator('small', { hasText: new RegExp('^' + rot) }) }).locator('b').innerText()).replace(/\s/g, ' ');
  let g0, esc0;

  await passo('conta, empresa, cliente, projeto e a taxa Civil 5%', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(`dsc${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Desconto'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente D'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Projeto D'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Projeto D' }).waitFor();
    await U.aba(p, 'Escalation');
    await p.getByRole('button', { name: 'Nova taxa' }).click();
    await novaTaxa.getByLabel('Nome da taxa').fill('Civil 5%'); await novaTaxa.getByLabel('Taxa ao ano (%)').fill('5');
    await novaTaxa.getByRole('button', { name: 'Criar taxa' }).click(); await p.getByText('Civil 5% criada.').waitFor(); await p.waitForTimeout(800);
  });

  // As datas acompanham o ano de hoje: o estudo novo começa em (ano de hoje + 1), então o gasto tem de cair 2 anos depois da data-base, no 2º ano do estudo.
  const ANO = new Date().getFullYear(), DIAS_2_ANOS = (Date.UTC(ANO + 2, 0, 1) - Date.UTC(ANO, 0, 1)) / 86400000;
  await passo(`Mapa: R$ 1.000.000 com Civil 5%, data-base 01/01/${ANO} e gasto 01/01/${ANO + 2}`, async () => {
    await U.capex(p); await p.getByRole('button', { name: 'Novo Mapa de Preços' }).click();
    await p.getByPlaceholder('Ex.: A1-1000-G-PB-0001').fill('PX-DSC-01'); await p.getByPlaceholder('Ex.: Estimativa classe 3').fill('Desconto');
    await p.getByRole('button', { name: 'Criar Mapa' }).click(); await p.locator('.px-cab', { hasText: 'PX-DSC-01' }).waitFor();
    await p.getByRole('button', { name: 'Inserir item' }).click(); await linha(0).waitFor(); await lerCab();
    await escrever('Descrição', 'Obra civil'); await escrever('Quantidade', '1'); await escrever('Preço unit.', '1000000');
    for (const [h, v] of [['Tipo de Trabalho', 'F'], ['Natureza', 'N'], ['Moeda', 'BRL']]) { await celula(h).locator('select').selectOption(v); await p.waitForTimeout(250); }
    await celula('Taxa de escalation').locator('select').selectOption({ label: 'Civil 5% (5,00% a.a.)' }); await p.waitForTimeout(300);
    await data('Data-base do preço', `${ANO}-01-01`); await data('Data do gasto', `${ANO + 2}-01-01`);
    g0 = await valor('Total geral (R$)'); esc0 = await valor('Escalation (R$)');
    confere('escalation do Mapa', esc0, g0 * (Math.pow(1.05, DIAS_2_ANOS / 365.25) - 1));
  });


  await passo('Mapa com a Área "Civil": preencher a Área do item', async () => {
    await escrever('Área', 'Civil');
  });

  await passo('estudo nominal, CapEx do Mapa, fim do ano (padrão): guarda VPL e CapEx', async () => {
    await p.getByRole('navigation', { name: 'Navegação' }).getByRole('link', { name: 'Carteira de Investimentos' }).click();
    await p.getByRole('button', { name: 'Novo estudo' }).first().click();
    await p.getByLabel('Nome da alternativa').fill('Alternativa D');
    await p.getByRole('button', { name: 'Criar estudo' }).click();
    await p.locator('.px-cab', { hasText: 'Alternativa D' }).waitFor();
    await p.getByRole('tab', { name: 'CapEx' }).click();
    await p.getByLabel('Usar PX-DSC-01').check(); await U.assentar(p);
    await p.getByLabel('Regime do CapEx').selectOption('nominal'); await p.waitForTimeout(1500);
    await p.getByTestId('capex-escalacao').waitFor();
    confere('CapEx nominal', brl(await p.locator('.estudo-total-capex b').innerText()), g0 + esc0);
  });

  let vplFim, tirFim;
  await passo('guarda o VPL e a TIR com desconto no fim do ano (padrão)', async () => {
    await p.getByRole('tab', { name: 'Premissas' }).click();
    vplFim = await kpi('VPL'); tirFim = await kpi('TIR');
    if (await p.getByTestId('capex-tempo').innerText().then(t => /Momento médio/.test(t))) throw new Error('padrão não deve mostrar momento médio');
  });

  await passo('opção "Na data média do gasto": momento médio aparece e o VPL muda', async () => {
    await p.getByLabel('Desconto do CapEx').selectOption('data'); await p.waitForTimeout(1500);
    const t = await p.getByTestId('capex-tempo').innerText();
    if (!/Momento médio do gasto: \d+,\d\d ano/.test(t)) throw new Error('momento médio: ' + t);
    const vplData = await kpi('VPL');
    if (vplData === vplFim) throw new Error('o VPL não mudou: ' + vplData);
    await p.screenshot({ path: `${S}/shots/estudo-desconto-data.png`, fullPage: true });
  });

  await passo('a opção fica salva ao recarregar e pode ser desligada', async () => {
    await p.reload(); await p.getByRole('tab', { name: 'Premissas' }).click();
    if ((await p.getByLabel('Desconto do CapEx').inputValue()) !== 'data') throw new Error('opção não ficou salva');
    await p.getByLabel('Desconto do CapEx').selectOption('fim'); await p.waitForTimeout(1200);
    if ((await kpi('VPL')) !== vplFim || (await kpi('TIR')) !== tirFim) throw new Error('voltar ao fim do ano deveria devolver o VPL e a TIR');
    await p.getByLabel('Desconto do CapEx').selectOption('data'); await p.waitForTimeout(1000);
  });

  await passo('Excel do estudo: momento médio e a opção nas Premissas', async () => {
    await p.getByRole('tab', { name: 'Relatório' }).click();
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportar Excel' }).click()]);
    await dl.saveAs(`${S}/desconto.xlsx`);
    const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(`${S}/desconto.xlsx`);
    const t = []; for (const a of ['Resumo', 'Premissas']) wb.getWorksheet(a).eachRow(r => r.eachCell(c => { if (c.value !== null) t.push(String(c.value)); }));
    const txt = t.join(' | ');
    for (const v of ['Momento médio do gasto do CapEx', 'Desconto do CapEx inicial', 'Na data média do gasto', 'descontado na data média do gasto']) if (!txt.includes(v)) throw new Error('falta no Excel: ' + v);
  });

  await passo('Excel da Carteira: aba "Escalation por Área" e colunas de regime e escalation no Ranking', async () => {
    await p.getByRole('navigation', { name: 'Navegação' }).getByRole('link', { name: 'Carteira de Investimentos' }).click();
    await p.locator('.ct-rk-n').first().waitFor();
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportar Excel' }).click()]);
    await dl.saveAs(`${S}/carteira-esc.xlsx`);
    const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(`${S}/carteira-esc.xlsx`);
    const abas = wb.worksheets.map(w => w.name).join('|'); if (abas !== 'Ranking|Orçamento por ano|CapEx por ano|Escalation por Área') throw new Error('abas: ' + abas);
    const rk = wb.getWorksheet('Ranking');
    if (!/^Nominal/.test(String(rk.getCell('O5').value))) throw new Error('regime: ' + rk.getCell('O5').value);
    confere('escalation no Ranking', Number(rk.getCell('P5').value), esc0);
    const ea = wb.getWorksheet('Escalation por Área');
    if (ea.getCell('C5').value !== 'Civil') throw new Error('Área: ' + ea.getCell('C5').value);
    confere('custo-base da Área', Number(ea.getCell('D5').value), g0 - Number(ea.getCell('E5').value));
    confere('escalation da Área', Number(ea.getCell('F5').value), esc0);
    if (ea.getCell('I5').value !== 'Sim') throw new Error('entra no CapEx: ' + ea.getCell('I5').value);
  });

  await b.close();
  console.log('Roteiro descontodata concluído.');
})();
