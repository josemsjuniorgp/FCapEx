// Ficha da linha do OpEx: janela com todos os campos da linha (dois cliques ou link no Nº), edição de vários campos de uma vez,
// Salvar só com mudança, recálculo ao vivo, descartar, persistência e linha de título.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 600)); await p.screenshot({ path: `${S}/shots/erro.png`, fullPage: true }); process.exit(1); } };
  let cab;
  const lerCab = async () => { cab = (await p.locator('.estudo-tab thead tr.h th').allInnerTexts()).map(x => x.trim()); };
  const linha = () => p.locator('.estudo-tab tbody tr:not(.estudo-total)').first();
  const celula = h => linha().locator('td').nth(cab.findIndex(x => x.startsWith(h)));
  const ficha = () => p.getByRole('dialog', { name: /^Linha 1/ });
  const campo = rot => ficha().locator('label.fld', { hasText: new RegExp('^\\s*' + rot) }).locator('input, textarea, select').first();
  const salvar = () => ficha().getByRole('button', { name: 'Salvar' });
  const escrever = async (h, v) => { const i = celula(h).locator('input'); await i.fill(v); await i.press('Enter'); await p.waitForTimeout(300); };

  await passo('orçamento de OpEx com uma linha preenchida', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(`fop${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Ficha OpEx'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('C'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('P'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'P' }).first().waitFor();
    await U.aba(p, 'OpEx');
    await p.getByRole('button', { name: 'Novo orçamento de OpEx' }).click(); await p.getByRole('menuitem', { name: /Em branco/ }).click();
    await p.getByLabel('Nome do orçamento de OpEx').fill('Operação'); await p.getByRole('button', { name: 'Criar orçamento' }).click();
    await p.getByRole('heading', { name: 'Operação' }).waitFor();
    await p.getByRole('button', { name: 'Inserir linha' }).click(); await linha().waitFor(); await lerCab();
    await escrever('Descrição', 'Energia elétrica'); await escrever('Quantidade', '12'); await escrever('Preço', '50000');
    await p.locator('.estudo-total', { hasText: '600.000,00' }).waitFor();
  });

  await passo('dois cliques na linha abrem a ficha com todos os campos; Salvar começa desabilitado', async () => {
    await celula('Preço').dblclick({ position: { x: 3, y: 3 } }).catch(() => {});
    if (!await ficha().isVisible()) await linha().locator('td').first().dblclick();
    await ficha().waitFor();
    for (const g of ['Identificação', 'Valor', 'Período e reajuste', 'Cotação', 'Resultado']) await ficha().getByRole('region', { name: g }).waitFor();
    if (await campo('Descrição').inputValue() !== 'Energia elétrica') throw new Error('descrição na ficha: ' + await campo('Descrição').inputValue());
    if (await campo('Quantidade').inputValue() !== '12,00') throw new Error('quantidade na ficha: ' + await campo('Quantidade').inputValue());
    if (!await salvar().isDisabled()) throw new Error('Salvar deveria começar desabilitado');
    await ficha().getByText('Nenhuma alteração').waitFor();
    await p.screenshot({ path: `${S}/shots/ficha-opex-aberta.png` });
  });

  await passo('editar habilita Salvar e recalcula o valor ao vivo, sem gravar; voltar ao original desabilita', async () => {
    const saida = ficha().locator('output').first();
    const antes = await saida.innerText();
    await campo('Quantidade').fill('24');
    await ficha().getByText('1 campo alterado').waitFor();
    if (await salvar().isDisabled()) throw new Error('Salvar deveria habilitar');
    const depois = await saida.innerText();
    if (depois === antes) throw new Error('o valor não recalculou: ' + depois);
    if (await celula('Quantidade').locator('input').inputValue() !== '12,00') throw new Error('a grade mudou antes de salvar');
    await campo('Quantidade').fill('12,00');
    await ficha().getByText('Nenhuma alteração').waitFor();
    if (!await salvar().isDisabled()) throw new Error('Salvar deveria desabilitar ao voltar ao original');
  });

  await passo('Cancelar com mudança pede confirmação; descartar não grava', async () => {
    await campo('Descrição').fill('Outra coisa');
    await ficha().getByRole('button', { name: 'Cancelar' }).click();
    await ficha().getByText('Descartar as alterações desta linha?').waitFor();
    await ficha().getByRole('button', { name: 'Descartar' }).click();
    await ficha().waitFor({ state: 'hidden' });
    if (await celula('Descrição').locator('input').inputValue() !== 'Energia elétrica') throw new Error('a descrição foi gravada');
  });

  await passo('o link do Nº também abre a ficha; salvar vários campos de uma vez grava e fecha', async () => {
    await linha().getByRole('button', { name: 'Abrir a ficha da linha 1' }).click();
    await ficha().waitFor();
    await campo('Descrição').fill('Energia da planta');
    await campo('Quantidade').fill('10');
    await campo('Preço').fill('60000');
    await campo('Fixo / Variável').selectOption('variavel');
    await ficha().getByText('4 campos alterados').waitFor();
    await p.screenshot({ path: `${S}/shots/ficha-opex-editando.png` });
    await salvar().click();
    await ficha().waitFor({ state: 'hidden' });
    await p.locator('.estudo-total', { hasText: '600.000,00' }).waitFor();   // 10 × 60.000
    if (await celula('Descrição').locator('input').inputValue() !== 'Energia da planta') throw new Error('descrição não atualizou na grade');
  });

  await passo('o que foi salvo persiste depois de recarregar a página', async () => {
    await p.reload(); await p.getByRole('heading', { name: 'Operação' }).waitFor(); await linha().waitFor(); await lerCab();
    if (await celula('Descrição').locator('input').inputValue() !== 'Energia da planta') throw new Error('descrição não persistiu');
    if (await celula('Preço').locator('input').inputValue() !== '60.000,00') throw new Error('preço não persistiu: ' + await celula('Preço').locator('input').inputValue());
    if (await celula('Fixo / Variável').locator('select').inputValue() !== 'variavel') throw new Error('comportamento não persistiu');
  });

  await passo('linha de título: a ficha só tem Item e Descrição', async () => {
    await linha().click(); await p.getByRole('button', { name: 'Virar título' }).click();
    const tit = p.locator('.estudo-tab tbody tr.title').first(); await tit.waitFor();
    await tit.dblclick({ position: { x: 4, y: 4 } }).catch(() => {});
    const d = p.getByRole('dialog', { name: /^Linha / }); await d.waitFor();
    if (await d.getByRole('region', { name: 'Valor' }).count()) throw new Error('título não deveria ter o grupo Valor');
    await d.getByText(/Linha de título/).waitFor();
    await d.getByRole('button', { name: 'Cancelar' }).click();
  });
  await b.close();
})();
