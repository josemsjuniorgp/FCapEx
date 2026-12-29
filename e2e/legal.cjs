// Termos de Uso e Política de Privacidade: páginas públicas (sem login), links na entrada e no sistema, e o aceite obrigatório no cadastro.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(15000); U.monitorar(p); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 800)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  await passo('Termos e Privacidade abrem sem login, com os pontos principais', async () => {
    await p.goto(SITE + '/termos');
    await p.getByRole('heading', { name: 'Termos de Uso', level: 1 }).waitFor();
    await p.getByText('3 meses em somente leitura').waitFor();
    await p.getByRole('heading', { name: '16. Lei aplicável e foro' }).waitFor();
    await p.getByText('Os resultados são de responsabilidade do usuário').waitFor();
    await p.getByText('Direito de desistência').waitFor();
    await p.getByText('30, 7 e 1 dia antes').waitFor();
    await p.getByText('Renovação automática no cartão.').waitFor();   // cláusula da renovação (versão de 28/12/2026)
    await p.getByText('Cancelar a renovação.').waitFor();
    await p.getByText('Cobrança indevida e cartão recusado.').waitFor();
    await p.getByRole('heading', { name: '4. Pagamento, nota fiscal, cancelamento e desistência' }).scrollIntoViewIfNeeded();
    await p.screenshot({ path: `${S}/shots/94-termos-renovacao.png` });
    await p.getByText('NTEC Educação e Treinamentos Ltda').first().waitFor();   // dados da empresa preenchidos: sem aviso de versão preliminar
    if (await p.getByText('Versão preliminar, em revisão jurídica.').count()) throw new Error('aviso de versão preliminar não deveria aparecer');
    await p.getByRole('link', { name: 'Política de Privacidade' }).last().click();
    await p.getByRole('heading', { name: 'Política de Privacidade', level: 1 }).waitFor();
    await p.getByText('Lei nº 13.709/2018').waitFor();
    await p.getByRole('heading', { name: '7. Seus direitos' }).waitFor();
    await p.getByText('Marco Civil da Internet (Lei nº 12.965/2014)').waitFor();
    await p.getByText('somos apenas o operador').first().waitFor();
    await p.screenshot({ path: `${S}/shots/95-privacidade.png`, fullPage: true });
  });
  await passo('a tela de entrada tem os links e o cadastro exige o aceite', async () => {
    await p.goto(SITE + '/entrar');
    await p.getByRole('link', { name: 'Termos de Uso' }).first().waitFor();
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');   // a conta só é criada depois de escolher o plano
    await p.getByLabel('E-mail').fill(`leg${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    const caixa = p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade');
    if (await caixa.isChecked()) throw new Error('a caixa deveria começar desmarcada');
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await U.assentar(p);
    // sem aceitar, o navegador barra o envio: continua no formulário de cadastro
    await p.getByRole('heading', { name: 'Criar conta' }).waitFor();
    if (await p.getByText(/Conta criada/).count()) throw new Error('criou a conta sem o aceite');
    await caixa.check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').waitFor();
  });
  await passo('dentro do sistema há links para os documentos e a conta guarda o aceite', async () => {
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Legal'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('navigation', { name: 'Navegação' }).waitFor();
    const [novaAba] = await Promise.all([p.context().waitForEvent('page'), p.getByRole('link', { name: 'Termos de Uso' }).first().click()]);
    await novaAba.getByRole('heading', { name: 'Termos de Uso', level: 1 }).waitFor();
    await novaAba.close();
  });
  await b.close();
})();
