// Papéis da empresa: o que cada um vê e pode fazer (Carteira de Investimentos e edição).
const { chromium } = require('playwright');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
const sufixo = Date.now();
const email = n => `${n}${sufixo}@teste.dev`;
const SENHA = 'senha-papeis-1';
(async () => {
  const b = await chromium.launch();
  const nova = async () => { const c = await b.newContext({ viewport: { width: 1280, height: 860 } }); const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('  [erro de página]', e.message)); return p; };
  let p;
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; } };
  const nav = () => p.getByRole('navigation', { name: 'Navegação' });
  const criarConta = async (e) => {
    await p.goto(SITE + '/entrar');
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');   // a conta só é criada depois de escolher o plano
    await p.getByLabel('E-mail').fill(e); await p.getByLabel('Senha').fill(SENHA);
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').waitFor();
  };
  const entrar = async (e, papel) => {
    p = await nova(); await p.goto(SITE + '/entrar');
    await p.getByLabel('E-mail').fill(e); await p.getByLabel('Senha').fill(SENHA);
    await p.getByRole('button', { name: 'Entrar', exact: true }).click();
    await p.locator('.conta-cab small', { hasText: papel }).waitFor();
  };

  // três pessoas criam conta (ainda sem empresa)
  for (const n of ['orc', 'ger', 'leit']) { p = await nova(); await passo(`${n}: cria a conta`, () => criarConta(email(n))); await p.context().close(); }

  // o administrador monta a equipe
  p = await nova();
  await passo('administrador cria conta e empresa', async () => {
    await criarConta(email('adm'));
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Papéis');
    await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('heading', { name: 'Projetos' }).waitFor();
  });
  await passo('a lista de papéis mostra Gerência e não mostra Revisor', async () => {
    await nav().getByRole('link', { name: 'Equipe' }).click();
    await p.locator('.card.row select option').first().waitFor({ state: 'attached' });   // espera a tela carregar antes de ler a lista
    const ops = await p.locator('.card.row select option').allTextContents();
    if (ops.join('|') !== 'Administrador|Orçamentista|Gerência|Somente leitura') throw new Error('opções: ' + ops.join('|'));
  });
  for (const [n, rotulo] of [['orc', 'Orçamentista'], ['ger', 'Gerência'], ['leit', 'Somente leitura']]) {
    await passo(`administrador adiciona ${n} como ${rotulo}`, async () => {
      await p.getByPlaceholder('e-mail da pessoa').fill(email(n));
      await p.locator('.card.row select').selectOption({ label: rotulo });
      await p.getByRole('radio', { name: /Todos os projetos/ }).check();   // este roteiro testa os papéis da empresa; o acesso por projeto tem o roteiro "acesso"
      await p.getByRole('button', { name: 'Convidar' }).click();
      await p.getByText(`${email(n)} já tinha conta e entrou na equipe.`).waitFor();
    });
  }
  await passo('administrador: vê a Carteira e pode usar "Novo estudo"', async () => {
    await nav().getByRole('link', { name: 'Carteira de Investimentos' }).click();
    await p.getByRole('heading', { name: 'Carteira de Investimentos' }).waitFor();
    await p.getByRole('button', { name: 'Novo estudo' }).waitFor();
    await nav().getByRole('link', { name: 'Padrões da empresa' }).waitFor();   // só o administrador tem o item no menu
  });
  // cria um projeto, para o Orçamentista/Gerência/Leitura terem o que abrir
  await passo('administrador cria um cliente e um projeto', async () => {
    await nav().getByRole('link', { name: 'Projetos', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click();
    await p.getByPlaceholder('Nome do cliente').fill('Cliente P');
    await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('heading', { name: 'Cliente P' }).waitFor();
    await p.getByRole('button', { name: 'Novo projeto' }).click();
    await p.getByPlaceholder('Nome do projeto').fill('Projeto P');
    await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Projeto P' }).waitFor();
  });
  await p.context().close();

  // Orçamentista: edita, mas não tem Carteira
  await passo('orçamentista entra', () => entrar(email('orc'), 'Orçamentista'));
  await passo('orçamentista: o menu não tem Carteira de Investimentos', async () => {
    await nav().getByRole('link', { name: 'Equipe' }).waitFor();
    if (await nav().getByRole('link', { name: 'Carteira de Investimentos' }).count()) throw new Error('o menu mostra a Carteira');
    if (await nav().getByRole('link', { name: 'Padrões da empresa' }).count()) throw new Error('o menu mostra os Padrões da empresa');
  });
  await passo('orçamentista: abrir /negocio volta para Projetos', async () => {
    await p.goto(SITE + '/negocio');
    await p.waitForURL(u => new URL(u).pathname === '/');
    await nav().getByRole('link', { name: 'Equipe' }).waitFor();
    if (await p.getByRole('heading', { name: 'Carteira de Investimentos' }).count()) throw new Error('abriu a Carteira');
  });
  await passo('orçamentista: segue editando (aba BDI libera "Novo BDI")', async () => {
    await p.getByRole('button', { name: 'Abrir projeto' }).first().click();
    await p.getByRole('tab', { name: 'BDI' }).click();
    await p.getByRole('button', { name: 'Novo BDI' }).waitFor();
  });
  await p.context().close();

  // Gerência: vê tudo, não edita
  await passo('gerência entra', () => entrar(email('ger'), 'Gerência'));
  await passo('gerência: vê a Carteira, sem "Novo estudo"', async () => {
    await nav().getByRole('link', { name: 'Carteira de Investimentos' }).click();
    await p.getByRole('heading', { name: 'Carteira de Investimentos' }).waitFor();
    await p.getByRole('button', { name: 'Exportar Excel' }).waitFor();
    if (await p.getByRole('button', { name: 'Novo estudo' }).count()) throw new Error('gerência pode criar estudo');
  });
  await passo('gerência: não edita (aba BDI sem "Novo BDI")', async () => {
    await nav().getByRole('link', { name: 'Projetos', exact: true }).click();
    await p.getByRole('button', { name: 'Abrir projeto' }).first().click();
    await p.getByRole('tab', { name: 'BDI' }).click();
    await p.getByText('Você pode consultar').waitFor();
    if (await p.getByRole('button', { name: 'Novo BDI' }).count()) throw new Error('gerência vê "Novo BDI"');
  });
  await p.context().close();

  // Somente leitura: consulta, sem Carteira
  await passo('somente leitura entra', () => entrar(email('leit'), 'Somente leitura'));
  await passo('somente leitura: o menu não tem Carteira e /negocio volta para Projetos', async () => {
    if (await nav().getByRole('link', { name: 'Carteira de Investimentos' }).count()) throw new Error('o menu mostra a Carteira');
    if (await nav().getByRole('link', { name: 'Padrões da empresa' }).count()) throw new Error('o menu mostra os Padrões da empresa');
    await p.goto(SITE + '/negocio');
    await p.waitForURL(u => new URL(u).pathname === '/');
    await nav().getByRole('link', { name: 'Equipe' }).waitFor();
  });
  await passo('somente leitura: não edita (aba BDI sem "Novo BDI")', async () => {
    await p.getByRole('button', { name: 'Abrir projeto' }).first().click();
    await p.getByRole('tab', { name: 'BDI' }).click();
    await p.getByText('Você pode consultar').waitFor();
    if (await p.getByRole('button', { name: 'Novo BDI' }).count()) throw new Error('leitura vê "Novo BDI"');
  });
  console.log('FIM');
  await b.close();
})();
