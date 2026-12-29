// OpEx por grupo e área: montador de mão de obra, colunas "Grupo de custo" e "Área" nas linhas e quadro de custo por tonelada nos Resultados do estudo.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1100 }, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(15000); U.monitorar(p); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 900)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  const linhaCargo = i => p.locator('table.t').filter({ has: p.getByText('Pos./turno') }).locator('tbody tr').nth(i);
  const campo = async (el, v) => { await el.fill(v); await el.press('Enter'); await p.waitForTimeout(450); };
  const cargo = async (i, d) => {
    await p.getByRole('button', { name: '+ Cargo' }).click(); await p.waitForTimeout(450);
    const r = linhaCargo(i);
    await campo(r.getByLabel('Função', { exact: true }), d.funcao);
    await r.locator('select').nth(0).selectOption(d.vinculo); await p.waitForTimeout(450);
    await campo(r.getByLabel('Área', { exact: true }), d.area);
    await r.locator('select').nth(1).selectOption(d.regime); await p.waitForTimeout(450);
    await campo(r.locator('input[aria-label^="Posições"]'), String(d.pos));
    if (d.regime === 'turno' && d.turnos) await campo(r.locator('input[aria-label^="Turnos"]'), String(d.turnos));
    await campo(r.locator('input[aria-label^="Salário"]'), String(d.sal));
  };
  const kpi = async rot => (await p.locator('.estudo-kpi').filter({ has: p.locator('small', { hasText: new RegExp('^' + rot) }) }).first().locator('b').innerText()).replace(/\s/g, ' ');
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
    await p.getByLabel('E-mail').fill(`cus${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Custo'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente C'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Planta Custo'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Planta Custo' }).waitFor();
  });
  await passo('menu "Novo orçamento de OpEx": mão de obra, frota e energia são montadores', async () => {
    await U.aba(p, 'OpEx');
    await p.getByRole('button', { name: 'Novo orçamento de OpEx' }).click();
    for (const n of [/Frota e equipamentos/, /Energia elétrica/, /Mão de obra/])
      if ((await p.getByRole('menuitem', { name: n }).getAttribute('aria-disabled')) === 'true') throw new Error('montador desabilitado: ' + n);
    await p.getByRole('menuitem', { name: /Mão de obra/ }).click();
    await p.getByLabel('Nome do orçamento de OpEx').waitFor().catch(() => {});
    await p.getByRole('button', { name: 'Criar orçamento' }).click();
    await p.getByRole('heading', { name: 'Mão de obra da operação' }).waitFor();
    await p.getByText('Nenhum cargo ainda.').first().waitFor();
  });
  await passo('cargos: efetivo com cobertura (turno) e sem (administrativo); custo com encargos', async () => {
    await cargo(0, { funcao: 'Gerente de planta', vinculo: 'proprio', area: 'Planta', regime: 'adm', pos: 1, sal: 10000 });
    await cargo(1, { funcao: 'Operador de forno', vinculo: 'proprio', area: 'Planta', regime: 'turno', pos: 3, turnos: 4, sal: 4000 });
    await cargo(2, { funcao: 'Motorista de caminhão', vinculo: 'terceiro', area: 'Mina', regime: 'turno', pos: 10, turnos: 4, sal: 2500 });
    // 1 + ceil(12 × 1,1333) = 14 + ceil(40 × 1,1333) = 46  →  61 pessoas
    // 10.000×2,4×12 = 288.000 · 14×4.000×2,4×12 = 1.612.800 · 46×2.500×3,2×12 = 4.416.000  →  6.316.800
    const ef = await kpi('Efetivo total'); if (ef !== '61') throw new Error('efetivo: ' + ef);
    const custo = await kpi('Custo anual'); if (!/R\$ 6,32 mi/.test(custo)) throw new Error('custo: ' + custo);
    if (!(await linhaCargo(1).innerText()).includes('14')) throw new Error('efetivo do operador de forno');
    await linhaCargo(1).locator('td').nth(9).getByText('1.612.800').waitFor();
    await linhaCargo(2).locator('td').nth(9).getByText('4.416.000').waitFor();
    await p.getByText('Mão de obra própria', { exact: true }).first().waitFor();
    await p.screenshot({ path: `${S}/shots/80-montador-mo.png`, fullPage: true });
  });
  await passo('a lista mostra cargos, pessoas e o custo; as linhas geradas entram no orçamento', async () => {
    await p.getByRole('button', { name: /Orçamentos de OpEx/ }).first().click();
    const card = p.locator('.px-card', { hasText: 'Mão de obra da operação' });
    await card.getByText('R$ 6.316.800,00 / ano').waitFor();
    await card.getByText('3 cargos · 61 pessoas').waitFor();
    await card.getByText(/Próprio R\$\s1,90 mi · Terceiro R\$\s4,42 mi/).waitFor();
    await card.getByText('montador').first().waitFor();
  });
  await passo('orçamento livre com grupo e área nas linhas (sugestões da lista)', async () => {
    await p.getByRole('button', { name: 'Novo orçamento de OpEx' }).click(); await p.getByRole('menuitem', { name: /Em branco/ }).click();
    await p.getByLabel('Nome do orçamento de OpEx').fill('Energia e insumos'); await p.getByRole('button', { name: 'Criar orçamento' }).click();
    await p.getByRole('heading', { name: 'Energia e insumos' }).waitFor();
    await inserir([['Descrição', 'Energia de processo'], ['Grupo de custo', 'Energia elétrica'], ['Área', 'Processo principal'], ['Fixo / Variável', 'variavel'], ['Quantidade', '1000'], ['Preço', '50']]);
    await p.locator('.estudo-total', { hasText: /Variável R\$ 50\.000,00/ }).waitFor();
    const lin = p.locator('.estudo-tab tbody tr:not(.estudo-total)').first();
    if ((await lin.getByLabel('Grupo de custo').inputValue()) !== 'Energia elétrica') throw new Error('grupo não ficou');
    if ((await lin.getByLabel('Área', { exact: true }).inputValue()) !== 'Processo principal') throw new Error('área não ficou');
    const opcoes = await p.locator('datalist option').evaluateAll(os => os.map(o => o.value));
    if (!opcoes.includes('Mão de obra própria') || !opcoes.includes('Expedição e logística')) throw new Error('sugestões: ' + opcoes.slice(0, 5));
    await p.reload(); await p.getByRole('heading', { name: 'Energia e insumos' }).waitFor();
    if ((await p.locator('.estudo-tab tbody tr:not(.estudo-total)').first().getByLabel('Grupo de custo').inputValue()) !== 'Energia elétrica') throw new Error('grupo não persistiu');
  });
  await passo('quadro de custo por tonelada nos Resultados do estudo', async () => {
    await p.getByRole('tab', { name: 'Modelo de Negócio' }).click();
    await p.getByRole('button', { name: 'Novo estudo' }).click(); await p.getByLabel('Nome da alternativa').fill('Estudo de custo');
    await p.getByRole('button', { name: 'Criar estudo' }).click(); await p.locator('.px-cab', { hasText: 'Estudo de custo' }).waitFor();
    await p.getByRole('tab', { name: 'Resultados' }).click();
    await p.getByRole('heading', { name: /Custo por t/ }).waitFor();
    await p.getByText('Informe a produção de referência').waitFor();                 // ainda sem produção: só os totais anuais
    await campo(p.getByLabel('Produção de referência'), '100000');
    // industrial = 6.316.800 (mão de obra) + 50.000 (energia) = 6.366.800  →  R$ 63,67/t
    await p.locator('.estudo-kpi', { hasText: 'Custo industrial' }).getByText('R$ 63,67/t').waitFor();
    await p.locator('.estudo-kpi', { hasText: 'Custo fixo' }).getByText('99,2%').waitFor();
    await p.locator('.estudo-kpi', { hasText: 'Custo variável' }).getByText('0,8%').waitFor();
    const tab = p.locator('table.t').filter({ has: p.getByText('Grupo de custo') }).first();
    await tab.locator('tr', { hasText: 'Mão de obra própria' }).getByText('montador de mão de obra').waitFor();
    await tab.locator('tr', { hasText: 'Mão de obra terceirizada' }).getByText('4,42').first().waitFor();
    await tab.locator('tr', { hasText: 'Energia elétrica' }).getByText('0,05').first().waitFor();
    const area = p.locator('table.t').filter({ has: p.getByText('Fixo (R$ mi)') });
    await area.locator('tr', { hasText: 'Planta' }).getByText('1,90').first().waitFor();
    await area.locator('tr', { hasText: 'Mina' }).getByText('4,42').first().waitFor();
    await area.locator('tr', { hasText: 'Processo principal' }).getByText('0,05').first().waitFor();
    await p.screenshot({ path: `${S}/shots/81-quadro-custo.png`, fullPage: true });
  });
  await passo('a produção de referência fica salva no estudo', async () => {
    await p.reload(); await p.getByRole('tab', { name: 'Resultados' }).click();
    if ((await p.getByLabel('Produção de referência').inputValue()) !== '100.000') throw new Error('produção: ' + await p.getByLabel('Produção de referência').inputValue());
    await p.locator('.estudo-kpi', { hasText: 'Custo industrial' }).getByText('R$ 63,67/t').waitFor();
  });
  await passo('excluir um cargo recalcula o efetivo, o custo e as linhas geradas', async () => {
    await U.aba(p, 'OpEx');
    await p.locator('.px-card', { hasText: 'Mão de obra da operação' }).getByRole('button', { name: 'Abrir' }).click();
    await p.getByRole('heading', { name: 'Mão de obra da operação' }).waitFor();
    await linhaCargo(0).getByRole('button', { name: 'Excluir' }).click(); await U.assentar(p);
    const ef = await kpi('Efetivo total'); if (ef !== '60') throw new Error('efetivo: ' + ef);
    const custo = await kpi('Custo anual'); if (!/R\$ 6,03 mi/.test(custo)) throw new Error('custo: ' + custo);
    await p.getByRole('button', { name: /Orçamentos de OpEx/ }).first().click();
    await p.locator('.px-card', { hasText: 'Mão de obra da operação' }).getByText('R$ 6.028.800,00 / ano').waitFor();
  });
  await b.close();
})();
