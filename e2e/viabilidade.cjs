// Viabilidade: novo estudo, premissas, CapEx, receitas, OpEx → VPL/TIR/payback iguais ao exemplo da britagem;
// resultados (gráficos e tabela), cenários, comparação de alternativas, lista e Excel.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const ExcelJS = require('exceljs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1600, height: 950 }, deviceScaleFactor: 2, acceptDownloads: true })).newPage();
  p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 900)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  const campo = async (rot, v) => { const i = p.getByLabel(rot, { exact: true }); await i.fill(v); await i.press('Enter'); await p.waitForTimeout(350); };
  const kpi = async rot => (await p.locator('.estudo-kpi').filter({ has: p.locator('small', { hasText: new RegExp('^' + rot) }) }).locator('b').innerText()).replace(/\s/g, ' ');
  await passo('conta, empresa, cliente e projeto', async () => {
    await p.goto(SITE + '/entrar');
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');   // a conta só é criada depois de escolher o plano
    await p.getByLabel('E-mail').fill(`via${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Mineração Exemplo'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente V'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Unidade de Britagem'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Unidade de Britagem' }).waitFor();
  });
  await passo('menu Viabilidade e novo estudo "com receita"', async () => {
    await p.getByRole('navigation', { name: 'Navegação' }).getByRole('link', { name: 'Carteira de Investimentos' }).click();
    await p.getByText('Nenhum estudo ainda.').waitFor();
    await p.getByRole('button', { name: 'Novo estudo' }).click();
    await p.getByLabel('Nome da alternativa').fill('Britagem nova');
    await p.getByRole('button', { name: 'Criar estudo' }).click();
    await p.locator('.px-cab', { hasText: 'Modelo de Negócio · Britagem nova' }).waitFor();
    const abas = (await p.locator('.estudo-abas button').allInnerTexts()).join('|');
    if (abas !== 'Premissas|CapEx|OpEx|Receitas|Resultados|Risco e cenários|Relatório') throw new Error('abas: ' + abas);
  });
  await passo('premissas: rampa 70; 90 e valor residual 5%', async () => {
    await p.getByRole('tab', { name: 'Premissas' }).click();
    const r = p.getByLabel(/Rampa de partida/); await r.fill('70; 90'); await r.press('Tab'); await p.waitForTimeout(400);
    await campo('Valor residual', '5');
    await p.locator('.chip', { hasText: 'Horizonte 22 anos (2 obra + 20 operação)' }).waitFor();
  });
  await passo('CapEx: R$ 48 milhões adicionais, desembolso 30% / 70%', async () => {
    await p.getByRole('tab', { name: 'CapEx' }).click();
    const a = p.getByLabel('CapEx adicional'); await a.fill('48000000'); await a.press('Tab'); await p.waitForTimeout(400);
    await campo(await p.locator('input[aria-label^="Ano 1 ("]').getAttribute('aria-label'), '30');
    await campo(await p.locator('input[aria-label^="Ano 2 ("]').getAttribute('aria-label'), '70');
    await p.getByText('Soma: 100%').waitFor();
    await p.locator('.estudo-total-capex', { hasText: '48.000.000,00' }).waitFor();
  });
  const _naoUsado = async (vals) => {
    const lin = p.locator('.estudo-tab tbody tr').last();
    const cab = (await p.locator('.estudo-tab thead tr.h th').allInnerTexts()).map(x => x.trim());
    for (const [h, v] of vals) {
      const td = lin.locator('td').nth(cab.findIndex(x => x.startsWith(h)));
      if (h === 'Fixo / Variável') { await td.locator('select').selectOption(v); await p.waitForTimeout(250); continue; }
      const i = td.locator('input'); await i.fill(v); await i.press('Enter'); await p.waitForTimeout(250);
    }
  };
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
  await passo('receita: brita, 400 mil t/ano a R$ 65 (variável, segue a rampa)', async () => {
    await p.getByRole('tab', { name: 'Receitas' }).click();
    await inserir([['Produto', 'Brita'], ['Unid', 't'], ['Quantidade', '400000'], ['Preço', '65']]);
    await p.locator('.estudo-total', { hasText: '26.000.000,00' }).waitFor();
  });
  await passo('OpEx: fixo R$ 6,2 mi/ano e variável R$ 14,50/t', async () => {
    await p.getByRole('tab', { name: 'OpEx' }).click();
    await inserir([['Descrição', 'Custos fixos de operação'], ['Quantidade', '1'], ['Preço', '6200000']]);
    await inserir([['Descrição', 'Custos variáveis'], ['Fixo / Variável', 'variavel'], ['Unid', 'R$/t'], ['Quantidade', '400000'], ['Preço', '14,5']]);
    await p.locator('.estudo-total', { hasText: '12.000.000,00' }).waitFor();
    await p.screenshot({ path: `${S}/shots/60-viab-opex.png` });
  });
  await passo('indicadores iguais ao modelo: VPL R$ 28,8 mi, TIR 18,7%, payback ano 7, ciclo de vida R$ 286 mi', async () => {
    const esperado = { VPL: 'R$ 28,8 mi', TIR: '18,7% a.a.', Payback: 'ano 7', CapEx: 'R$ 48,0 mi', 'OpEx anual': 'R$ 12,0 mi', 'Custo do ciclo de vida': 'R$ 286 mi' };
    for (const [k, v] of Object.entries(esperado)) { const x = await kpi(k); if (x !== v) throw new Error(`${k}: ${x} (esperado ${v})`); }
  });
  await passo('incentivo fiscal sobre o IR: liga, muda VPL e TIR, mostra com × sem, marca os anos e desliga de volta ao modelo', async () => {
    await p.getByRole('tab', { name: 'Premissas' }).click();
    await p.getByText(/Marque a caixa para considerar um incentivo fiscal/).waitFor();
    await p.getByLabel('Incentivo fiscal sobre o IR', { exact: true }).check(); await p.waitForTimeout(700);
    // 75% sobre a parcela de 25 p.p. dos 34% = alíquota de 15,25%, por 10 anos a partir do 1º ano de operação (anos 3 a 12)
    await p.getByText(/nos anos 3 a 12/).waitFor();
    await p.getByText('15,25%').first().waitFor();
    const v = await kpi('VPL'); if (!/R\$ 36,5 mi/.test(v)) throw new Error('VPL com incentivo: ' + v);
    const tir = await kpi('TIR'); if (!/21,1%/.test(tir)) throw new Error('TIR com incentivo: ' + tir);
    await p.locator('section.estudo-bloco', { has: p.getByRole('heading', { name: 'Incentivo fiscal sobre o IR' }) }).screenshot({ path: `${S}/shots/86-incentivo-premissas.png` });
    // mudar o início para um ano do projeto
    await p.getByLabel('Início do incentivo').selectOption('ano');
    await campo('Ano do projeto em que começa', '6'); await campo('Duração (anos)', '3');
    await p.getByText(/nos anos 6 a 8/).waitFor();
    await campo('Ano do projeto em que começa', '3'); await campo('Duração (anos)', '10');
    await p.getByLabel('Início do incentivo').selectOption('operacao');
    await p.getByText(/nos anos 3 a 12/).waitFor();
    await p.getByRole('tab', { name: 'Resultados' }).click();
    const card = p.locator('section.estudo-bloco', { has: p.getByRole('heading', { name: /Incentivo fiscal sobre o IR/ }) });
    await card.getByText('R$ 28,82 mi').first().waitFor(); await card.getByText('R$ 36,47 mi').first().waitFor();
    await card.getByText(/\+ R\$ 7,65 mi/).waitFor(); await card.getByText('18,7%', { exact: true }).waitFor(); await card.getByText('21,1%', { exact: true }).waitFor();
    { const t = (await card.innerText()).replace(/\s+/g, ' '); if (!/IR \+ CSLL pago no horizonte R\$ 76,13 mi R\$ 60,40 mi [−-] R\$ 15,73 mi/.test(t)) throw new Error('linha do IR: ' + t.slice(0, 700)); }
    if (await p.locator('.estudo-fluxo tbody tr.inc').count() !== 10) throw new Error('anos com incentivo: ' + await p.locator('.estudo-fluxo tbody tr.inc').count());
    await card.screenshot({ path: `${S}/shots/86-incentivo-resultados.png` });
    await p.locator('section.estudo-bloco', { has: p.locator('table.estudo-fluxo') }).screenshot({ path: `${S}/shots/86-incentivo-fluxo.png` });
    // desligar: o estudo volta ao modelo (VPL R$ 28,8 mi) e a coluna de alíquota some
    await card.getByLabel('Considerar o incentivo no cálculo').uncheck(); await p.waitForTimeout(700);
    const v2 = await kpi('VPL'); if (!/R\$ 28,8 mi/.test(v2)) throw new Error('VPL desligado: ' + v2);
    if (await p.locator('.estudo-fluxo tbody tr.inc').count() !== 0) throw new Error('linhas de incentivo com o benefício desligado');
    if (await p.locator('.estudo-fluxo th', { hasText: 'Alíq. IR' }).count() !== 0) throw new Error('coluna de alíquota deveria sumir');
    await card.getByText('R$ 28,82 mi').first().waitFor();        // o card continua mostrando o que o incentivo valeria
  });
  await passo('parada de manutenção recorrente: lança com prévia, mede os dois tratamentos, edita para despesa, marca o fluxo e exclui', async () => {
    await p.getByRole('tab', { name: 'CapEx' }).click();
    await p.getByRole('button', { name: 'Recorrente', exact: true }).click();
    await campo('Descrição', 'Parada geral da planta'); await campo('Valor por parada (R$)', '3000000'); await campo('Primeiro ano', '5'); await campo('A cada (anos)', '2');
    await p.getByText(/9 paradas nos anos 5, 7, 9, 11, 13, 15, 17, 19, 21/).waitFor();
    await p.getByText(/R\$ 27,00 mi no total/).waitFor();
    await p.getByRole('button', { name: 'Adicionar parada recorrente' }).click(); await p.waitForTimeout(700);
    const lin = p.locator('tr', { hasText: 'Parada geral da planta' });
    await lin.getByText('a cada 2 anos').waitFor(); await lin.getByText('anos 5 a 21 · 9 paradas').waitFor(); await lin.getByText('27.000.000,00').waitFor();
    const v1 = await kpi('VPL'); if (!/R\$ 21,6 mi/.test(v1)) throw new Error('VPL com parada (CapEx): ' + v1);
    await p.getByRole('tab', { name: 'Resultados' }).click();
    const card = p.locator('section.estudo-bloco', { has: p.getByRole('heading', { name: /^Paradas de manutenção/ }) });
    { const t = (await card.innerText()).replace(/\s+/g, ' ');
      for (const x of ['R$ 28,82 mi', 'R$ 21,63 mi', 'R$ 23,01 mi', 'R$ 312,68 mi', 'R$ 69,50 mi', 'R$ 66,95 mi', '− R$ 7,19 mi', '− R$ 5,81 mi', 'em uso']) if (!t.includes(x)) throw new Error('card das paradas sem "' + x + '": ' + t.slice(0, 900)); }
    if (await p.locator('.estudo-fluxo tbody tr.par').count() !== 9) throw new Error('anos de parada no fluxo: ' + await p.locator('.estudo-fluxo tbody tr.par').count());
    await card.screenshot({ path: `${S}/shots/87-paradas-resultados.png` });
    // editar: passa a despesa do ano
    await p.getByRole('tab', { name: 'CapEx' }).click();
    await p.locator('tr', { hasText: 'Parada geral da planta' }).getByRole('button', { name: 'Editar' }).click();
    await p.locator('section.estudo-bloco', { has: p.getByRole('heading', { name: 'Reinvestimentos ao longo da vida' }) }).screenshot({ path: `${S}/shots/87-paradas-capex.png` });
    await p.getByLabel('Tratamento').selectOption('despesa');
    await p.getByRole('button', { name: 'Salvar parada' }).click(); await p.waitForTimeout(700);
    await p.locator('tr', { hasText: 'Parada geral da planta' }).getByText('Despesa do ano').waitFor();
    const v2 = await kpi('VPL'); if (!/R\$ 23,0 mi/.test(v2)) throw new Error('VPL com parada (despesa): ' + v2);
    await p.getByRole('tab', { name: 'Resultados' }).click();
    await p.getByText(/Paradas de manutenção \(despesa\): R\$\s1,35 mi por ano em média/).waitFor();     // R$ 27 mi ÷ 20 anos de operação, fora do custo industrial
    const opex = await kpi('OpEx anual'); if (!/R\$ 12,0 mi/.test(opex)) throw new Error('OpEx de ano cheio mudou com a parada: ' + opex);
    // excluir: volta ao modelo
    await p.getByRole('tab', { name: 'CapEx' }).click();
    await p.locator('tr', { hasText: 'Parada geral da planta' }).getByRole('button', { name: 'Excluir' }).click(); await p.waitForTimeout(700);
    await p.getByText('Nenhum reinvestimento previsto.').waitFor();
    const v3 = await kpi('VPL'); if (!/R\$ 28,8 mi/.test(v3)) throw new Error('VPL depois de excluir: ' + v3);
  });
  await passo('resultados: gráfico do fluxo, tornado (preço primeiro) e tabela ano a ano', async () => {
    await p.getByRole('tab', { name: 'Resultados' }).click();
    await p.getByRole('img', { name: 'Fluxo de caixa por ano e acumulado' }).waitFor();
    const primeiro = await p.getByRole('img', { name: 'Sensibilidade do VPL (tornado)' }).locator('text.nome-sens').first().textContent();
    if (!primeiro.startsWith('Preço do produto')) throw new Error('tornado: ' + primeiro);
    if (await p.locator('.estudo-fluxo tbody tr').count() !== 22) throw new Error('tabela com ' + await p.locator('.estudo-fluxo tbody tr').count() + ' anos');
    await p.screenshot({ path: `${S}/shots/61-viab-resultados.png`, fullPage: true });
  });
  await passo('risco: cenários e segunda alternativa comparada', async () => {
    await p.getByRole('tab', { name: 'Risco e cenários' }).click();
    const cards = (await p.locator('.estudo-cenario').allInnerTexts()).map(x => x.replace(/\s+/g, ' '));
    if (cards.length !== 3 || !cards[1].includes('R$ 28,8 mi')) throw new Error('cenários: ' + cards.join(' | '));
    await p.getByRole('navigation', { name: 'Navegação' }).getByRole('link', { name: 'Carteira de Investimentos' }).click();
    await p.getByRole('button', { name: 'Novo estudo' }).click();
    await p.getByLabel('Nome da alternativa').fill('Reformar atual');
    await p.getByRole('button', { name: 'Criar estudo' }).click();
    await p.locator('.px-cab', { hasText: 'Reformar atual' }).waitFor();
    await p.getByRole('tab', { name: 'Risco e cenários' }).click();
    await p.locator('table th', { hasText: 'Britagem nova' }).waitFor();
  });
  await passo('lista de estudos com VPL e Excel do estudo', async () => {
    await p.getByRole('navigation', { name: 'Navegação' }).getByRole('link', { name: 'Carteira de Investimentos' }).click();
    // o menu Carteira de Investimentos: o estudo aparece no ranking com VPL e índice de lucratividade (VPL ÷ VP do CapEx)
    const linha = p.locator('.ct-rk tbody tr', { hasText: 'Britagem nova' });
    await linha.getByText('28,8', { exact: true }).waitFor();
    await linha.getByText('0,71', { exact: true }).waitFor();
    await linha.getByRole('button', { name: 'Abrir Britagem nova' }).click();
    await p.getByRole('tab', { name: 'Relatório' }).click();
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportar Excel' }).click()]);
    if (dl.suggestedFilename() !== 'Viabilidade_Britagem nova.xlsx') throw new Error('arquivo: ' + dl.suggestedFilename());
    const arq = `${S}/viab.xlsx`; await dl.saveAs(arq);
    const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(arq);
    const abas = wb.worksheets.map(w => w.name).join('|');
    if (abas !== 'Resumo|Premissas|CapEx|OpEx|Receitas|Fluxo de caixa|Sensibilidade') throw new Error('abas: ' + abas);
    const vpl = wb.getWorksheet('Resumo').getCell('B5').value;
    if (Math.abs(vpl / 1e6 - 28.8) > 0.05) throw new Error('VPL no Excel: ' + vpl);
  });
  await b.close();
})();
