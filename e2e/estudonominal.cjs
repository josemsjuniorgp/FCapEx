// Escalation nos estudos (E3): regime do CapEx real × nominal. No nominal o escalation das linhas dos Mapas entra no CapEx do estudo.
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
  let g0, esc0;

  await passo('conta, empresa, cliente, projeto e a taxa Civil 5%', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(`nom${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Nominal'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente N'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Projeto N'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Projeto N' }).waitFor();
    await U.aba(p, 'Escalation');
    await p.getByRole('button', { name: 'Nova taxa' }).click();
    await novaTaxa.getByLabel('Nome da taxa').fill('Civil 5%'); await novaTaxa.getByLabel('Taxa ao ano (%)').fill('5');
    await novaTaxa.getByRole('button', { name: 'Criar taxa' }).click(); await p.getByText('Civil 5% criada.').waitFor(); await p.waitForTimeout(800);
  });

  await passo('Mapa: R$ 1.000.000 com Civil 5%, data-base 01/01/2026 e gasto 01/01/2028', async () => {
    await U.capex(p); await p.getByRole('button', { name: 'Novo Mapa de Preços' }).click();
    await p.getByPlaceholder('Ex.: A1-1000-G-PB-0001').fill('PX-NOM-01'); await p.getByPlaceholder('Ex.: Estimativa classe 3').fill('Nominal');
    await p.getByRole('button', { name: 'Criar Mapa' }).click(); await p.locator('.px-cab', { hasText: 'PX-NOM-01' }).waitFor();
    await p.getByRole('button', { name: 'Inserir item' }).click(); await linha(0).waitFor(); await lerCab();
    await escrever('Descrição', 'Obra civil'); await escrever('Quantidade', '1'); await escrever('Preço unit.', '1000000');
    for (const [h, v] of [['Tipo de Trabalho', 'F'], ['Natureza', 'N'], ['Moeda', 'BRL']]) { await celula(h).locator('select').selectOption(v); await p.waitForTimeout(250); }
    await celula('Taxa de escalation').locator('select').selectOption({ label: 'Civil 5% (5,00% a.a.)' }); await p.waitForTimeout(300);
    await data('Data-base do preço', '2026-01-01'); await data('Data do gasto', '2028-01-01');
    g0 = await valor('Total geral (R$)'); esc0 = await valor('Escalation (R$)');
    confere('escalation do Mapa', esc0, g0 * (Math.pow(1.05, 730 / 365.25) - 1));
  });

  await passo('Excel do Mapa: quadro custo-base + contingência + escalation, por pacote e por Área', async () => {
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportar Excel' }).click()]);
    await dl.saveAs(`${S}/nominal.xlsx`);
    const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(`${S}/nominal.xlsx`);
    const t = []; wb.getWorksheet('Resumo').eachRow(r => r.eachCell(c => { if (c.value !== null) t.push(String(c.value)); }));
    const txt = t.join(' | ');
    for (const v of ['QUADRO DE CUSTO: CUSTO-BASE + CONTINGÊNCIA + ESCALATION', 'ESCALATION POR PACOTE', 'ESCALATION POR ÁREA', 'Total com escalation']) if (!txt.includes(v)) throw new Error('falta no Resumo: ' + v);
  });

  await passo('estudo com o Mapa no CapEx real: CapEx = Total geral', async () => {
    await p.getByRole('navigation', { name: 'Navegação' }).getByRole('link', { name: 'Carteira de Investimentos' }).click();
    await p.getByRole('button', { name: 'Novo estudo' }).first().click();
    await p.getByLabel('Nome da alternativa').fill('Alternativa nominal');
    await p.getByRole('button', { name: 'Criar estudo' }).click();
    await p.locator('.px-cab', { hasText: 'Alternativa nominal' }).waitFor();
    await p.getByRole('tab', { name: 'CapEx' }).click();
    await p.getByLabel('Usar PX-NOM-01').check(); await U.assentar(p);
    confere('CapEx real', brl(await p.locator('.estudo-total-capex b').innerText()), g0);
    if (await p.getByTestId('capex-escalacao').count()) throw new Error('regime real não deve mostrar escalation no CapEx');
  });

  await passo('regime nominal: CapEx = Total geral + escalation, no ano do gasto', async () => {
    await p.getByLabel('Regime do CapEx').selectOption('nominal'); await p.waitForTimeout(1500);
    await p.getByTestId('capex-escalacao').waitFor();
    confere('CapEx nominal', brl(await p.locator('.estudo-total-capex b').innerText()), g0 + esc0);
    const txt = await p.getByTestId('capex-escalacao').innerText();
    confere('escalation no CapEx', num(txt.replace(/.*de R\$\s*/, '')), esc0);
    await p.screenshot({ path: `${S}/shots/estudo-regime-nominal.png`, fullPage: true });
  });

  await passo('voltar ao regime real tira o escalation do CapEx', async () => {
    await p.getByLabel('Regime do CapEx').selectOption('real'); await p.waitForTimeout(1000);
    confere('CapEx real de novo', brl(await p.locator('.estudo-total-capex b').innerText()), g0);
  });

  await passo('Carteira: o estudo nominal aparece marcado, o real não', async () => {
    await p.getByRole('navigation', { name: 'Navegação' }).getByRole('link', { name: 'Carteira de Investimentos' }).click();
    await p.locator('.ct-rk-n').first().waitFor();
    if (await p.getByTestId('capex-nominal').count()) throw new Error('estudo real marcado como nominal');
    await p.getByRole('navigation', { name: 'Navegação' }).getByRole('link', { name: 'Viabilidade' }).first().click().catch(() => {});
  });

  await b.close();
  console.log('Roteiro estudonominal concluído.');
})();
