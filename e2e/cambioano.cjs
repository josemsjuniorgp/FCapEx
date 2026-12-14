// Câmbio projetado por ano (E6): efeito cambial da linha em moeda estrangeira, à parte do escalation, congelado na emissão da revisão.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1700, height: 1000 }, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 900)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  let cab;
  const lerCab = async () => { cab = (await p.locator('table.grid thead tr.h th').allInnerTexts()).map(x => x.replace(/fx$/, '').trim()); };
  const linha = (n = 0) => p.locator('table.grid tbody tr').nth(n);
  const celula = (h, n = 0) => linha(n).locator('td').nth(cab.indexOf(h));
  const escrever = async (h, v, n = 0) => { const i = celula(h, n).locator('input, textarea'); await i.fill(v); await i.press('Enter'); await p.waitForTimeout(300); };
  const data = async (h, v, n = 0) => { await celula(h, n).locator('input[type=date]').fill(v); await p.waitForTimeout(500); };
  const num = t => Number(t.replace(/\./g, '').replace(',', '.'));
  const valor = async (h, n = 0) => num((await celula(h, n).innerText()).trim());
  const confere = (rot, obtido, esp) => { if (Math.abs(obtido - esp) > 0.011) throw new Error(`${rot}: obtido ${obtido}, esperado ${esp.toFixed(2)}`); };
  let urlPx;
  const abrirProjecao = async () => {
    const linhaGbp = p.getByRole('row', { name: /GBP/ }).first();
    await linhaGbp.waitFor(); await p.waitForTimeout(400);
    if (await p.getByLabel('Câmbio previsto por ano de GBP').isVisible()) return;
    await linhaGbp.locator('xpath=following-sibling::tr[1]').locator('summary').click();
  };
  const salvarProjecao = async texto => {
    await U.nav(p).getByRole('link', { name: 'Projetos', exact: true }).click();
    await U.aba(p, 'Parâmetros');
    await abrirProjecao();
    const campo = p.getByLabel('Câmbio previsto por ano de GBP');
    await campo.fill(texto); await campo.blur();
    await p.getByText('Câmbio previsto de GBP salvo.').waitFor(); await p.waitForTimeout(600);
  };

  await passo('conta, empresa, cliente, projeto e a Libra a R$ 7', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(`cmb${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Cambio'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente K'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Projeto K'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Projeto K' }).waitFor();
    await U.aba(p, 'Parâmetros');
    await p.getByPlaceholder('GBP').fill('gbp'); await p.getByPlaceholder('Libra esterlina').fill('Libra esterlina');
    await p.getByPlaceholder('£').fill('£'); await p.getByPlaceholder('7,1000').fill('7');
    await p.getByRole('button', { name: 'Adicionar moeda' }).click();
    await p.getByText('Moeda GBP adicionada.').waitFor();
  });

  await passo('projeção de câmbio: linha ilegível é recusada; texto válido é salvo e volta do banco', async () => {
    await abrirProjecao();
    const campo = p.getByLabel('Câmbio previsto por ano de GBP');
    await campo.fill('2027  7,70\nabc'); await campo.blur();
    await p.getByText(/Não entendi: abc/).waitFor();
    await salvarProjecao('2027  7,70\n2029  8,40');
    await U.nav(p).getByRole('link', { name: 'Projetos', exact: true }).click(); await U.aba(p, 'Parâmetros'); await p.waitForTimeout(500); await abrirProjecao();
    const v = await p.getByLabel('Câmbio previsto por ano de GBP').inputValue();
    if (v !== '2027  7,7\n2029  8,4') throw new Error('texto salvo: ' + JSON.stringify(v));
    await p.screenshot({ path: `${S}/shots/cambio-por-ano-parametros.png`, fullPage: true });
  });

  let ger0, camv0;
  await passo('Mapa: item de £ 100 × 10 com gasto em 2029 → efeito cambial = total geral × (8,40 ÷ 7 − 1)', async () => {
    await U.capex(p); await p.getByRole('button', { name: 'Novo Mapa de Preços' }).click();
    await p.getByPlaceholder('Ex.: A1-1000-G-PB-0001').fill('PX-CMB-01'); await p.getByPlaceholder('Ex.: Estimativa classe 3').fill('Câmbio');
    await p.getByRole('button', { name: 'Criar Mapa' }).click(); await p.locator('.px-cab', { hasText: 'PX-CMB-01' }).waitFor();
    urlPx = p.url().split('?')[0];
    await p.getByRole('button', { name: 'Inserir item' }).click(); await linha(0).waitFor(); await lerCab();
    if (!cab.includes('Efeito cambial (R$)')) throw new Error('coluna Efeito cambial ausente: ' + cab.join('|'));
    await escrever('Descrição', 'Bomba'); await escrever('Quantidade', '10'); await escrever('Preço unit.', '100');
    for (const [h, v] of [['Tipo de Trabalho', 'F'], ['Natureza', 'I'], ['Moeda', 'GBP']]) { await celula(h).locator('select').selectOption(v); await p.waitForTimeout(250); }
    ger0 = await valor('Total geral (R$)');
    { const t = (await celula('Efeito cambial (R$)').innerText()).trim(); if (/\d/.test(t) && num(t) !== 0) throw new Error('sem data do gasto não deve haver efeito cambial: ' + t); }
    await data('Data do gasto', '2029-01-01');
    camv0 = await valor('Efeito cambial (R$)');
    confere('efeito cambial', camv0, ger0 * (8.4 / 7 - 1));
    confere('total com escalation', await valor('Total com escalation (R$)'), ger0 * 8.4 / 7);
    await p.screenshot({ path: `${S}/shots/cambio-por-ano-grade.png` });
  });

  await passo('ano sem previsão usa o último anterior: gasto em 2028 → câmbio de 2027 (7,70)', async () => {
    await data('Data do gasto', '2028-06-01');
    confere('efeito em 2028', await valor('Efeito cambial (R$)'), ger0 * (7.7 / 7 - 1));
    await data('Data do gasto', '2026-06-01');
    { const t = (await celula('Efeito cambial (R$)').innerText()).trim(); if (/\d/.test(t) && num(t) !== 0) throw new Error('antes do primeiro ano não há efeito: ' + t); }
    await data('Data do gasto', '2029-01-01');
  });

  await passo('a revisão emitida congela a projeção: mudar o câmbio de 2029 depois não altera a Rev 0', async () => {
    await p.getByRole('button', { name: 'Emitir nova revisão' }).click();
    await p.getByRole('button', { name: 'Emitir Rev 0' }).click();
    await p.locator('.px-cab', { hasText: 'PX-CMB-01' }).filter({ hasText: 'Rev 1' }).waitFor();
    await salvarProjecao('2027  7,70\n2029  9,80');
    await p.goto(urlPx); await linha(0).waitFor(); await lerCab(); await p.waitForTimeout(600);
    confere('Rev 1 usa a projeção nova', await valor('Efeito cambial (R$)'), ger0 * (9.8 / 7 - 1));
    await p.goto(urlPx + '?rev=0'); await linha(0).waitFor(); await lerCab(); await p.waitForTimeout(600);
    confere('Rev 0 mantém a projeção da emissão', await valor('Efeito cambial (R$)'), camv0);
  });

  await b.close();
  console.log('Roteiro cambioano concluído.');
})();
