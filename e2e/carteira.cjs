// Carteira (menu Carteira de Investimentos): ranking por índice de lucratividade, orçamento por ano-calendário, situação de cada estudo,
// sugestão da melhor combinação, decisões (forçar/excluir) salvas, taxa única, Excel e o estudo com IL e CapEx por ano-calendário.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const ExcelJS = require('exceljs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1700, height: 1000 }, deviceScaleFactor: 2, acceptDownloads: true })).newPage();
  p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 1200)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  const abrir = async nome => { await U.nav(p).getByRole('link', { name: 'Projetos', exact: true }).click(); await p.locator('.proj-card', { hasText: nome }).getByRole('button', { name: 'Abrir projeto' }).click(); await p.getByRole('tab', { name: 'CapEx' }).waitFor(); };
  const inserir = async vals => {
    const antes = await p.locator('.estudo-tab tbody tr:not(.estudo-total)').count();
    await p.getByRole('button', { name: 'Inserir linha' }).click();
    for (let i = 0; i < 30 && await p.locator('.estudo-tab tbody tr:not(.estudo-total)').count() === antes; i++) await p.waitForTimeout(100);
    const lin = p.locator('.estudo-tab tbody tr:not(.estudo-total)').last(); await lin.click();
    const cab = (await p.locator('.estudo-tab thead tr.h th').allInnerTexts()).map(x => x.trim());
    for (const [h, v] of vals) { const i = lin.locator('td').nth(cab.findIndex(x => x.startsWith(h))).locator('input'); await i.fill(v); await i.press('Enter'); await p.waitForTimeout(300); }
  };
  const novoProjeto = async nome => {
    await U.nav(p).getByRole('link', { name: 'Projetos', exact: true }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill(nome);
    await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.locator('.proj-card', { hasText: nome }).getByRole('button', { name: 'Abrir projeto' }).click(); await p.getByRole('tab', { name: 'CapEx' }).waitFor();
    await p.getByLabel('Data de partida do projeto').fill('2030-01-01');
    await p.getByRole('button', { name: 'Salvar', exact: true }).click(); await p.getByText('Projeto salvo.').waitFor();
  };
  const novoEstudo = async (nome, capex, receita) => {
    await p.getByRole('tab', { name: 'Modelo de Negócio' }).click();
    await p.getByRole('button', { name: 'Novo estudo' }).click(); await p.getByLabel('Nome da alternativa').fill(nome);
    await p.getByRole('button', { name: 'Criar estudo' }).click(); await p.locator('.px-cab', { hasText: nome }).waitFor();
    await p.getByRole('tab', { name: 'CapEx' }).click();
    const a = p.getByLabel('CapEx adicional'); await a.fill(String(capex)); await a.press('Tab'); await p.waitForTimeout(400);
    await p.getByRole('tab', { name: 'Receitas' }).click();
    await inserir([['Produto', 'Venda'], ['Quantidade', '1'], ['Preço', String(receita)]]);
  };
  const linha = nome => p.locator('.ct-rk tbody tr', { hasText: nome });
  const kpi = async rot => (await p.locator('.estudo-kpi').filter({ has: p.locator('small', { hasText: new RegExp('^' + rot) }) }).locator('b').innerText()).replace(/\s/g, ' ');
  const orcamento = async (ano, v) => { const i = p.getByLabel(`Orçamento ${ano} (R$ mi)`); await i.fill(v); await i.press('Enter'); await p.waitForTimeout(500); };
  const ordemRanking = async () => (await p.locator('.ct-rk tbody tr:not(.total) td:nth-child(2) b').allInnerTexts());

  await passo('conta, empresa e cliente; a Carteira começa vazia', async () => {
    await p.goto(SITE + '/entrar');
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');   // a conta só é criada depois de escolher o plano
    await p.getByLabel('E-mail').fill(`crt${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Carteira'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente K'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await U.nav(p).getByRole('link', { name: 'Carteira de Investimentos' }).click();
    await p.getByRole('heading', { name: 'Carteira de Investimentos' }).waitFor(); await p.getByText('Nenhum estudo ainda.').waitFor();
  });
  await passo('4 projetos e 5 estudos (um projeto com 2 alternativas), todos com partida em 01/01/2030', async () => {
    await novoProjeto('Alfa'); await novoEstudo('Alfa único', 10000000, 4000000);
    await abrir('Alfa'); await p.getByRole('tab', { name: 'Visão geral' }).waitFor();
    await novoProjeto('Beta'); await novoEstudo('Beta único', 10000000, 3000000);
    await novoProjeto('Gama'); await novoEstudo('Gama completa', 20000000, 7500000);
    await abrir('Gama'); await novoEstudo('Gama enxuta', 12000000, 4200000);
    await novoProjeto('Delta'); await novoEstudo('Delta fraco', 10000000, 300000);
  });
  await passo('ranking por IL e situação com orçamento de R$ 20 mi em 2030 e 2031', async () => {
    await U.nav(p).getByRole('link', { name: 'Carteira de Investimentos' }).click();
    await p.locator('.ct-rk tbody tr:not(.total)').first().waitFor();
    await orcamento(2030, '20'); await orcamento(2031, '20');
    const ord = (await ordemRanking()).join('|');
    if (ord !== 'Alfa|Gama|Gama|Beta|Delta') throw new Error('ordem: ' + ord);
    const nomesEstudo = (await p.locator('.ct-rk tbody tr:not(.total) td:nth-child(2) .note').allInnerTexts()).join('|');
    if (nomesEstudo !== 'Alfa único|Gama completa|Gama enxuta|Beta único|Delta fraco') throw new Error('estudos: ' + nomesEstudo);
    await linha('Alfa único').getByText('✓ Financiado').waitFor();
    await linha('Gama completa').getByText('✓ Financiado').waitFor();
    await linha('Beta único').getByText('✓ Financiado').waitFor();
    await linha('Gama enxuta').getByText('Alternativa', { exact: true }).waitFor();
    await linha('Gama enxuta').getByText('Gama · Gama completa já entrou', { exact: false }).waitFor();
    await linha('Delta fraco').getByText('VPL negativo').waitFor();
    const il = (await linha('Alfa único').locator('td').nth(5).innerText()).trim(); if (!il.includes('1,34')) throw new Error('IL do Alfa: ' + il);
    const inv = await kpi('Investimento da carteira'); if (!inv.includes('R$ 40,00 mi')) throw new Error('investimento: ' + inv);
    const vpl = await kpi('VPL da carteira'); if (!vpl.includes('R$ 39,5')) throw new Error('VPL: ' + vpl);
    await p.getByText('A seleção atual é a melhor').waitFor();
    await p.screenshot({ path: `${S}/shots/90-carteira.png`, fullPage: true });
  });
  await passo('orçamento menor (10 + 10): sem orçamento, quanto estoura e a sugestão de combinação melhor', async () => {
    await orcamento(2030, '10'); await orcamento(2031, '10');
    await linha('Alfa único').getByText('✓ Financiado').waitFor();
    await linha('Beta único').getByText('✓ Financiado').waitFor();
    await linha('Gama completa').getByText('Sem orçamento', { exact: true }).waitFor();
    await linha('Gama completa').getByText('estoura 2030 em R$ 5,0 mi e 2031 em R$ 5,0 mi').waitFor();
    await p.getByText('Existe uma combinação melhor').waitFor();
    const sug = await p.locator('.ct-sug').innerText();
    if (!/Sai\s*Alfa · Alfa único \+ Beta · Beta único/.test(sug) || !/Entra\s*Gama · Gama completa/.test(sug)) throw new Error('sugestão: ' + sug.replace(/\n/g, ' | '));
    if (!/\+2,3/.test(sug)) throw new Error('ganho: ' + sug.replace(/\n/g, ' | '));
    const fora = await kpi('VPL positivo ficou de fora'); if (!fora.includes('R$ 20,')) throw new Error('fora: ' + fora);
    await p.screenshot({ path: `${S}/shots/91-carteira-sugestao.png`, fullPage: true });
  });
  await passo('aplicar a combinação: forçar entrada e excluir; o resultado e as decisões ficam salvos', async () => {
    await p.getByRole('button', { name: 'Aplicar esta combinação' }).click(); await p.getByText('Combinação aplicada.').waitFor();
    await linha('Gama completa').getByText('Entra (forçado)').waitFor();
    await linha('Alfa único').getByText('Excluído (decisão)').waitFor();
    await linha('Beta único').getByText('Excluído (decisão)').waitFor();
    const vpl = await kpi('VPL da carteira'); if (!vpl.includes('R$ 20,9')) throw new Error('VPL com a combinação: ' + vpl);
    await p.getByText('A seleção atual é a melhor').waitFor();
    await p.reload(); await p.locator('.ct-rk tbody tr:not(.total)').first().waitFor();
    await linha('Gama completa').getByText('Entra (forçado)').waitFor();
    const sel = await p.getByLabel('Decisão para Alfa único').inputValue(); if (sel !== 'excluir') throw new Error('decisão do Alfa: ' + sel);
    const o = await p.getByLabel('Orçamento 2030 (R$ mi)').inputValue(); if (o !== '10,0') throw new Error('orçamento salvo: ' + o);
  });
  await passo('mudar uma decisão à mão e voltar ao automático', async () => {
    await p.getByLabel('Decisão para Alfa único').selectOption('forcar'); await p.waitForTimeout(500);
    await linha('Alfa único').getByText('Entra (forçado)').waitFor();
    await p.getByLabel('Decisão para Alfa único').selectOption('auto'); await p.waitForTimeout(500);
    await p.getByRole('button', { name: 'Voltar ao automático' }).click(); await p.getByText('Voltou para a ordem por IL.').waitFor();
    await linha('Alfa único').getByText('✓ Financiado').waitFor();
    await p.getByLabel('Decisão para Gama completa').inputValue().then(v => { if (v !== 'auto') throw new Error('decisão: ' + v); });
  });
  await passo('taxa única para comparar todos nas mesmas condições', async () => {
    await p.getByLabel('Taxa de comparação').selectOption('unica');
    const t = p.getByLabel('Taxa única (% a.a.)'); await t.fill('18'); await t.press('Enter'); await p.waitForTimeout(600);
    await p.locator('.ct-rk thead th[title="TIR à taxa única de 18,0%"]').waitFor();
    await linha('Alfa único').getByText('3,4', { exact: true }).waitFor();                  // VPL do Alfa a 18%: R$ 3,4 mi (a 10% era 11,6)
    await p.reload(); await p.locator('.ct-rk tbody tr:not(.total)').first().waitFor();
    if (await p.getByLabel('Taxa única (% a.a.)').inputValue() !== '18,0') throw new Error('taxa única não ficou salva');
    await p.getByLabel('Taxa de comparação').selectOption('cada'); await p.waitForTimeout(600);
    await linha('Alfa único').getByText('11,6', { exact: true }).waitFor();
  });
  await passo('Excel da carteira', async () => {
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportar Excel' }).click()]);
    if (!/^Carteira_\d{4}-\d{2}-\d{2}\.xlsx$/.test(dl.suggestedFilename())) throw new Error('arquivo: ' + dl.suggestedFilename());
    const arq = `${S}/carteira.xlsx`; await dl.saveAs(arq);
    const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(arq);
    const abas = wb.worksheets.map(w => w.name).join('|'); if (abas !== 'Ranking|Orçamento por ano|CapEx por ano') throw new Error('abas: ' + abas);
    const r = wb.getWorksheet('Ranking');
    if (r.getCell('B5').value !== 'Alfa' || r.getCell('C5').value !== 'Alfa único') throw new Error('1ª linha: ' + r.getCell('B5').value + ' / ' + r.getCell('C5').value);
    if (Math.abs(r.getCell('H5').value - 1.34) > 0.01) throw new Error('IL no Excel: ' + r.getCell('H5').value);
    const o = wb.getWorksheet('Orçamento por ano'); if (o.getCell('A5').value !== 2030 || Math.abs(o.getCell('B5').value - 10e6) > 1) throw new Error('orçamento no Excel: ' + o.getCell('A5').value + ' ' + o.getCell('B5').value);
  });
  await passo('o estudo mostra o IL e o CapEx por ano-calendário', async () => {
    await linha('Gama completa').getByRole('button', { name: 'Abrir Gama completa' }).click();
    await p.locator('.px-cab', { hasText: 'Gama completa' }).waitFor();
    const il = await kpi('Índice de lucratividade'); if (!il.includes('1,21')) throw new Error('IL do estudo: ' + il);
    await p.getByRole('tab', { name: 'Resultados' }).click();
    const card = p.locator('section.estudo-bloco', { has: p.getByRole('heading', { name: /CapEx por ano-calendário/ }) });
    await card.getByText('R$ 10,00 mi').first().waitFor();
    const lin = (await card.locator('tr').allInnerTexts()).map(x => x.replace(/\s+/g, ' ').trim()).join('|');
    if (lin !== '2030 R$ 10,00 mi|2031 R$ 10,00 mi') throw new Error('calendário: ' + lin);
  });
  await b.close();
})();
