// Ficha da linha: janela com todos os campos do item (dois cliques na linha ou link no Nº),
// edição de vários campos de uma vez, botão Salvar só com mudança, campos ocultos, desfazer e somente leitura.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); await p.screenshot({ path: `${S}/shots/erro.png`, fullPage: true }); process.exit(1); } };
  let cab;
  const lerCab = async () => { cab = (await p.locator('table.grid thead tr.h th').allInnerTexts()).map(x => x.replace(/fx$/, '').trim()); };
  const linha = () => p.locator('table.grid tbody tr').first();
  const celula = h => linha().locator('td').nth(cab.indexOf(h));
  const ficha = () => p.getByRole('dialog', { name: /^Linha 1/ });
  const campo = rot => ficha().locator('label.fld', { hasText: new RegExp('^\\s*' + rot) }).locator('input:not([type=checkbox]), textarea, select').first();
  const calc = rot => ficha().locator('.fld', { hasText: rot }).locator('output').first();
  const escrever = async (h, v) => { const i = celula(h).locator('input, textarea'); await i.fill(v); await i.press('Enter'); await p.waitForTimeout(300); };

  await passo('PX com uma linha preenchida', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(`fic${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Ficha'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('C'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('P'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await U.capex(p); await p.getByRole('button', { name: 'Novo Mapa de Preços' }).click(); await p.getByPlaceholder('Ex.: A1-1000-G-PB-0001').fill('PX-F-01'); await p.getByPlaceholder('Ex.: Estimativa classe 3').fill('Ficha');
    await p.getByRole('button', { name: 'Criar Mapa' }).click(); await p.locator('.px-cab', { hasText: 'PX-F-01' }).waitFor();
    await p.getByRole('button', { name: 'Inserir item' }).click();
    await linha().waitFor(); await lerCab();
    await escrever('Descrição', 'Bomba centrífuga');
    await escrever('Quantidade', '10');
    await celula('Tipo de Trabalho').locator('select').selectOption('F'); await p.waitForTimeout(250);
    await celula('Natureza').locator('select').selectOption('N'); await p.waitForTimeout(250);
    await celula('Moeda').locator('select').selectOption('BRL'); await p.waitForTimeout(250);
    await escrever('Preço unit.', '1000');
    await linha().getByText('OK', { exact: true }).waitFor();
  });

  await passo('dois cliques na linha abrem a ficha com todos os campos; Salvar começa desabilitado', async () => {
    await celula('Total geral (R$)').dblclick();
    await ficha().waitFor();
    for (const g of ['Identificação', 'Código EAP', 'Item', 'Quantidades', 'Contratação', 'Frete', 'Preço', 'Totais'])
      await ficha().getByRole('region', { name: g }).waitFor();
    if (await campo('Descrição').inputValue() !== 'Bomba centrífuga') throw new Error('descrição na ficha: ' + await campo('Descrição').inputValue());
    if (await campo('Quantidade').inputValue() !== '10,00') throw new Error('quantidade na ficha: ' + await campo('Quantidade').inputValue());
    if (!await ficha().getByRole('button', { name: 'Salvar' }).isDisabled()) throw new Error('Salvar deveria começar desabilitado');
    await ficha().getByText('Nenhuma alteração').waitFor();
    await p.screenshot({ path: `${S}/shots/ficha-aberta.png` });
  });

  await passo('editar habilita Salvar e recalcula os totais ao vivo, sem gravar', async () => {
    const antes = await calc('Total geral (R$)').innerText();
    await campo('Quantidade').fill('20');
    await ficha().getByText('1 campo alterado').waitFor();
    await p.setViewportSize({ width: 1500, height: 1100 }); await p.waitForTimeout(300);
    await p.screenshot({ path: `${S}/shots/ficha-editando.png` });
    await p.setViewportSize({ width: 1500, height: 900 });
    if (await ficha().getByRole('button', { name: 'Salvar' }).isDisabled()) throw new Error('Salvar deveria habilitar');
    const depois = await calc('Total geral (R$)').innerText();
    if (depois === antes) throw new Error('o total não recalculou: ' + depois);
    // a grade ainda mostra o valor gravado (10)
    if (await celula('Quantidade').locator('input').inputValue() !== '10,00') throw new Error('a grade mudou antes de salvar');
    // voltar ao valor original desabilita de novo
    await campo('Quantidade').fill('10,00');
    await ficha().getByText('Nenhuma alteração').waitFor();
    if (!await ficha().getByRole('button', { name: 'Salvar' }).isDisabled()) throw new Error('Salvar deveria desabilitar ao voltar ao original');
  });

  await passo('cancelar com alteração pede confirmação; descartar fecha sem gravar', async () => {
    await campo('Quantidade').fill('99');
    await ficha().getByRole('button', { name: 'Cancelar' }).click();
    await ficha().getByText('Descartar as alterações desta linha?').waitFor();
    await ficha().getByRole('button', { name: 'Cancelar' }).click();        // "Cancelar" da pergunta = continuar editando
    await ficha().getByRole('button', { name: 'Salvar' }).waitFor();
    if (await campo('Quantidade').inputValue() !== '99') throw new Error('perdeu o que foi digitado');
    await ficha().getByRole('button', { name: 'Cancelar' }).click();
    await ficha().getByRole('button', { name: 'Descartar' }).click();
    await ficha().waitFor({ state: 'detached' });
    if (await celula('Quantidade').locator('input').inputValue() !== '10,00') throw new Error('descartar gravou');
  });

  await passo('o link no Nº abre a ficha; salvar grava vários campos de uma vez e fecha', async () => {
    await linha().getByRole('button', { name: 'Abrir a ficha da linha 1' }).click();
    await ficha().waitFor();
    await campo('Descrição').fill('Bomba centrífuga horizontal');
    await campo('Quantidade').fill('20');
    await campo('Unid').fill('un');
    await campo('Área').fill('A1');
    await ficha().getByText('4 campos alterados').waitFor();
    await ficha().getByRole('button', { name: 'Salvar' }).click();
    await ficha().waitFor({ state: 'detached' });
    await p.getByText('Linha 1 salva.').waitFor();
    if (await celula('Descrição').locator('textarea').inputValue() !== 'Bomba centrífuga horizontal') throw new Error('descrição não atualizou na grade');
    if (await celula('Quantidade').locator('input').inputValue() !== '20,00') throw new Error('quantidade não atualizou na grade');
  });

  await passo('desfazer volta os campos da ficha (uma ação) e refazer reaplica', async () => {
    await p.getByRole('button', { name: 'Desfazer' }).click();
    await p.getByText(/Desfeito: Editar a linha 1 na ficha \(4 campos\)/).waitFor();
    if (await celula('Quantidade').locator('input').inputValue() !== '10,00') throw new Error('quantidade não voltou');
    if (await celula('Descrição').locator('textarea').inputValue() !== 'Bomba centrífuga') throw new Error('descrição não voltou');
    if (await celula('Área').locator('textarea').inputValue() !== '') throw new Error('área não voltou');
    await p.getByRole('button', { name: 'Refazer' }).click();
    await p.getByText(/Refeito: Editar a linha 1 na ficha \(4 campos\)/).waitFor();
    if (await celula('Quantidade').locator('input').inputValue() !== '20,00') throw new Error('quantidade não foi refeita');
  });

  await passo('depois de recarregar a página, o que a ficha salvou continua lá', async () => {
    await p.reload(); await linha().getByText('OK', { exact: true }).waitFor(); await lerCab();
    if (await celula('Descrição').locator('textarea').inputValue() !== 'Bomba centrífuga horizontal') throw new Error('Descrição não ficou salva');
    if (await celula('Unid').locator('textarea').inputValue() !== 'un') throw new Error('Unid não ficou salva');
    if (await celula('Área').locator('textarea').inputValue() !== 'A1') throw new Error('Área não ficou salva');
    if (await celula('Quantidade').locator('input').inputValue() !== '20,00') throw new Error('Quantidade não ficou salva');
  });

  await passo('coluna oculta na minha tela continua na ficha, com etiqueta', async () => {
    await p.getByRole('button', { name: 'Gerenciar colunas' }).click();
    await p.locator('.side-panel .group-box label', { hasText: /^\s*Subárea/ }).locator('input').last().uncheck();
    await p.locator('.side-panel .panel-head .btn').click();
    if (await p.locator('table.grid thead tr.h th', { hasText: /^Subárea/ }).count()) throw new Error('a coluna Subárea deveria estar oculta na grade');
    await linha().getByRole('button', { name: 'Abrir a ficha da linha 1' }).click();
    await ficha().waitFor();
    await ficha().locator('label.fld', { hasText: 'Subárea' }).getByText('oculta na sua tela').waitFor();
    await campo('Subárea').fill('SA-2');
    await ficha().getByRole('button', { name: 'Salvar' }).click();
    await ficha().waitFor({ state: 'detached' });
    await linha().getByRole('button', { name: 'Abrir a ficha da linha 1' }).click();
    if (await campo('Subárea').inputValue() !== 'SA-2') throw new Error('Subárea oculta não foi salva');
    await ficha().getByRole('button', { name: 'Cancelar' }).click();
    await ficha().waitFor({ state: 'detached' });
  });

  await passo('tributo por linha pela ficha', async () => {
    await linha().getByRole('button', { name: 'Abrir a ficha da linha 1' }).click();
    await ficha().waitFor();
    const trib = ficha().getByRole('checkbox').first();
    const era = await trib.isChecked();
    await trib.setChecked(!era);
    await ficha().getByText('1 campo alterado').waitFor();
    await ficha().getByRole('button', { name: 'Cancelar' }).click();
    await ficha().getByRole('button', { name: 'Descartar' }).click();
    await ficha().waitFor({ state: 'detached' });
  });

  await passo('revisão emitida: a ficha abre só para leitura, sem Salvar', async () => {
    await p.getByRole('button', { name: 'Emitir nova revisão' }).click();
    await p.getByRole('button', { name: /^Emitir Rev/ }).click();
    await p.getByText(/emitida\. A edição continua/).waitFor();
    await p.getByRole('button', { name: 'Dados do Mapa' }).click();
    await p.locator('.side-panel .row', { hasText: /^Rev 0|Rev 1/ }).first().getByRole('button', { name: 'Abrir' }).click();
    await p.getByText(/Você está vendo a Rev/).waitFor();
    await p.waitForLoadState('networkidle');   // a revisão termina de carregar antes de abrir a ficha (senão a grade se refaz e fecha a ficha)
    // a grade pode se refazer logo depois de carregar e fechar a ficha: abre de novo até ela ficar estável e já em modo leitura
    for (let t = 0; t < 4; t++) {
      await linha().getByRole('button', { name: 'Abrir a ficha da linha 1' }).click();
      try {
        await ficha().waitFor({ timeout: 4000 });
        await p.waitForTimeout(700);
        if (await ficha().isVisible() && await ficha().getByText(/Somente leitura/).count()) break;
        await p.keyboard.press('Escape');
      } catch { /* a ficha fechou sozinha: tenta de novo */ }
    }
    await ficha().waitFor();
    await ficha().getByText(/Somente leitura/).waitFor();
    if (await ficha().getByRole('button', { name: 'Salvar' }).count()) throw new Error('não deveria ter Salvar em revisão emitida');
    if (!await campo('Descrição').isDisabled()) throw new Error('campo deveria estar desabilitado');
    await ficha().getByRole('button', { name: 'Fechar' }).last().click();
    await ficha().waitFor({ state: 'detached' });
  });
  console.log('FIM'); await b.close();
})();
