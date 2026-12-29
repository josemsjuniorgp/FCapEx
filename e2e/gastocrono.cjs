// Escalation com a data do gasto vinda do Cronograma: a linha do Mapa herda a data da atividade ligada à sua Área
// (início, meio ou fim), a data da própria linha manda sobre a do Cronograma, e a revisão emitida congela as datas.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1700, height: 1000 }, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(15000); U.monitorar(p); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 900)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };

  // ---- Cronograma
  const linhasC = () => p.locator('table.cg tbody tr');
  const linhaC = cod => linhasC().filter({ has: p.locator('td.cod', { hasText: new RegExp('^' + cod.replace('.', '\\.') + '$') }) });
  const selecionar = async cod => { await linhaC(cod).locator('td.cod').click(); };
  const novaAtividade = async (nome, dur) => {
    const antes = await linhasC().count();
    await p.getByRole('button', { name: '+ Atividade', exact: true }).click();
    for (let i = 0; i < 30 && await linhasC().count() === antes; i++) await p.waitForTimeout(100);
    const sel = p.locator('table.cg tbody tr.sel');
    const n = sel.locator('td.nome input'); await n.fill(nome); await n.press('Enter'); await p.waitForTimeout(250);
    const d = sel.locator('td.in-c input[aria-label="Duração em dias"]'); await d.fill(String(dur)); await d.press('Enter'); await p.waitForTimeout(250);
  };
  const editarC = async cod => { await linhaC(cod).getByRole('button', { name: /^Editar/ }).click(); await p.getByRole('dialog').waitFor(); };
  const salvarDialogo = async () => { await p.getByRole('dialog').getByRole('button', { name: 'Salvar', exact: true }).click(); await p.getByRole('dialog').waitFor({ state: 'detached' }); await p.waitForTimeout(300); };

  // ---- Mapa
  let cab;
  const lerCab = async () => { cab = (await p.locator('table.grid thead tr.h th').allInnerTexts()).map(x => x.replace(/fx$/, '').trim()); };
  const linha = (n = 0) => p.locator('table.grid tbody tr').nth(n);
  const celula = (h, n = 0) => linha(n).locator('td').nth(cab.indexOf(h));
  const escrever = async (h, v, n = 0) => { const i = celula(h, n).locator('input, textarea'); await i.fill(v); await i.press('Enter'); await p.waitForTimeout(300); };
  const num = t => Number(t.replace(/\./g, '').replace(',', '.'));
  const valor = async (h, n = 0) => num((await celula(h, n).innerText()).trim());
  const dia = (partida, d) => new Date(Date.UTC(...partida.split('-').map((x, i) => i === 1 ? Number(x) - 1 : Number(x))) + d * 86400000).toISOString().slice(0, 10);
  const esperado = (total, base, gasto) => total * (Math.pow(1.05, (Date.parse(gasto) - Date.parse(base)) / 86400000 / 365.25) - 1);
  const confere = (rot, obtido, esp) => { if (Math.abs(obtido - esp) > 0.011) throw new Error(`${rot}: obtido ${obtido}, esperado ${esp.toFixed(2)}`); };
  let urlPx;
  const abrirDados = async () => { if (!await p.getByLabel('Data-base padrão do Mapa').isVisible()) await p.getByRole('button', { name: 'Dados do Mapa' }).click(); await p.getByLabel('Data-base padrão do Mapa').waitFor(); };

  await passo('conta, empresa, cliente, projeto e taxa de escalation', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(`gcr${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Gasto Cronograma'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente G'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Planta G'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Planta G' }).waitFor();
    await U.aba(p, 'Escalation');
    await p.getByRole('button', { name: 'Nova taxa' }).click();
    const nova = p.getByRole('region', { name: 'Nova taxa de escalation' });
    await nova.getByLabel('Nome da taxa').fill('Civil 5%'); await nova.getByLabel('Taxa ao ano (%)').fill('5');
    await nova.getByRole('button', { name: 'Criar taxa' }).click();
    await p.getByText('Civil 5% criada.').waitFor();
    await p.waitForTimeout(800);
  });

  await passo('Mapa com duas Áreas (Obras civis e Montagem), as duas com escalation e datas padrão do Mapa', async () => {
    await U.capex(p); await p.getByRole('button', { name: 'Novo Mapa de Preços' }).click();
    await p.getByPlaceholder('Ex.: A1-1000-G-PB-0001').fill('PX-GC-01'); await p.getByPlaceholder('Ex.: Estimativa classe 3').fill('Gasto pelo Cronograma');
    await p.getByRole('button', { name: 'Criar Mapa' }).click(); await p.locator('.px-cab', { hasText: 'PX-GC-01' }).waitFor();
    urlPx = p.url().split('?')[0];
    for (let i = 0; i < 2; i++) { await p.getByRole('button', { name: 'Inserir item' }).click(); await linha(i).waitFor(); }
    await lerCab();
    const preencher = async (n, area, desc, preco) => {
      await escrever('Área', area, n); await escrever('Descrição', desc, n); await escrever('Quantidade', '1', n);
      for (const [h, v] of [['Tipo de Trabalho', 'M'], ['Natureza', 'N'], ['Moeda', 'BRL']]) { await celula(h, n).locator('select').selectOption(v); await p.waitForTimeout(250); }
      await escrever('Preço unit.', preco, n);
      await celula('Taxa de escalation', n).locator('select').selectOption({ label: 'Civil 5% (5,00% a.a.)' }); await p.waitForTimeout(300);
      await linha(n).getByText('OK', { exact: true }).waitFor();
    };
    await preencher(0, 'Obras civis', 'Concreto', '1000');
    await preencher(1, 'Montagem', 'Estrutura metálica', '3000');
    await abrirDados();
    await p.getByLabel('Data-base padrão do Mapa').fill('2026-01-01'); await p.getByText('Data-base salva.').waitFor();
    await p.getByLabel('Data do gasto padrão do Mapa').fill('2030-01-01'); await p.getByText('Data do gasto salva.').waitFor();
  });

  let totais;
  await passo('sem a opção do Cronograma, as duas linhas usam a data padrão do Mapa (01/01/2030)', async () => {
    totais = [await valor('Total geral (R$)', 0), await valor('Total geral (R$)', 1)];
    confere('escalation da linha 1', await valor('Escalation (R$)', 0), esperado(totais[0], '2026-01-01', '2030-01-01'));
    confere('escalation da linha 2', await valor('Escalation (R$)', 1), esperado(totais[1], '2026-01-01', '2030-01-01'));
  });

  await passo('Cronograma: partida em 01/03/2027, Fundações (100 dias → Obras civis) e Montagem (200 dias, depois das Fundações)', async () => {
    await U.aba(p, 'Cronograma');
    await p.getByRole('button', { name: 'Começar com uma EAP inicial' }).click();
    await linhaC('5').waitFor();
    const d = p.getByLabel('Data de partida'); await d.fill('2027-03-01'); await d.blur(); await p.getByText('Data de partida salva.').waitFor();
    await selecionar('3'); await novaAtividade('Fundações', 100);
    await selecionar('4'); await novaAtividade('Montagem eletromecânica', 200);
    await editarC('4.1');
    await p.getByRole('button', { name: '+ Predecessora' }).click();
    await p.getByRole('dialog').locator('select[aria-label="Atividade anterior"]').last().selectOption({ label: '3.1 Fundações' });
    await p.getByLabel('Custo vem de uma área do Mapa').check();
    await p.getByLabel('Área do Mapa', { exact: true }).selectOption('Montagem');
    await p.getByLabel('Parte da Área (%)').fill('100');
    await salvarDialogo();
    await editarC('3.1');
    await p.getByLabel('Custo vem de uma área do Mapa').check();
    await p.getByLabel('Área do Mapa', { exact: true }).selectOption('Obras civis');
    await p.getByLabel('Parte da Área (%)').fill('100');
    await salvarDialogo();
    await p.getByText('100% do CapEx dos Mapas ✓').waitFor();
  });

  await passo('Dados do Mapa: ligar a data do gasto ao Cronograma (meio da atividade)', async () => {
    await p.goto(urlPx); await lerCabAposCarregar();
    await abrirDados();
    await p.getByLabel('Data do gasto pelo Cronograma').selectOption('meio');
    await p.getByText('Opção do Cronograma salva.').waitFor();
    await p.getByTestId('cronograma-areas').getByText(/2 Áreas têm data vinda do Cronograma/).waitFor();
    await p.getByLabel('Data do gasto pelo Cronograma').scrollIntoViewIfNeeded();
    await p.screenshot({ path: `${S}/shots/gasto-cronograma-dados.png` });
  });
  async function lerCabAposCarregar() { await linha(0).waitFor(); await lerCab(); await p.waitForTimeout(500); }

  // Fundações: dias 0–100, meio = 50 → 2027-04-20. Montagem: dias 100–300, meio = 200 → 2027-09-17.
  const dataObras = dia('2027-03-01', 50), dataMontagem = dia('2027-03-01', 200);
  await passo('cada linha herda a data da atividade da sua Área (meio): escalation recalculado', async () => {
    confere('linha 1 (Obras civis)', await valor('Escalation (R$)', 0), esperado(totais[0], '2026-01-01', dataObras));
    confere('linha 2 (Montagem)', await valor('Escalation (R$)', 1), esperado(totais[1], '2026-01-01', dataMontagem));
    const dica = await celula('Data do gasto', 0).locator('input[type=date]').getAttribute('title');
    if (!/Cronograma para a Área Obras civis/.test(dica || '')) throw new Error('dica da data: ' + dica);
    // a célula mostra a data herdada (em destaque), mas ela não é gravada na linha: a ficha continua em branco
    const mostrada = await celula('Data do gasto', 0).locator('input[type=date]').inputValue();
    if (mostrada !== dataObras) throw new Error(`a célula deveria mostrar a data do Cronograma (${dataObras}): ${mostrada}`);
    if (!/do-crono/.test(await celula('Data do gasto', 0).getAttribute('class') || '')) throw new Error('a célula herdada deveria ter o destaque do Cronograma');
    await p.getByRole('button', { name: 'Dados do Mapa' }).click();                      // fecha o painel para ver a grade inteira
    await celula('Total com escalation (R$)', 0).scrollIntoViewIfNeeded();
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${S}/shots/gasto-cronograma-grade.png` });
  });

  await passo('ficha da linha explica de onde vem a data', async () => {
    await celula('Total geral (R$)', 0).dblclick();
    const f = p.getByRole('dialog', { name: /^Linha 1/ }); await f.waitFor();
    await f.getByTestId('gasto-do-cronograma').getByText(/Cronograma para a Área Obras civis/).waitFor();
    if (await f.locator('input[aria-label="Data do gasto"]').inputValue() !== '') throw new Error('a ficha deveria mostrar a data própria da linha (em branco)');
    await f.getByRole('button', { name: 'Cancelar' }).click();
  });

  await passo('a data própria da linha vale mais que a do Cronograma', async () => {
    await celula('Data do gasto', 0).locator('input[type=date]').fill('2029-01-01'); await p.waitForTimeout(500);
    confere('linha 1 com data própria', await valor('Escalation (R$)', 0), esperado(totais[0], '2026-01-01', '2029-01-01'));
    confere('linha 2 continua no Cronograma', await valor('Escalation (R$)', 1), esperado(totais[1], '2026-01-01', dataMontagem));
    await celula('Data do gasto', 0).locator('input[type=date]').fill(''); await p.waitForTimeout(500);
    confere('linha 1 volta ao Cronograma', await valor('Escalation (R$)', 0), esperado(totais[0], '2026-01-01', dataObras));
  });

  await passo('trocar para o início da atividade muda as datas', async () => {
    await abrirDados();
    await p.getByLabel('Data do gasto pelo Cronograma').selectOption('inicio');
    await p.getByText('Opção do Cronograma salva.').waitFor();
    await p.waitForTimeout(500);
    confere('linha 1 no início', await valor('Escalation (R$)', 0), esperado(totais[0], '2026-01-01', '2027-03-01'));
    confere('linha 2 no início', await valor('Escalation (R$)', 1), esperado(totais[1], '2026-01-01', dia('2027-03-01', 100)));
    await abrirDados();
    await p.getByLabel('Data do gasto pelo Cronograma').selectOption('meio');
    await p.getByText('Opção do Cronograma salva.').waitFor();
    await p.waitForTimeout(500);
  });

  await passo('exportar para Excel funciona com datas do Cronograma', async () => {
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /Exportar/ }).first().click()]);
    await dl.saveAs(`${S}/gastocrono.xlsx`);
  });

  let escRev0;
  await passo('emitir a revisão congela as datas do Cronograma', async () => {
    escRev0 = [await valor('Escalation (R$)', 0), await valor('Escalation (R$)', 1)];
    await p.getByRole('button', { name: 'Emitir nova revisão' }).click();
    await p.getByRole('button', { name: 'Emitir Rev 0' }).click();
    await p.locator('.px-cab', { hasText: 'PX-GC-01' }).filter({ hasText: 'Rev 1' }).waitFor();
  });

  await passo('mudar o Cronograma (Fundações de 100 para 300 dias) muda a Rev 1 mas não a Rev 0 emitida', async () => {
    await U.aba(p, 'Cronograma');
    await linhaC('3.1').locator('td.in-c input[aria-label="Duração em dias"]').fill('300');
    await linhaC('3.1').locator('td.in-c input[aria-label="Duração em dias"]').press('Enter'); await U.assentar(p);
    await p.goto(urlPx); await lerCabAposCarregar();
    confere('Rev 1: linha 1 acompanha o Cronograma novo (meio = 150 dias)', await valor('Escalation (R$)', 0), esperado(totais[0], '2026-01-01', dia('2027-03-01', 150)));
    await p.goto(urlPx + '?rev=0'); await lerCabAposCarregar();
    confere('Rev 0: linha 1 igual à da emissão', await valor('Escalation (R$)', 0), escRev0[0]);
    confere('Rev 0: linha 2 igual à da emissão', await valor('Escalation (R$)', 1), escRev0[1]);
    await p.screenshot({ path: `${S}/shots/gasto-cronograma-rev0.png` });
  });

  await b.close();
  console.log('Roteiro gastocrono concluído.');
})();
