// Escalation (reajuste de preços no tempo): cadastrar taxas ao ano (padrão da empresa e projeto), escolher a taxa na linha do Mapa,
// datas da linha e datas padrão do Mapa, valores separados do custo-base (Total com escalation), ficha, desfazer,
// revisão emitida levando as escolhas e cópia item a item.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 800)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  const cartao = nome => p.locator('section.bdi-card', { has: p.getByLabel('Nome da taxa').and(p.locator(`[value="${nome}"]`)) });
  const nova = p.getByRole('region', { name: 'Nova taxa de escalation' });

  await passo('conta, empresa, cliente e projeto', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(`esc${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Escalation'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente E'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Projeto E'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Projeto E' }).waitFor();
  });

  await passo('padrão da empresa: aba Escalation vazia; taxa inválida não salva', async () => {
    await U.nav(p).getByRole('link', { name: 'Padrões da empresa' }).click();
    await p.getByRole('tab', { name: 'Escalation', exact: true }).click();
    await p.getByText('Nenhuma taxa de escalation cadastrada.').waitFor();
    await p.getByRole('button', { name: 'Nova taxa' }).click();
    await nova.getByLabel('Nome da taxa').fill('Obras civis');
    await nova.getByLabel('Taxa ao ano (%)').fill('600');
    if (!await nova.getByRole('button', { name: 'Criar taxa' }).isDisabled()) throw new Error('taxa de 600% deveria bloquear');
    await nova.getByText(/entre −50% e 499%/).waitFor();
  });

  await passo('padrão da empresa: criar duas taxas e ver o exemplo', async () => {
    await nova.getByLabel('Taxa ao ano (%)').fill('5');
    await nova.getByText(/110\.250,00/).waitFor();                                        // 100.000 × 1,05²
    await nova.getByRole('button', { name: 'Criar taxa' }).click();
    await p.getByText('Obras civis criada.').waitFor();
    await p.getByRole('button', { name: 'Nova taxa' }).click();
    await nova.getByLabel('Nome da taxa').fill('Equipamentos'); await nova.getByLabel('Taxa ao ano (%)').fill('8'); await nova.getByLabel('Observação da taxa').fill('INCC + câmbio');
    await nova.getByRole('button', { name: 'Criar taxa' }).click();
    await p.getByText('Equipamentos criada.').waitFor();
    await p.getByRole('button', { name: 'Nova taxa' }).click();
    await nova.getByLabel('Nome da taxa').fill('Equipamentos'); await nova.getByLabel('Taxa ao ano (%)').fill('1');
    await nova.getByRole('button', { name: 'Criar taxa' }).click();
    await p.getByText('Já existe uma taxa de escalation com esse nome.').waitFor();
    await nova.getByRole('button', { name: 'Cancelar' }).click();
    await p.screenshot({ path: `${S}/shots/escalation-padrao.png`, fullPage: true });
  });

  await passo('projeto novo recebe as taxas padrão de cópia', async () => {
    await U.nav(p).getByRole('link', { name: 'Projetos', exact: true }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Projeto F'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Projeto F' }).waitFor();
    await p.locator('.card', { hasText: 'Projeto F' }).getByRole('button', { name: 'Abrir projeto' }).click();
    await p.getByRole('tab', { name: 'Escalation', exact: true }).click();
    await p.getByLabel('Nome da taxa').and(p.locator('[value="Obras civis"]')).waitFor();
    await p.getByLabel('Nome da taxa').and(p.locator('[value="Equipamentos"]')).waitFor();
  });

  await passo('Projeto E: copiar do padrão só a taxa marcada', async () => {
    await U.nav(p).getByRole('link', { name: 'Projetos', exact: true }).click();
    await p.locator('.card', { hasText: 'Projeto E' }).getByRole('button', { name: 'Abrir projeto' }).click();
    await p.getByRole('tab', { name: 'Escalation', exact: true }).click();
    await p.getByText('Nenhuma taxa de escalation cadastrada.').waitFor();
    await p.getByRole('button', { name: 'Copiar de outro projeto…' }).click();
    const d = p.getByRole('dialog', { name: /Copiar para Projeto E/ });
    await d.getByLabel('Origem da cópia').selectOption({ label: 'Padrão da empresa' });
    await d.getByText('Obras civis (5,00% a.a.)').waitFor(); await d.getByText('Equipamentos (8,00% a.a.)').waitFor();
    await d.getByLabel('Marcar todos: Escalation').uncheck();
    await d.locator('li', { hasText: 'Obras civis' }).getByRole('checkbox').check();
    await d.getByRole('button', { name: 'Copiar 1 item' }).click();
    await p.getByText(/Dados copiados/).waitFor();
    await p.getByLabel('Nome da taxa').and(p.locator('[value="Obras civis"]')).waitFor();
    if (await p.getByLabel('Nome da taxa').and(p.locator('[value="Equipamentos"]')).count()) throw new Error('a taxa não marcada também foi copiada');
  });

  await passo('Projeto E: taxa própria "Civil 5%" e edição', async () => {
    await p.getByRole('button', { name: 'Nova taxa' }).click();
    await nova.getByLabel('Nome da taxa').fill('Civil 5%'); await nova.getByLabel('Taxa ao ano (%)').fill('5');
    await nova.getByRole('button', { name: 'Criar taxa' }).click();
    await p.getByText('Civil 5% criada.').waitFor();
    await p.waitForTimeout(800);                                                         // a tela recarrega os parâmetros depois de criar
    const c = cartao('Civil 5%');
    await c.getByLabel('Taxa ao ano (%)').fill('5,5');
    await c.getByRole('button', { name: 'Salvar' }).click();
    await p.getByText('Civil 5% salva.').waitFor();
    await p.waitForTimeout(800);                                                         // a tela recarrega os parâmetros depois de salvar
    await c.getByLabel('Taxa ao ano (%)').fill('5');
    await c.getByRole('button', { name: 'Salvar' }).click();
    await c.locator('.bdi-final').getByText('5,00%').waitFor();
    await p.waitForTimeout(800);
  });

  let cab;
  const lerCab = async () => { cab = (await p.locator('table.grid thead tr.h th').allInnerTexts()).map(x => x.replace(/fx$/, '').trim()); };
  const linha = (n = 0) => p.locator('table.grid tbody tr').nth(n);
  const celula = (h, n = 0) => linha(n).locator('td').nth(cab.indexOf(h));
  const escrever = async (h, v, n = 0) => { const i = celula(h, n).locator('input, textarea'); await i.fill(v); await i.press('Enter'); await p.waitForTimeout(300); };
  const data = async (h, v, n = 0) => { await celula(h, n).locator('input[type=date]').fill(v); await p.waitForTimeout(400); };

  await passo('Mapa novo tem as colunas de escalation; linha de R$ 1.101,93 com tributos', async () => {
    await U.capex(p); await p.getByRole('button', { name: 'Novo Mapa de Preços' }).click();
    await p.getByPlaceholder('Ex.: A1-1000-G-PB-0001').fill('PX-E-01'); await p.getByPlaceholder('Ex.: Estimativa classe 3').fill('Teste escalation');
    await p.getByRole('button', { name: 'Criar Mapa' }).click(); await p.locator('.px-cab', { hasText: 'PX-E-01' }).waitFor();
    await p.getByRole('button', { name: 'Inserir item' }).click(); await linha().waitFor(); await lerCab();
    for (const h of ['Taxa de escalation', 'Data-base do preço', 'Data do gasto', 'Escalation (R$)', 'Total com escalation (R$)'])
      if (!cab.includes(h)) throw new Error('falta a coluna ' + h + ': ' + cab.join('|'));
    await escrever('Descrição', 'Concreto estrutural'); await escrever('Quantidade', '10');
    await celula('Tipo de Trabalho').locator('select').selectOption('F'); await p.waitForTimeout(250);
    await celula('Natureza').locator('select').selectOption('N'); await p.waitForTimeout(250);
    await celula('Moeda').locator('select').selectOption('BRL'); await p.waitForTimeout(250);
    await escrever('Preço unit.', '100');
    await linha().getByText('OK', { exact: true }).waitFor();
    await celula('Total geral (R$)').getByText('1.101,93').waitFor();
    if (await p.locator('.kpi', { hasText: 'Total com Escalation (R$)' }).count()) throw new Error('o indicador de escalation não deveria aparecer sem escalation');
  });

  await passo('taxa sem datas: alerta, valores não mudam', async () => {
    await celula('Taxa de escalation').locator('select').selectOption({ label: 'Civil 5% (5,00% a.a.)' });
    await celula('Taxa de escalation').locator('.cpu-alerta').waitFor();
    await celula('Taxa de escalation').locator('.cpu-alerta').getByText('⚠').waitFor();
    if (!/1\.101,93/.test(await celula('Total com escalation (R$)').innerText())) throw new Error('total com escalation: ' + await celula('Total com escalation (R$)').innerText());
    await linha().getByText('OK', { exact: true }).waitFor();                           // o Check não muda
  });

  await passo('datas da linha: 5% a.a. por 4 anos = escalation de R$ 237,47 sobre o total geral de R$ 1.101,93', async () => {
    await data('Data-base do preço', '2026-01-01'); await data('Data do gasto', '2030-01-01');
    await celula('Escalation (R$)').getByText('237,47').waitFor();
    await celula('Total com escalation (R$)').getByText('1.339,40').waitFor();
    await celula('Total geral (R$)').getByText('1.101,93').waitFor();                   // o custo-base continua separado
    await p.locator('.kpi', { hasText: 'Total com Escalation (R$)' }).waitFor();
    await p.screenshot({ path: `${S}/shots/escalation-grade.png` });
  });

  await passo('desfazer e refazer a taxa', async () => {
    await celula('Taxa de escalation').locator('select').selectOption('');
    await celula('Escalation (R$)').getByText('0,00').waitFor();
    // a tela mostra o valor na hora, mas o passo só entra no histórico depois que o banco confirma: espera o botão apontar para a taxa
    await p.locator('button[aria-label="Desfazer"][title^="Desfazer: Taxa de escalation"]').waitFor();
    await p.getByRole('button', { name: 'Desfazer' }).click();
    await celula('Escalation (R$)').getByText('237,47').waitFor();
  });

  await passo('Dados do Mapa: datas padrão valem para linhas sem data própria', async () => {
    await p.getByRole('button', { name: 'Dados do Mapa' }).click();
    await p.getByLabel('Data-base padrão do Mapa').fill('2026-01-01');
    await p.getByText('Data-base salva.').waitFor();
    await p.getByLabel('Data do gasto padrão do Mapa').fill('2028-01-01');
    await p.getByText('Data do gasto salva.').waitFor();
    await p.screenshot({ path: `${S}/shots/escalation-dados-mapa.png` });
    await p.getByRole('button', { name: 'Inserir item' }).click(); await linha(1).waitFor();
    await escrever('Descrição', 'Bomba', 1); await escrever('Quantidade', '1', 1);
    await celula('Tipo de Trabalho', 1).locator('select').selectOption('F'); await p.waitForTimeout(250);
    await celula('Natureza', 1).locator('select').selectOption('N'); await p.waitForTimeout(250);
    await celula('Moeda', 1).locator('select').selectOption('BRL'); await p.waitForTimeout(250);
    await escrever('Preço unit.', '10000', 1);
    await celula('Taxa de escalation', 1).locator('select').selectOption({ label: 'Obras civis (5,00% a.a.)' });
    await celula('Escalation (R$)', 1).getByText('1.128,67').waitFor();                 // total geral 11.019,28 × (1,05^(730/365,25) − 1)
  });

  await passo('ficha da linha mostra taxa e datas', async () => {
    await celula('Total geral (R$)').dblclick();
    const f = p.getByRole('dialog', { name: /^Linha 1/ });
    await f.waitFor();
    if (await f.locator('label.fld', { hasText: /^\s*Taxa de escalation/ }).locator('select').inputValue() === '') throw new Error('a ficha não mostra a taxa');
    if (await f.locator('input[aria-label="Data-base do preço"]').inputValue() !== '2026-01-01') throw new Error('data-base na ficha');
    await p.screenshot({ path: `${S}/shots/escalation-ficha.png` });
    await f.getByRole('button', { name: 'Cancelar' }).click();
  });

  await passo('filtro e indicador filtrado acompanham o escalation', async () => {
    await p.locator('.kpi', { hasText: 'Total com Escalation (R$)' }).first().waitFor();
    await p.getByRole('button', { name: 'Filtrar Taxa de escalation' }).click();
    const j = p.getByRole('dialog', { name: 'Filtro de Taxa de escalation' });
    await j.getByText('(Selecionar tudo)').click();
    await j.locator('label', { hasText: 'Civil 5%' }).locator('input').check();
    await j.getByRole('button', { name: 'OK', exact: true }).click();
    await p.getByRole('region', { name: 'Indicadores das linhas filtradas' }).locator('.kpi', { hasText: 'Total com Escalation (R$)' }).waitFor();
    await p.getByRole('button', { name: 'Tirar filtro de Taxa de escalation' }).click();
  });

  await passo('exportar para Excel funciona com escalation', async () => {
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /Exportar/ }).first().click()]);
    await dl.saveAs(`${S}/escalation.xlsx`);
  });

  await passo('emitir revisão leva a taxa e as datas para a nova revisão', async () => {
    await p.getByRole('button', { name: 'Emitir nova revisão' }).click();
    await p.getByRole('button', { name: 'Emitir Rev 0' }).click();
    await p.locator('.px-cab', { hasText: 'PX-E-01' }).filter({ hasText: 'Rev 1' }).waitFor();
    await lerCab();
    if (await celula('Taxa de escalation').locator('select').inputValue() === '') throw new Error('a Rev 1 perdeu a taxa');
    if (await celula('Data-base do preço').locator('input[type=date]').inputValue() !== '2026-01-01') throw new Error('a Rev 1 perdeu a data-base');
    await celula('Escalation (R$)').getByText('237,47').waitFor();
  });

  await passo('excluir a taxa usada: linhas ficam sem escalation (sem erro)', async () => {
    await U.aba(p, 'Escalation');
    const c = cartao('Civil 5%');
    await c.getByText(/Usada em/).waitFor();
    await c.getByRole('button', { name: 'Excluir', exact: true }).click();
    await c.getByRole('button', { name: 'Excluir', exact: true }).click();     // confirmação
    await p.getByText('Civil 5% excluída.').waitFor();
    await U.capex(p); await p.getByRole('button', { name: 'Editar', exact: true }).first().click();
    await linha().waitFor(); await lerCab();
    if (await celula('Taxa de escalation').locator('select').inputValue() !== '') throw new Error('a linha ainda aponta para a taxa excluída');
    await celula('Escalation (R$)').getByText('0,00').waitFor();
  });

  console.log('ESCALATION OK');
  await b.close();
})();
