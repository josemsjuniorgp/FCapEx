// Acesso por projeto (plano Empresa): cada pessoa só vê e edita os projetos liberados pelo administrador.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
const sufixo = Date.now();
const email = n => `${n}${sufixo}@teste.dev`;
const SENHA = 'senha-acesso-1';
(async () => {
  const b = await chromium.launch();
  const nova = async () => { const c = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 }); const p = await c.newPage(); p.setDefaultTimeout(15000); U.monitorar(p); p.on('pageerror', e => console.log('  [erro de página]', e.message)); return p; };
  let p;
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; await p.screenshot({ path: `${S}/shots/erro-acesso.png` }).catch(() => {}); } };
  const nav = () => p.getByRole('navigation', { name: 'Navegação' });
  const criarConta = async e => {
    await p.goto(SITE + '/entrar');
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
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
  // projetos de TODOS os clientes que a pessoa enxerga (a tela mostra um cliente por vez)
  const projetosVisiveis = async () => {
    await nav().getByRole('link', { name: 'Projetos', exact: true }).click(); await U.assentar(p);
    const nomes = [], n = await p.locator('.cli-btn').count();
    for (let i = 0; i < n; i++) { await p.locator('.cli-btn').nth(i).click(); await p.waitForTimeout(250); nomes.push(...await p.locator('.proj-nome').allTextContents()); }
    return nomes;
  };

  // duas pessoas criam conta antes de serem convidadas
  for (const n of ['rita', 'tiago']) { p = await nova(); await passo(`${n}: cria a conta`, () => criarConta(email(n))); await p.context().close(); }

  // o administrador monta dois clientes, dois projetos
  p = await nova();
  await passo('administrador cria conta e empresa', async () => {
    await criarConta(email('adm'));
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Acesso');
    await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('heading', { name: 'Projetos' }).waitFor();
  });
  let urlDois = '';
  for (const [cli, proj] of [['Cliente Um', 'Projeto Um'], ['Cliente Dois', 'Projeto Dois']]) {
    await passo(`administrador cria ${proj}`, async () => {
      await p.getByRole('button', { name: '+ Novo cliente' }).click();
      await p.getByPlaceholder('Nome do cliente').fill(cli);
      await p.getByRole('button', { name: 'Criar cliente' }).click();
      await p.getByRole('button', { name: new RegExp(cli) }).first().click();   // o cliente novo precisa ser escolhido na lista
      await p.getByRole('heading', { name: cli }).waitFor();
      await p.getByRole('button', { name: 'Novo projeto' }).click();
      await p.getByPlaceholder('Nome do projeto').fill(proj);
      await p.getByRole('button', { name: 'Criar projeto' }).click();
      await p.getByRole('heading', { name: proj }).waitFor();
      if (proj === 'Projeto Dois') {   // abre o projeto só para guardar o endereço dele
        await p.locator('article', { hasText: proj }).getByRole('button', { name: 'Abrir projeto' }).click();
        await p.getByRole('tab', { name: 'CapEx' }).waitFor(); urlDois = p.url();
      }
      await nav().getByRole('link', { name: 'Projetos', exact: true }).click();
    });
  }
  await passo('Equipe: o convite oferece os projetos, começando sem nenhum liberado', async () => {
    await nav().getByRole('link', { name: 'Equipe' }).click();
    await p.getByText('Projetos que esta pessoa poderá acessar').waitFor();
    await p.getByText('Nenhum projeto marcado').waitFor();
    await p.screenshot({ path: `${S}/shots/acesso-1-convite.png` });
  });
  await passo('convida a Rita: orçamentista só no Projeto Um', async () => {
    await p.getByPlaceholder('e-mail da pessoa').fill(email('rita'));
    await p.locator('.card.row select').selectOption({ label: 'Orçamentista' });
    await p.getByLabel('Papel em Projeto Um').selectOption('orcamentista');
    await p.getByRole('button', { name: 'Convidar' }).click();
    await p.getByText(`${email('rita')} já tinha conta e entrou na equipe.`).waitFor();
  });
  await passo('convida o Tiago: leitura no Projeto Um e orçamentista no Projeto Dois', async () => {
    await p.getByPlaceholder('e-mail da pessoa').fill(email('tiago'));
    await p.locator('.card.row select').selectOption({ label: 'Somente leitura' });
    await p.getByLabel('Papel em Projeto Um').selectOption('leitura');
    await p.getByLabel('Papel em Projeto Dois').selectOption('orcamentista');
    await p.getByRole('button', { name: 'Convidar' }).click();
    await p.getByText(`${email('tiago')} já tinha conta e entrou na equipe.`).waitFor();
  });
  await passo('a lista da Equipe resume o acesso de cada um', async () => {
    const linha = e => p.locator('tr', { hasText: email(e) });
    await linha('rita').getByText('1 projeto').waitFor();
    await linha('tiago').getByText('2 projetos').waitFor();
    await p.screenshot({ path: `${S}/shots/acesso-2-equipe.png` });
  });
  await p.context().close();

  // Rita: só o Projeto Um
  await passo('Rita entra', () => entrar(email('rita'), 'Orçamentista'));
  await passo('Rita vê só o Projeto Um e o cliente dele', async () => {
    const nomes = await projetosVisiveis();
    if (nomes.join('|') !== 'Projeto Um') throw new Error('projetos: ' + nomes.join('|'));
    if (await p.getByText('Cliente Dois').count()) throw new Error('vê o Cliente Dois');
    await p.screenshot({ path: `${S}/shots/acesso-3-rita.png` });
  });
  await passo('Rita edita o Projeto Um (cria Mapa) e não tem Carteira', async () => {
    await p.getByRole('button', { name: 'Abrir projeto' }).first().click();
    await p.getByRole('tab', { name: 'CapEx' }).click();
    await p.getByRole('button', { name: 'Novo Mapa de Preços' }).waitFor();
    if (await nav().getByRole('link', { name: 'Carteira de Investimentos' }).count()) throw new Error('o menu mostra a Carteira');
  });
  await passo('Rita não abre o Projeto Dois nem pelo endereço', async () => {
    await p.goto(urlDois);
    await p.getByText('Projeto não encontrado').waitFor();
  });
  await passo('Rita cria um projeto e passa a enxergá-lo e editá-lo', async () => {
    await p.goto(SITE + '/');
    await p.locator('.cli-btn').first().click();
    await p.getByRole('button', { name: 'Novo projeto' }).click();
    await p.getByPlaceholder('Nome do projeto').fill('Projeto da Rita');
    await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Projeto da Rita' }).waitFor();
    const nomes = await projetosVisiveis();
    if (!nomes.includes('Projeto da Rita')) throw new Error('não aparece: ' + nomes.join('|'));
    await p.locator('article', { hasText: 'Projeto da Rita' }).getByRole('button', { name: 'Abrir projeto' }).click();
    await p.getByRole('tab', { name: 'CapEx' }).click();
    await p.getByRole('button', { name: 'Novo Mapa de Preços' }).waitFor();
  });
  await p.context().close();

  // Tiago: leitura num projeto, orçamentista no outro
  await passo('Tiago entra', () => entrar(email('tiago'), 'Somente leitura'));
  await passo('Tiago vê os dois projetos, menos o que a Rita criou', async () => {
    const nomes = await projetosVisiveis();
    if (!nomes.includes('Projeto Um') || nomes.includes('Projeto da Rita')) throw new Error('projetos: ' + nomes.join('|'));
    await p.getByText('Cliente Dois').first().waitFor();
  });
  await passo('Tiago: Projeto Um só leitura; Projeto Dois edita', async () => {
    await p.getByRole('button', { name: /Cliente Um/ }).first().click();
    await p.locator('article', { hasText: 'Projeto Um' }).getByRole('button', { name: 'Abrir projeto' }).click();
    await p.getByRole('tab', { name: 'CapEx' }).click();
    await p.getByRole('heading', { name: 'Projeto Um' }).waitFor();
    if (await p.getByRole('button', { name: 'Novo Mapa de Preços' }).count()) throw new Error('leitura vê "Novo Mapa de Preços"');
    await p.goto(urlDois);
    await p.getByRole('tab', { name: 'CapEx' }).click();
    await p.getByRole('button', { name: 'Novo Mapa de Preços' }).waitFor();
  });
  await p.context().close();

  // o administrador muda o acesso
  await passo('administrador entra', () => entrar(email('adm'), 'Administrador'));
  await passo('administrador libera todos os projetos para a Rita', async () => {
    await nav().getByRole('link', { name: 'Equipe' }).click();
    await p.locator('tr', { hasText: email('rita') }).getByRole('button', { name: 'Gerenciar acesso' }).click();
    await p.getByRole('dialog').getByRole('radio', { name: /Todos os projetos/ }).check();
    await p.screenshot({ path: `${S}/shots/acesso-4-gerenciar.png` });
    await p.getByRole('button', { name: 'Salvar acesso' }).click();
    await p.getByText('Acesso atualizado.').waitFor();
    await p.locator('tr', { hasText: email('rita') }).getByText('Todos os projetos').waitFor();
  });
  await passo('administrador tira todo o acesso do Tiago', async () => {
    await p.locator('tr', { hasText: email('tiago') }).getByRole('button', { name: 'Gerenciar acesso' }).click();
    await p.getByRole('dialog').getByLabel('Papel em Projeto Um').selectOption('');
    await p.getByRole('dialog').getByLabel('Papel em Projeto Dois').selectOption('');
    await p.getByRole('button', { name: 'Salvar acesso' }).click();
    await p.getByText('Acesso atualizado.').waitFor();
    await p.locator('tr', { hasText: email('tiago') }).getByText('Nenhum projeto').waitFor();
  });
  await p.context().close();
  await passo('Rita agora vê todos os projetos', async () => {
    await entrar(email('rita'), 'Orçamentista');
    const nomes = await projetosVisiveis();
    if (!(nomes.includes('Projeto Um') && nomes.includes('Projeto Dois') && nomes.includes('Projeto da Rita'))) throw new Error('projetos: ' + nomes.join('|'));
  });
  await p.context().close();
  await passo('Tiago, sem projetos, não vê nada', async () => {
    await entrar(email('tiago'), 'Somente leitura');
    const nomes = await projetosVisiveis();
    if (nomes.length) throw new Error('ainda vê: ' + nomes.join('|'));
    await p.screenshot({ path: `${S}/shots/acesso-5-sem-projetos.png` });
  });
  console.log('FIM');
  await b.close();
})();
