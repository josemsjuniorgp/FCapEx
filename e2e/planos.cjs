// Planos e limites: empresa no plano Grátis (1 projeto, 30 linhas por Mapa, 1 usuário), página "Plano" e pedido de upgrade.
// O banco local de testes cria empresas "ilimitado"; aqui a empresa é colocada no Grátis por SQL logo depois de criada.
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const U = require('./util.cjs');
const S = process.argv[2];
const sql = q => execSync(`docker exec supabase_db_FCapEx psql -U postgres -tA -c "${q.replace(/"/g, '\\"')}"`).toString().trim();
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }); p.setDefaultTimeout(10000);
  const erros = [];
  p.on('pageerror', e => erros.push('pageerror: ' + e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText()).slice(0, 500)); await p.screenshot({ path: `${S}/shots/erro-planos.png` }); throw e; } };
  const email = `plano${Date.now()}@teste.dev`;
  const nomeEmpresa = `Empresa Plano ${Date.now()}`;
  const menu = nome => U.nav(p).getByRole('link', { name: nome, exact: true });

  await p.goto('http://127.0.0.1:5173/entrar');
  await passo('conta e empresa nova; a empresa é colocada no plano Grátis', async () => {
    await p.goto('http://127.0.0.1:5173' + '/entrar?criar=1&plano=gratis');   // a conta só é criada depois de escolher o plano
    await p.getByLabel('E-mail').fill(email); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByText('Cadastre sua empresa').waitFor();
    await p.getByPlaceholder('Nome da empresa').fill(nomeEmpresa);
    await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('heading', { name: 'Projetos' }).waitFor();
    sql(`update public.empresas set plano = 'gratis' where nome = '${nomeEmpresa}'`);
    await p.reload(); await p.getByRole('heading', { name: 'Projetos' }).waitFor();
  });
  await passo('página Plano: Grátis, uso e comparação dos planos', async () => {
    await menu('Plano').click();
    await p.getByRole('heading', { name: `Plano · ${nomeEmpresa}` }).waitFor();
    await p.locator('.pill', { hasText: 'Grátis' }).first().waitFor();
    for (const t of ['0 de 1 projeto', '1 de 1 pessoa', '0 de 30 linhas']) await p.getByText(t, { exact: true }).waitFor();
    await p.getByText('R$ 1.490').waitFor(); await p.getByText('R$ 350').first().waitFor();
    await p.getByText('Nada é apagado quando você chega ao limite').waitFor();
    await p.screenshot({ path: `${S}/shots/planos-1-pagina.png` });
  });
  await passo('o primeiro projeto entra; o segundo é barrado com aviso claro', async () => {
    await menu('Projetos').click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click();
    await p.getByPlaceholder('Nome do cliente').fill('Cliente Plano');
    await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('heading', { name: 'Cliente Plano' }).waitFor();
    await p.getByRole('button', { name: 'Novo projeto' }).click();
    await p.getByPlaceholder('Nome do projeto').fill('Projeto Um');
    await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Projeto Um' }).waitFor();
    await menu('Projetos').click();
    await p.getByText('O plano Grátis permite 1 projeto nesta empresa').waitFor();
    if (!(await p.getByRole('button', { name: 'Novo projeto' }).isDisabled())) throw new Error('"Novo projeto" deveria estar desabilitado');
    await p.screenshot({ path: `${S}/shots/planos-2-projeto.png` });
  });
  await passo('Equipe: convidar fica desabilitado com aviso (1 usuário no Grátis)', async () => {
    await menu('Equipe').click();
    await p.getByText('O plano Grátis permite 1 usuário na empresa').waitFor();
    await p.getByPlaceholder('e-mail da pessoa').fill('outra@teste.dev');
    if (!(await p.getByRole('button', { name: 'Convidar' }).isDisabled())) throw new Error('"Convidar" deveria estar desabilitado');
  });
  await passo('a função de convite também barra antes de mandar o e-mail (chamada direta, sem a tela)', async () => {
    const anon = JSON.parse(execSync('npx supabase status -o json 2>/dev/null', { cwd: __dirname + '/..' }).toString()).ANON_KEY;
    const login = await (await fetch('http://127.0.0.1:54321/auth/v1/token?grant_type=password', {
      method: 'POST', headers: { apikey: anon, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'senha-teste-123' }) })).json();
    const emp = sql(`select id from public.empresas where nome = '${nomeEmpresa}'`);
    const r = await fetch('http://127.0.0.1:54321/functions/v1/convidar', {
      method: 'POST', headers: { apikey: anon, Authorization: 'Bearer ' + login.access_token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ empresa_id: emp, email: `intruso${Date.now()}@teste.dev`, papel: 'leitura' }) });
    const corpo = await r.json();
    if (r.status !== 403 || !/O plano Grátis permite 1 usuário/.test(corpo.erro || '')) throw new Error('esperava 403 do limite; veio ' + r.status + ' ' + JSON.stringify(corpo));
    if (sql(`select count(*) from public.membros m join public.empresas e on e.id = m.empresa_id where e.nome = '${nomeEmpresa}'`) !== '1') throw new Error('a equipe não deveria ter mudado');
  });
  await passo('biblioteca e Mapa para testar as linhas', async () => {
    await menu('Biblioteca').click();
    await p.getByPlaceholder('Nova pasta').fill('Quantidades');
    await p.getByRole('button', { name: 'Criar pasta' }).click();
    await p.getByRole('button', { name: /Quantidades/ }).first().click();
    await p.locator('input[type=file]').setInputFiles(`${S}/PQ-Teste_Rev0.xlsx`);
    await p.getByText('PQ-Teste_Rev0.xlsx', { exact: true }).waitFor();
    await p.locator('input[type=file]').setInputFiles(`${S}/PQ-Grande.xlsx`);
    await p.getByText('PQ-Grande.xlsx', { exact: true }).waitFor();
    await menu('Projetos').click();
    await U.capex(p); await p.getByRole('button', { name: 'Novo Mapa de Preços' }).click();
    await p.getByPlaceholder('Ex.: A1-1000-G-PB-0001').fill('PX-0001');
    await p.getByPlaceholder('Ex.: Estimativa classe 3').fill('Mapa do Grátis');
    await p.getByRole('button', { name: 'Criar Mapa' }).click();
    await p.locator('.px-cab', { hasText: 'PX-0001' }).filter({ hasText: 'Rev 0' }).waitFor();
  });
  await passo('PQ de 45 linhas não cabe em 30: aviso na tela e o botão Importar fica desabilitado', async () => {
    await p.getByRole('button', { name: 'Importar PQ' }).click();
    await p.getByRole('button', { name: /PQ-Grande\.xlsx/ }).click();
    await p.getByText(/permite até 30 linhas por Mapa de Preços e esta importação tem 45|permite até 30 linhas por Mapa de Preços\. O Mapa já tem 0 e a importação traria mais 45/).waitFor();
    if (!(await p.getByRole('button', { name: /^Importar \d+ linhas$/ }).isDisabled())) throw new Error('Importar deveria estar desabilitado');
    await p.screenshot({ path: `${S}/shots/planos-3-importar.png` });
    await p.getByRole('button', { name: 'Cancelar' }).click();
  });
  await passo('PQ pequena (6 linhas) importa normalmente', async () => {
    await p.getByRole('button', { name: 'Importar PQ' }).click();
    await p.getByRole('button', { name: /PQ-Teste_Rev0\.xlsx/ }).click();
    await p.getByRole('button', { name: /^Importar 6 linhas$/ }).click();
    await p.getByText(/4 itens importados e 2 títulos/).waitFor();
    await p.locator('table.grid tbody tr').nth(5).waitFor();
  });
  await passo('"Substituir" com PQ grande também é barrado, ANTES de apagar: o Mapa continua com as 6 linhas', async () => {
    await p.getByRole('button', { name: 'Importar PQ' }).click();
    await p.getByRole('button', { name: /PQ-Grande\.xlsx/ }).click();
    await p.getByLabel(/Substituir todos os itens do Mapa/).check();
    await p.getByText(/esta importação tem 45\. Nada foi alterado/).waitFor();
    if (!(await p.getByRole('button', { name: /^Importar \d+ linhas$/ }).isDisabled())) throw new Error('Importar deveria estar desabilitado');
    await p.getByRole('button', { name: 'Cancelar' }).click();
    if (await p.locator('table.grid tbody tr').count() !== 6) throw new Error('o Mapa perdeu linhas');
  });
  await passo('inserir linhas até 30; a 31ª é recusada com a mensagem do plano', async () => {
    for (let i = 0; i < 24; i++) {
      await p.getByRole('button', { name: 'Inserir item' }).click();
      await p.waitForFunction(n => document.querySelectorAll('table.grid tbody tr').length === n, 7 + i);
    }
    await p.getByRole('button', { name: 'Inserir item' }).click();
    await p.getByText('O plano Grátis permite até 30 linhas por Mapa de Preços').first().waitFor();
    if (await p.locator('table.grid tbody tr').count() !== 30) throw new Error('deveria ter 30 linhas');
    if (sql(`select count(*) from public.itens i join public.empresas e on e.id = i.empresa_id where e.nome = '${nomeEmpresa}'`) !== '30') throw new Error('o banco deveria ter 30 linhas');
  });
  await passo('página Plano mostra o uso no limite', async () => {
    await menu('Plano').click();
    for (const t of ['1 de 1 projeto', '30 de 30 linhas']) await p.getByText(t, { exact: true }).waitFor();
    await p.locator('.uso-barra.cheia').first().waitFor();
    await p.screenshot({ path: `${S}/shots/planos-4-uso.png` });
  });
  await passo('pedir contratação: o pedido chega ao banco com a origem "dentro do sistema"', async () => {
    await p.getByRole('button', { name: 'Pedir contratação ou upgrade' }).click();
    await p.getByLabel('Seu nome').fill('Alice Teste');
    await p.getByLabel('Assunto').selectOption('empresa');
    await p.getByLabel(/Número de usuários/).fill('4');
    await p.getByRole('button', { name: 'Enviar pedido' }).click();
    await p.getByText('Pedido enviado. Vamos responder por e-mail.').waitFor();
    const l = sql(`select nome || '|' || email || '|' || empresa || '|' || interesse || '|' || usuarios || '|' || (mensagem like '[Pedido feito dentro do sistema]%') from public.contatos_comerciais where email = '${email}'`);
    if (l !== `Alice Teste|${email}|${nomeEmpresa}|empresa|4|true`) throw new Error('pedido gravado: ' + l);
  });
  await passo('quem assina o plano Empresa não vê "Plano" no menu lateral (e o plano Grátis vê)', async () => {
    await menu('Plano').waitFor();
    sql(`update public.empresas set plano = 'empresa' where nome = '${nomeEmpresa}'`);
    await p.reload(); await p.getByRole('heading', { name: /^Plano · / }).waitFor();
    await menu('Equipe').waitFor();
    await p.waitForTimeout(800);
    if (await menu('Plano').count()) throw new Error('o menu não deveria mostrar "Plano" no plano Empresa');
  });
  await passo('ao mudar para "Sem limites", a mesma PQ de 45 linhas passa', async () => {
    sql(`update public.empresas set plano = 'ilimitado' where nome = '${nomeEmpresa}'`);
    await p.reload();
    await p.getByText('Esta empresa não tem limites de uso.').waitFor();
    await menu('Projetos').click();
    await p.getByRole('button', { name: 'Novo projeto' }).waitFor();
    if (await p.getByRole('button', { name: 'Novo projeto' }).isDisabled()) throw new Error('"Novo projeto" deveria estar liberado');
    await U.capex(p); await p.getByRole('button', { name: 'Editar', exact: true }).first().click();
    await p.getByRole('button', { name: 'Importar PQ' }).click();
    await p.getByRole('button', { name: /PQ-Grande\.xlsx/ }).click();
    await p.getByLabel(/Substituir todos os itens do Mapa/).check();
    await p.getByRole('button', { name: /^Importar 45 linhas$/ }).click();
    await p.getByText(/45 itens importados/).waitFor();
  });
  if (erros.length) { console.log('✘ erros de página:', erros.join(' | ')); process.exit(1); }
  await b.close();
})().catch(() => process.exit(1));
