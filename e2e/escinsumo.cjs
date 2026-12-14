// Escalation por insumo da CPU (E7): cada insumo escolhe a sua taxa; a linha ligada à CPU usa a média ponderada pelo custo dos insumos.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1700, height: 1000 }, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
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
  const fator = (taxa, d0, d1) => Math.pow(1 + taxa, (Date.parse(d1) - Date.parse(d0)) / 86400000 / 365.25);
  let urlPx;

  await passo('conta, empresa, cliente, projeto e duas taxas', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(`ins${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Insumo'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente I'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Projeto I'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Projeto I' }).waitFor();
    await U.aba(p, 'Escalation');
    for (const [nome, taxa] of [['Civil 5%', '5'], ['Equip 10%', '10']]) {
      await p.getByRole('button', { name: 'Nova taxa' }).click();
      await novaTaxa.getByLabel('Nome da taxa').fill(nome); await novaTaxa.getByLabel('Taxa ao ano (%)').fill(taxa);
      await novaTaxa.getByRole('button', { name: 'Criar taxa' }).click(); await p.getByText(`${nome} criada.`).waitFor(); await p.waitForTimeout(800);
    }
  });

  await passo('CPU com dois insumos: cimento (R$ 300) na taxa Equip 10%, pedreiro (R$ 100) sem taxa própria', async () => {
    await U.aba(p, 'CPU');
    await p.getByRole('button', { name: 'Nova CPU' }).click();
    await p.getByLabel('Nome da CPU').fill('Laje'); await p.getByLabel('Unidade da CPU').fill('m²');
    await p.getByLabel('Descrição do insumo 1').fill('Cimento'); await p.getByLabel('Unidade do insumo 1').fill('sc');
    await p.getByLabel('Coeficiente do insumo 1').fill('1'); await p.getByLabel('Preço do insumo 1', { exact: true }).fill('300');
    await p.getByLabel('Escalation do insumo 1').selectOption({ label: 'Equip 10% (10,00% a.a.)' });
    await p.getByRole('button', { name: '+ insumo' }).click();
    await p.getByLabel('Tipo do insumo 2').selectOption('mao_de_obra');
    await p.getByLabel('Descrição do insumo 2').fill('Pedreiro'); await p.getByLabel('Unidade do insumo 2').fill('h');
    await p.getByLabel('Coeficiente do insumo 2').fill('1'); await p.getByLabel('Preço do insumo 2', { exact: true }).fill('100');
    await p.getByRole('button', { name: 'Criar CPU' }).click();
    await p.getByText('Laje criada.').waitFor(); await p.waitForTimeout(800);
    const v = await p.getByLabel('Escalation do insumo 1').inputValue();
    if (!v) throw new Error('a taxa do insumo não voltou do banco');
    await p.screenshot({ path: `${S}/shots/escalation-insumo-cpu.png`, fullPage: true });
  });

  let g0;
  await passo('Mapa: linha com a CPU e taxa Civil 5% na linha; o fator mistura os insumos (75% × 10% + 25% × 5%)', async () => {
    await U.capex(p); await p.getByRole('button', { name: 'Novo Mapa de Preços' }).click();
    await p.getByPlaceholder('Ex.: A1-1000-G-PB-0001').fill('PX-INS-01'); await p.getByPlaceholder('Ex.: Estimativa classe 3').fill('Insumo');
    await p.getByRole('button', { name: 'Criar Mapa' }).click(); await p.locator('.px-cab', { hasText: 'PX-INS-01' }).waitFor();
    urlPx = p.url().split('?')[0];
    await p.getByRole('button', { name: 'Inserir item' }).click(); await linha(0).waitFor(); await lerCab();
    await escrever('Descrição', 'Laje'); await escrever('Quantidade', '1');
    for (const [h, v] of [['Tipo de Trabalho', 'M'], ['Natureza', 'N'], ['Moeda', 'BRL']]) { await celula(h).locator('select').selectOption(v); await p.waitForTimeout(250); }
    await celula('CPU').locator('select').selectOption({ label: 'Laje (m²)' }); await p.waitForTimeout(500);
    await celula('Taxa de escalation').locator('select').selectOption({ label: 'Civil 5% (5,00% a.a.)' }); await p.waitForTimeout(300);
    await data('Data-base do preço', '2026-01-01'); await data('Data do gasto', '2028-01-01');
    g0 = await valor('Total geral (R$)');
    const f = 0.75 * fator(0.10, '2026-01-01', '2028-01-01') + 0.25 * fator(0.05, '2026-01-01', '2028-01-01');
    confere('escalation com a taxa da linha nos insumos sem taxa', await valor('Escalation (R$)'), g0 * (f - 1));
    const dica = await celula('Taxa de escalation').locator('select').getAttribute('title');
    if (!/por insumo/i.test(dica || '')) throw new Error('dica da taxa: ' + dica);
  });

  await passo('sem taxa na linha: a linha mostra "por insumo (CPU)" e o insumo sem taxa fica sem escalation', async () => {
    await celula('Taxa de escalation').locator('select').selectOption(''); await p.waitForTimeout(500);
    const rot = await celula('Taxa de escalation').locator('select option:checked').innerText();
    if (rot !== 'por insumo (CPU)') throw new Error('rótulo: ' + rot);
    const f = 0.75 * fator(0.10, '2026-01-01', '2028-01-01') + 0.25;
    confere('escalation só do cimento', await valor('Escalation (R$)'), g0 * (f - 1));
    await p.screenshot({ path: `${S}/shots/escalation-insumo-grade.png` });
  });

  let esc0;
  await passo('emitir a revisão congela a CPU: mudar a taxa do insumo depois não altera a Rev 0', async () => {
    esc0 = await valor('Escalation (R$)');
    await p.getByRole('button', { name: 'Emitir nova revisão' }).click();
    await p.getByRole('button', { name: 'Emitir Rev 0' }).click();
    await p.locator('.px-cab', { hasText: 'PX-INS-01' }).filter({ hasText: 'Rev 1' }).waitFor();
    await U.aba(p, 'CPU');
    await p.getByLabel('Escalation do insumo 1').selectOption({ label: 'Civil 5% (5,00% a.a.)' });
    await p.getByRole('button', { name: 'Salvar' }).click(); await p.getByText('Laje salva.').waitFor(); await p.waitForTimeout(800);
    await p.goto(urlPx); await linha(0).waitFor(); await lerCab(); await p.waitForTimeout(600);
    confere('Rev 1 usa a taxa nova do insumo (nenhum insumo na taxa 10%)', await valor('Escalation (R$)'), g0 * (fator(0.05, '2026-01-01', '2028-01-01') * 0.75 + 0.25 - 1));
    await p.goto(urlPx + '?rev=0'); await linha(0).waitFor(); await lerCab(); await p.waitForTimeout(600);
    confere('Rev 0 mantém a composição da emissão', await valor('Escalation (R$)'), esc0);
  });

  await b.close();
  console.log('Roteiro escinsumo concluído.');
})();
