// CPU (Composição de Preços Unitários): montar a CPU com insumos em várias moedas, ligar a uma linha do Mapa
// (preço vem da CPU e fica travado, origem "CPU"), atualizar preços quando a CPU muda, tirar o vínculo,
// padrão da empresa copiado para projeto novo e revisão emitida congelada.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 800)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  const cartao = nome => p.locator('section.cpu-card', { has: p.getByLabel('Nome da CPU').and(p.locator(`[value="${nome}"]`)) });
  const nova = p.getByRole('region', { name: 'Nova CPU' });
  const total = c => c.locator('.bdi-final').innerText();

  await passo('conta, empresa, cliente e projeto', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(`cpu${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa CPU'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente C'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Projeto C'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Projeto C' }).waitFor();
  });

  await passo('padrão da empresa: aba CPU, criar uma CPU padrão', async () => {
    await U.nav(p).getByRole('link', { name: 'Padrões da empresa' }).click();
    await p.getByRole('tab', { name: 'CPU', exact: true }).click();
    await p.getByText('Nenhuma CPU cadastrada.').waitFor();
    await p.getByRole('button', { name: 'Nova CPU' }).click();
    await p.getByLabel('Nome da CPU').fill('Brita graduada'); await p.getByLabel('Unidade da CPU').fill('m³');
    await p.getByLabel('Descrição do insumo 1').fill('Brita 1'); await p.getByLabel('Unidade do insumo 1').fill('m³');
    await p.getByLabel('Coeficiente do insumo 1').fill('1,1'); await p.getByLabel('Preço do insumo 1', { exact: true }).fill('100');
    await p.getByRole('button', { name: 'Criar CPU' }).click();
    await p.getByText('Brita graduada criada.').waitFor();
    await p.getByRole('button', { name: 'Nova CPU' }).click();
    const n2 = p.getByRole('region', { name: 'Nova CPU' });
    await n2.getByLabel('Nome da CPU').fill('Areia lavada'); await n2.getByLabel('Unidade da CPU').fill('m³');
    await n2.getByLabel('Coeficiente do insumo 1').fill('1'); await n2.getByLabel('Preço do insumo 1', { exact: true }).fill('80');
    await n2.getByRole('button', { name: 'Criar CPU' }).click();
    await p.getByText('Areia lavada criada.').waitFor();
  });

  await passo('projeto novo recebe a CPU padrão; copiar de outro projeto traz as CPUs', async () => {
    await U.nav(p).getByRole('link', { name: 'Projetos', exact: true }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Projeto D'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Projeto D' }).waitFor();
    await p.locator('.card', { hasText: 'Projeto D' }).getByRole('button', { name: 'Abrir projeto' }).click();
    await p.getByRole('tab', { name: 'CPU', exact: true }).click();
    await p.getByLabel('Nome da CPU').and(p.locator('[value="Brita graduada"]')).waitFor();
    const t = await total(cartao('Brita graduada'));
    if (!/110,00/.test(t)) throw new Error('total da CPU copiada: ' + t);
  });

  await passo('CPU do projeto: insumos em R$, US$ e €, perda e total', async () => {
    await U.nav(p).getByRole('link', { name: 'Projetos', exact: true }).click();
    await p.locator('.card', { hasText: 'Projeto C' }).getByRole('button', { name: 'Abrir projeto' }).click();
    await p.getByRole('tab', { name: 'CPU', exact: true }).click();
    await p.getByRole('heading', { name: /CPU — Composição de preços unitários/ }).waitFor();
    await p.getByRole('button', { name: 'Nova CPU' }).click();
    await p.getByLabel('Nome da CPU').fill('Concreto fck 30'); await p.getByLabel('Unidade da CPU').fill('m³');
    // 1) cimento: 7 × 40 × 1,05 = 294,00 (R$, com 5% de perda)
    await p.getByLabel('Descrição do insumo 1').fill('Cimento CP-II'); await p.getByLabel('Unidade do insumo 1').fill('sc');
    await p.getByLabel('Coeficiente do insumo 1').fill('7'); await p.getByLabel('Preço do insumo 1', { exact: true }).fill('40'); await p.getByLabel('Perda do insumo 1 (%)').fill('5');
    await p.getByRole('button', { name: '+ insumo' }).click();
    // 2) aço importado: 1 × US$ 100 × 5,20 = 520,00
    await p.getByLabel('Tipo do insumo 2').selectOption('material');
    await p.getByLabel('Descrição do insumo 2').fill('Aço CA-50 importado'); await p.getByLabel('Unidade do insumo 2').fill('kg');
    await p.getByLabel('Coeficiente do insumo 2').fill('1'); await p.getByLabel('Preço do insumo 2', { exact: true }).fill('100'); await p.getByLabel('Moeda do insumo 2').selectOption('USD');
    await p.getByRole('button', { name: '+ insumo' }).click();
    // 3) mão de obra: 8 × 25 = 200,00
    await p.getByLabel('Tipo do insumo 3').selectOption('mao_de_obra');
    await p.getByLabel('Descrição do insumo 3').fill('Pedreiro'); await p.getByLabel('Unidade do insumo 3').fill('h');
    await p.getByLabel('Coeficiente do insumo 3').fill('8'); await p.getByLabel('Preço do insumo 3', { exact: true }).fill('25');
    const c = cartao('Concreto fck 30');
    await c.locator('.bdi-final').getByText('1.014,00').waitFor();                     // 294 + 520 + 200
    await p.screenshot({ path: `${S}/shots/cpu-montando.png`, fullPage: true });
    await p.getByRole('button', { name: 'Criar CPU' }).click();
    await p.getByText('Concreto fck 30 criada.').waitFor();
  });

  await passo('CPU incompleta não salva e mostra o motivo', async () => {
    await p.getByRole('button', { name: 'Nova CPU' }).click();
    await nova.getByLabel('Nome da CPU').fill('Incompleta');
    await nova.getByLabel('Descrição do insumo 1').fill('Areia'); await nova.getByLabel('Coeficiente do insumo 1').fill('2');
    if (!await nova.getByRole('button', { name: 'Criar CPU' }).isDisabled()) throw new Error('"Criar CPU" deveria estar desabilitado sem preço');
    await p.getByText(/falta o preço/i).first().waitFor();
    await nova.getByRole('button', { name: 'Cancelar' }).click();
  });

  await passo('nome repetido é recusado', async () => {
    await p.getByRole('button', { name: 'Nova CPU' }).click();
    await nova.getByLabel('Nome da CPU').fill('Concreto fck 30');
    await nova.getByLabel('Coeficiente do insumo 1').fill('1'); await nova.getByLabel('Preço do insumo 1', { exact: true }).fill('1');
    await nova.getByRole('button', { name: 'Criar CPU' }).click();
    await p.getByText('Já existe uma CPU com esse nome.').waitFor();
    await nova.getByRole('button', { name: 'Cancelar' }).click();
  });

  await passo('copiar do padrão escolhendo a CPU: só a marcada vem (e o botão conta os itens)', async () => {
    await p.getByRole('button', { name: 'Copiar de outro projeto…' }).click();
    const d = p.getByRole('dialog', { name: /Copiar para Projeto C/ });
    await d.getByLabel('Origem da cópia').selectOption({ label: 'Padrão da empresa' });
    await d.getByText('Brita graduada (m³)').waitFor(); await d.getByText('Areia lavada (m³)').waitFor();
    await d.getByRole('button', { name: 'Copiar 2 itens' }).waitFor();
    await d.getByLabel('Marcar todos: CPUs').uncheck();                                 // desmarca tudo
    if (!await d.getByRole('button', { name: 'Copiar', exact: true }).isDisabled()) throw new Error('sem item marcado, Copiar deveria estar desabilitado');
    await d.locator('li', { hasText: 'Brita graduada' }).getByRole('checkbox').check();
    await d.getByRole('button', { name: 'Copiar 1 item' }).waitFor();
    await p.screenshot({ path: `${S}/shots/cpu-copiar.png` });
    await d.getByRole('button', { name: 'Copiar 1 item' }).click();
    await p.getByText(/Dados copiados/).waitFor();
    await p.getByLabel('Nome da CPU').and(p.locator('[value="Brita graduada"]')).waitFor();
    if (await p.getByLabel('Nome da CPU').and(p.locator('[value="Areia lavada"]')).count()) throw new Error('a CPU não marcada também foi copiada');
  });

  await passo('Parâmetros: o diálogo lista moedas, tributos e fretes para escolher item a item', async () => {
    await p.getByRole('tab', { name: 'Parâmetros', exact: true }).click();
    await p.getByRole('button', { name: 'Copiar de outro projeto…' }).click();
    const d = p.getByRole('dialog', { name: /Copiar para Projeto C/ });
    await d.getByRole('group', { name: 'Moedas e câmbio' }).waitFor(); await d.getByRole('group', { name: 'Tributos' }).waitFor(); await d.getByRole('group', { name: 'Fretes' }).waitFor();
    await d.getByLabel('Marcar todos: Tributos').uncheck();
    await d.getByText(/Todos.*\(0 de/).first().waitFor();
    await d.getByRole('button', { name: 'Cancelar' }).click();
    await p.getByRole('tab', { name: 'CPU', exact: true }).click();
  });

  let cab;
  const lerCab = async () => { cab = (await p.locator('table.grid thead tr.h th').allInnerTexts()).map(x => x.replace(/fx$/, '').trim()); };
  const linha = () => p.locator('table.grid tbody tr').first();
  const celula = h => linha().locator('td').nth(cab.indexOf(h));
  const escrever = async (h, v) => { const i = celula(h).locator('input, textarea'); await i.fill(v); await i.press('Enter'); await p.waitForTimeout(300); };

  await passo('Mapa novo tem a coluna CPU; linha preenchida à mão', async () => {
    await U.capex(p); await p.getByRole('button', { name: 'Novo Mapa de Preços' }).click();
    await p.getByPlaceholder('Ex.: A1-1000-G-PB-0001').fill('PX-C-01'); await p.getByPlaceholder('Ex.: Estimativa classe 3').fill('Teste CPU');
    await p.getByRole('button', { name: 'Criar Mapa' }).click(); await p.locator('.px-cab', { hasText: 'PX-C-01' }).waitFor();
    await p.getByRole('button', { name: 'Inserir item' }).click(); await linha().waitFor(); await lerCab();
    if (!cab.includes('CPU')) throw new Error('sem a coluna CPU: ' + cab.join('|'));
    await escrever('Descrição', 'Concreto estrutural'); await escrever('Quantidade', '10');
    await celula('Tipo de Trabalho').locator('select').selectOption('F'); await p.waitForTimeout(250);
    await celula('Natureza').locator('select').selectOption('N'); await p.waitForTimeout(250);
    await celula('Moeda').locator('select').selectOption('BRL'); await p.waitForTimeout(250);
    await escrever('Preço unit.', '900');
    await linha().getByText('OK', { exact: true }).waitFor();
  });

  await passo('escolher a CPU: preço vem dela, preço e origem ficam travados, origem = CPU', async () => {
    await celula('CPU').locator('select').selectOption({ label: 'Concreto fck 30 (m³)' });
    await p.getByText('preço vindo da CPU "Concreto fck 30"').waitFor();
    if (await celula('Preço unit.').locator('input').count()) throw new Error('o preço continua editável');
    const t = await celula('Preço unit.').innerText();
    if (!/1\.014,00/.test(t)) throw new Error('preço da linha: ' + t);
    if (await celula('Origem do preço').locator('select').count()) throw new Error('a origem continua editável');
    const o = await celula('Origem do preço').innerText();
    if (!/Composição de preços unitários/.test(o)) throw new Error('origem: ' + o);
    const g = await celula('Preço total s/ trib. (R$)').innerText();
    if (!/10\.140,00/.test(g)) throw new Error('total s/ tributos: ' + g);    // 10 × 1.014
    await p.screenshot({ path: `${S}/shots/cpu-grade.png` });
  });

  await passo('desfazer volta ao preço digitado e à origem anteriores', async () => {
    await p.getByRole('button', { name: 'Desfazer' }).click();
    await celula('Preço unit.').locator('input').waitFor();
    if (await celula('Preço unit.').locator('input').inputValue() !== '900,00') throw new Error('preço após desfazer: ' + await celula('Preço unit.').locator('input').inputValue());
    if (await celula('CPU').locator('select').inputValue() !== '') throw new Error('a CPU não voltou a "sem CPU"');
    await p.getByRole('button', { name: 'Refazer' }).click();
    await celula('Preço unit.').getByText('1.014,00').waitFor();
  });

  await passo('ficha da linha mostra a CPU e trava o preço', async () => {
    await celula('Total geral (R$)').dblclick();
    const f = p.getByRole('dialog', { name: /^Linha 1/ });
    await f.waitFor();
    if (await f.locator('label.fld', { hasText: /^\s*CPU/ }).locator('select').inputValue() === '') throw new Error('a ficha não mostra a CPU');
    if (!await f.locator('input[aria-label="Preço vindo da CPU"]').isDisabled()) throw new Error('o preço da ficha deveria estar travado');
    await f.getByRole('button', { name: 'Cancelar' }).click();
  });

  await passo('mudar a CPU deixa a linha desatualizada; botão atualiza com confirmação', async () => {
    await U.aba(p, 'CPU');
    const c = cartao('Concreto fck 30');
    await c.getByLabel('Preço do insumo 1', { exact: true }).fill('50');                        // 7 × 50 × 1,05 = 367,50 → total 1.087,50
    await c.getByRole('button', { name: 'Salvar' }).click();
    await p.getByText('Concreto fck 30 salva.').waitFor();
    await U.capex(p); await p.getByRole('button', { name: 'Editar', exact: true }).first().click();
    await linha().waitFor(); await lerCab();
    await p.getByRole('button', { name: /Atualizar preços das CPUs/ }).waitFor();
    await celula('CPU').locator('.cpu-alerta').waitFor();
    if (!/1\.014,00/.test(await celula('Preço unit.').innerText())) throw new Error('o preço mudou sozinho');
    await p.getByRole('button', { name: /Atualizar preços das CPUs/ }).click();
    await p.getByText(/1 linha tem a CPU desatualizada/).waitFor();
    await p.screenshot({ path: `${S}/shots/cpu-atualizar.png` });
    await p.getByRole('button', { name: 'Atualizar preços', exact: true }).click();
    await celula('Preço unit.').getByText('1.087,50').waitFor();
    if (await p.getByRole('button', { name: /Atualizar preços das CPUs/ }).count()) throw new Error('o botão deveria sumir');
    await p.getByRole('button', { name: 'Desfazer' }).click();
    await celula('Preço unit.').getByText('1.014,00').waitFor();
    await p.getByRole('button', { name: 'Refazer' }).click();
    await celula('Preço unit.').getByText('1.087,50').waitFor();
  });

  await passo('linha em dólar: preço = total ÷ câmbio', async () => {
    await celula('Moeda').locator('select').selectOption('USD'); await p.waitForTimeout(300);
    await p.getByRole('button', { name: /Atualizar preços das CPUs/ }).click();     // 1.087,50 ÷ 5,20 = 209,134615…
    await p.getByRole('button', { name: 'Atualizar preços', exact: true }).click();
    await celula('Preço unit.').getByText(/209,13/).waitFor();
    await celula('Moeda').locator('select').selectOption('BRL'); await p.waitForTimeout(300);
    await p.getByRole('button', { name: /Atualizar preços das CPUs/ }).click();
    await p.getByRole('button', { name: 'Atualizar preços', exact: true }).click();
    await celula('Preço unit.').getByText('1.087,50').waitFor();
  });

  await passo('Rev emitida fica congelada: mudar a CPU depois não mexe nela', async () => {
    await p.getByRole('button', { name: 'Emitir nova revisão' }).click();
    await p.getByRole('button', { name: 'Emitir Rev 0' }).click();
    await p.locator('.px-cab', { hasText: 'PX-C-01' }).filter({ hasText: 'Rev 1' }).waitFor();
    await U.aba(p, 'CPU');
    const c = cartao('Concreto fck 30');
    await c.getByLabel('Preço do insumo 1', { exact: true }).fill('60'); await c.getByRole('button', { name: 'Salvar' }).click();
    await p.getByText('Concreto fck 30 salva.').waitFor();
    await U.capex(p); await p.getByRole('button', { name: 'Editar', exact: true }).first().click();
    await linha().waitFor(); await lerCab();
    await p.getByRole('button', { name: /Atualizar preços das CPUs/ }).waitFor();    // a Rev 1 (em edição) detecta a mudança
    const url = p.url().split('?')[0];
    await p.goto(url + '?rev=0'); await linha().waitFor(); await lerCab();
    if (!/1\.087,50/.test(await celula('Preço unit.').innerText())) throw new Error('a Rev 0 mudou: ' + await celula('Preço unit.').innerText());
    if (await p.getByRole('button', { name: /Atualizar preços das CPUs/ }).count()) throw new Error('a revisão emitida não pode ter o botão de atualizar');
    if (await celula('CPU').locator('select').count()) throw new Error('a revisão emitida está editável');
    await p.goto(url); await linha().waitFor(); await lerCab();
  });

  await passo('tirar a CPU: o preço fica e volta a ser editável', async () => {
    await celula('CPU').locator('select').selectOption('');
    await celula('Preço unit.').locator('input').waitFor();
    if (await celula('Preço unit.').locator('input').inputValue() !== '1.087,50') throw new Error('preço depois de tirar a CPU: ' + await celula('Preço unit.').locator('input').inputValue());
    await celula('Origem do preço').locator('select').waitFor();
    await p.getByRole('button', { name: /Atualizar preços das CPUs/ }).waitFor({ state: 'detached' });
  });

  await passo('excluir a CPU em uso: a linha mantém o preço', async () => {
    await celula('CPU').locator('select').selectOption({ label: 'Concreto fck 30 (m³)' }); await p.waitForTimeout(400);
    await U.aba(p, 'CPU');
    const c = cartao('Concreto fck 30');
    await c.getByText(/Usada em 1 linha/).waitFor();
    await c.getByRole('button', { name: 'Excluir' }).click();
    await p.getByText(/ficam sem vínculo, mas mantêm o preço gravado/).waitFor();
    await p.getByRole('button', { name: 'Excluir', exact: true }).last().click();
    await p.getByText('Concreto fck 30 excluída.').waitFor();
    await U.capex(p); await p.getByRole('button', { name: 'Editar', exact: true }).first().click();
    await linha().waitFor(); await lerCab();
    const t = await celula('Preço unit.').innerText().catch(() => '');
    const v = await celula('Preço unit.').locator('input').inputValue().catch(() => t);
    if (!/1\.161,00/.test(v + t)) throw new Error('preço depois de excluir a CPU: ' + v + t);
  });

  await b.close();
  console.log('CPU: tudo certo');
})();
