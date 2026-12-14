// Escalation com curvas: taxa diferente por ano (E4) e índice mensal colado (E1): cadastro, validação, cálculo na linha,
// rótulo na lista e revisão emitida congelando as curvas.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1700, height: 1000 }, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 900)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  const nova = p.getByRole('region', { name: 'Nova taxa de escalation' });
  const cartao = nome => p.locator('section.bdi-card', { has: p.getByLabel('Nome da taxa').and(p.locator(`[value="${nome}"]`)) });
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

  await passo('conta, empresa, cliente e projeto', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(`cur${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Curvas'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente V'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Projeto V'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Projeto V' }).waitFor();
    await U.aba(p, 'Escalation');
  });

  await passo('taxa por ano: valida, mostra o exemplo e salva', async () => {
    await p.getByRole('button', { name: 'Nova taxa' }).click();
    await nova.getByLabel('Nome da taxa').fill('Civil por ano'); await nova.getByLabel('Taxa ao ano (%)').fill('5');
    await nova.getByRole('button', { name: '+ Ano' }).click();
    await nova.getByLabel('Ano 1', { exact: true }).fill('27');
    await nova.getByText(/Ano inválido/).waitFor();
    if (!await nova.getByRole('button', { name: 'Criar taxa' }).isDisabled()) throw new Error('ano inválido deveria bloquear');
    await nova.getByLabel('Ano 1', { exact: true }).fill('2027'); await nova.getByLabel('Taxa de 2027 (%)').fill('6');
    await nova.getByRole('button', { name: '+ Ano' }).click();
    await nova.getByLabel('Ano 2', { exact: true }).fill('2028'); await nova.getByLabel('Taxa de 2028 (%)').fill('4');
    await nova.getByRole('button', { name: '+ Ano' }).click();
    await nova.getByLabel('Ano 3', { exact: true }).fill('2027');
    await nova.getByLabel('Taxa de 2027 (%)', { exact: true }).last().fill('7');
    await nova.getByText(/aparece duas vezes/).waitFor();
    await nova.getByRole('button', { name: 'Remover 2027', exact: true }).last().click();
    const f = Math.pow(1.06, 365 / 365.25) * Math.pow(1.04, 366 / 365.25);
    await nova.getByText(new RegExp(String(Math.round(100000 * f).toLocaleString('pt-BR')).replace('.', '\\.'))).waitFor();
    await nova.getByRole('button', { name: 'Criar taxa' }).click();
    await p.getByText('Civil por ano criada.').waitFor();
    await p.waitForTimeout(800);
  });

  await passo('índice mensal: linha inválida bloqueia; série válida salva', async () => {
    await p.getByRole('button', { name: 'Nova taxa' }).click();
    await nova.getByLabel('Nome da taxa').fill('INCC'); await nova.getByLabel('Taxa ao ano (%)').fill('6');
    await nova.getByLabel('Série mensal do índice').fill('2026-02  1,0\nabc');
    await nova.getByText(/Linha da série não entendida/).waitFor();
    if (!await nova.getByRole('button', { name: 'Criar taxa' }).isDisabled()) throw new Error('série inválida deveria bloquear');
    await nova.getByLabel('Série mensal do índice').fill('2026-02  1,0\n03/2026  2,0%\n2026-04;3,0');
    await nova.getByText(/3 meses/).waitFor();
    await nova.getByRole('button', { name: 'Criar taxa' }).click();
    await p.getByText('INCC criada.').waitFor();
    await p.waitForTimeout(800);
    // volta como texto ordenado
    const v = await cartao('INCC').getByLabel('Série mensal do índice').inputValue();
    if (v !== '2026-02  1\n2026-03  2\n2026-04  3') throw new Error('série relida: ' + JSON.stringify(v));
    await p.screenshot({ path: `${S}/shots/escalation-curvas.png`, fullPage: true });
  });

  await passo('Mapa com duas linhas: uma na taxa por ano, outra no índice mensal', async () => {
    await U.capex(p); await p.getByRole('button', { name: 'Novo Mapa de Preços' }).click();
    await p.getByPlaceholder('Ex.: A1-1000-G-PB-0001').fill('PX-CUR-01'); await p.getByPlaceholder('Ex.: Estimativa classe 3').fill('Curvas');
    await p.getByRole('button', { name: 'Criar Mapa' }).click(); await p.locator('.px-cab', { hasText: 'PX-CUR-01' }).waitFor();
    urlPx = p.url().split('?')[0];
    for (let i = 0; i < 2; i++) { await p.getByRole('button', { name: 'Inserir item' }).click(); await linha(i).waitFor(); }
    await lerCab();
    for (const [n, desc, preco] of [[0, 'Concreto', '1000'], [1, 'Aço', '3000']]) {
      await escrever('Descrição', desc, n); await escrever('Quantidade', '1', n);
      for (const [h, v] of [['Tipo de Trabalho', 'M'], ['Natureza', 'N'], ['Moeda', 'BRL']]) { await celula(h, n).locator('select').selectOption(v); await p.waitForTimeout(250); }
      await escrever('Preço unit.', preco, n);
      await linha(n).getByText('OK', { exact: true }).waitFor();
    }
    const opcoes = await celula('Taxa de escalation', 0).locator('option').allInnerTexts();
    if (!opcoes.includes('Civil por ano (taxa por ano)') || !opcoes.includes('INCC (índice mensal)')) throw new Error('rótulos da lista: ' + opcoes.join(' | '));
    await celula('Taxa de escalation', 0).locator('select').selectOption({ label: 'Civil por ano (taxa por ano)' }); await p.waitForTimeout(300);
    await celula('Taxa de escalation', 1).locator('select').selectOption({ label: 'INCC (índice mensal)' }); await p.waitForTimeout(300);
    await data('Data-base do preço', '2027-01-01', 0); await data('Data do gasto', '2029-01-01', 0);
    await data('Data-base do preço', '2026-01-15', 1); await data('Data do gasto', '2026-04-02', 1);
  });

  let t0, t1, esc0;
  await passo('o escalation segue a curva de cada taxa', async () => {
    t0 = await valor('Total geral (R$)', 0); t1 = await valor('Total geral (R$)', 1);
    const f0 = Math.pow(1.06, 365 / 365.25) * Math.pow(1.04, 366 / 365.25);
    confere('taxa por ano', await valor('Escalation (R$)', 0), t0 * (f0 - 1));
    confere('índice mensal', await valor('Escalation (R$)', 1), t1 * (1.01 * 1.02 * 1.03 - 1));
    esc0 = await valor('Escalation (R$)', 0);
    await p.getByRole('button', { name: 'Dados do Mapa' }).waitFor();
    await p.screenshot({ path: `${S}/shots/escalation-curvas-grade.png` });
  });

  await passo('emitir a revisão congela as curvas; mudar a taxa depois só afeta a revisão em edição', async () => {
    await p.getByRole('button', { name: 'Emitir nova revisão' }).click();
    await p.getByRole('button', { name: 'Emitir Rev 0' }).click();
    await p.locator('.px-cab', { hasText: 'PX-CUR-01' }).filter({ hasText: 'Rev 1' }).waitFor();
    await U.aba(p, 'Escalation');
    const c = cartao('Civil por ano');
    await c.getByLabel('Taxa de 2027 (%)').fill('10');
    await c.getByRole('button', { name: 'Salvar' }).click(); await p.getByText('Civil por ano salva.').waitFor(); await p.waitForTimeout(800);
    await p.goto(urlPx); await linha(0).waitFor(); await lerCab(); await p.waitForTimeout(500);
    const f1 = Math.pow(1.10, 365 / 365.25) * Math.pow(1.04, 366 / 365.25);
    confere('Rev 1 usa a taxa nova', await valor('Escalation (R$)', 0), t0 * (f1 - 1));
    await p.goto(urlPx + '?rev=0'); await linha(0).waitFor(); await lerCab(); await p.waitForTimeout(500);
    confere('Rev 0 mantém a taxa da emissão', await valor('Escalation (R$)', 0), esc0);
    confere('Rev 0 mantém o índice', await valor('Escalation (R$)', 1), t1 * (1.01 * 1.02 * 1.03 - 1));
  });

  await b.close();
  console.log('Roteiro curvas concluído.');
})();
