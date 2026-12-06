// Página inicial (landing): visitante vê a apresentação na raiz; os botões levam ao cadastro e ao login; sem rolagem lateral no celular.
const { chromium } = require('playwright');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('  [erro de página]', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; } };

  await passo('a raiz mostra a página inicial para quem não entrou', async () => {
    await p.goto(SITE);
    await p.getByRole('heading', { level: 1, name: /Do orçamento de CapEx à decisão de investimento/ }).waitFor();
    await p.getByRole('link', { name: 'Criar conta' }).first().waitFor();
    await p.screenshot({ path: `${S}/shots/landing-1-topo.png` });
  });
  await passo('as abas Orçar, Operar e Decidir trocam o conteúdo', async () => {
    const painel = p.getByRole('tabpanel');
    await p.getByRole('tab', { name: 'Operar' }).click();
    await painel.getByText('Cronograma e Gantt').waitFor();
    await p.getByRole('tab', { name: 'Decidir' }).click();
    await painel.getByText('Carteira de Investimentos').waitFor();
    await p.getByRole('tab', { name: 'Orçar' }).click();
    await painel.getByText('Maturidade e classe AACE').waitFor();
  });
  await passo('seções: planos conforme os Termos, perguntas e rodapé legal', async () => {
    for (const n of ['Grátis', 'Individual', 'Empresa']) await p.locator('#planos').getByRole('heading', { name: n, exact: true }).waitFor();
    // o card Individual também tem "Criar conta" (leva ao cadastro), além de "Pedir demonstração"
    const cardInd = p.locator('#planos article', { hasText: 'Individual' });
    await cardInd.getByRole('link', { name: 'Pedir demonstração' }).waitFor();
    if ((await cardInd.getByRole('link', { name: 'Criar conta' }).getAttribute('href')) !== '/entrar?criar=1&plano=individual') throw new Error('"Criar conta" do card Individual deveria levar a /entrar?criar=1&plano=individual');
    for (const t of ['Uma pessoa em cada papel: Administrador, Orçamentista, Gerência e Somente leitura', 'Projetos e acessos ilimitados'])
      await p.locator('#planos strong', { hasText: t }).waitFor();                                    // itens em negrito
    if (await p.locator('#planos .lp-checks').nth(2).locator('li').first().innerText() !== 'Projetos e acessos ilimitados') throw new Error('o plano Empresa deveria começar por "Projetos e acessos ilimitados"');
    for (const t of ['R$ 1.490', '1 usuário = 4 pessoas', 'R$ 400', 'R$ 350 por usuário/mês']) await p.locator('#planos').getByText(t).first().waitFor();
    const d = p.locator('#perguntas details').first(); await d.locator('summary').click();
    if (!(await d.evaluate(e => e.open))) throw new Error('a pergunta não abriu');
    await p.getByRole('link', { name: 'Termos de Uso' }).waitFor();
    await p.locator('#planos').scrollIntoViewIfNeeded();
    await p.screenshot({ path: `${S}/shots/landing-2-planos.png` });
  });
  await passo('a conta só é criada depois de escolher o plano: botões gerais levam aos planos; cada card leva ao cadastro com o plano', async () => {
    await p.goto(SITE);
    const topo = p.locator('.lp-topo').getByRole('link', { name: /Criar conta\s*,\s*escolha seu plano/ });
    if ((await topo.getAttribute('href')) !== '#planos') throw new Error('o botão do topo deveria levar a #planos');
    await topo.click();
    await p.waitForFunction(() => { const r = document.getElementById('planos').getBoundingClientRect(); return r.top < innerHeight * 0.6 && r.bottom > 0; });
    for (const rotulo of await p.locator('main a', { hasText: /Criar conta\s*,\s*escolha seu plano/ }).all()) if ((await rotulo.getAttribute('href')) !== '#planos') throw new Error('botão geral fora dos planos');
    // card Grátis
    await p.locator('#planos article', { hasText: 'Grátis' }).getByRole('link', { name: 'Criar conta' }).click();
    await p.getByRole('heading', { name: 'Criar conta', level: 1 }).waitFor();
    await p.getByText('Plano escolhido:').waitFor();
    if (await p.getByText(/Enquanto isso, sua conta começa no plano Grátis/).count()) throw new Error('plano Grátis não precisa do aviso de contratação');
    // card Individual: avisa que a contratação é combinada e a conta começa no Grátis
    await p.goto(SITE);
    await p.locator('#planos article', { hasText: 'Individual' }).getByRole('link', { name: 'Criar conta' }).click();
    await p.getByText(/A contratação do plano Individual é combinada por e-mail/).waitFor();
    // "trocar" volta aos planos
    await p.getByRole('link', { name: 'trocar' }).click();
    await p.locator('#planos').waitFor();
    await p.waitForFunction(() => document.getElementById('planos').getBoundingClientRect().top < innerHeight * 0.6);
  });
  await passo('cadastro sem plano escolhido não mostra o formulário; leva à escolha do plano', async () => {
    await p.goto(SITE + '/entrar?criar=1');
    await p.getByRole('heading', { name: 'Escolha seu plano', level: 1 }).waitFor();
    if (await p.getByLabel('Senha').count()) throw new Error('o formulário de cadastro não deveria aparecer sem plano');
    await p.getByRole('link', { name: 'Ver os planos' }).click();
    await p.locator('#planos').waitFor();
    await p.waitForFunction(() => document.getElementById('planos').getBoundingClientRect().top < innerHeight * 0.6);
    // plano inválido na URL também não abre o cadastro
    await p.goto(SITE + '/entrar?criar=1&plano=inventado');
    await p.getByRole('heading', { name: 'Escolha seu plano', level: 1 }).waitFor();
  });
  await passo('Entrar leva ao login; no login, "Não tem conta?" leva aos planos; dá para voltar ao site', async () => {
    await p.goto(SITE);
    await p.locator('.lp-topo').getByRole('link', { name: 'Entrar' }).click();
    await p.getByRole('heading', { name: 'Entrar', level: 1 }).waitFor();
    await p.getByRole('link', { name: 'Não tem conta? Escolha seu plano' }).click();
    await p.locator('#planos').waitFor();
    await p.goto(SITE + '/entrar');
    const volta = p.getByRole('link', { name: /Conhecer o FCapEx/ });
    await p.locator('form.card').screenshot({ path: `${S}/shots/entrar-botoes.png` });
    if (!(await volta.getAttribute('class')).split(' ').includes('btn')) throw new Error('"Conhecer o FCapEx" deveria ser um botão padrão (.btn)');
    await volta.click();
    await p.getByRole('heading', { level: 1, name: /Do orçamento de CapEx/ }).waitFor();
  });
  await passo('formulário "Pedir demonstração": envia, confirma e o pedido fica gravado (e o botão do plano escolhe o assunto)', async () => {
    const { execSync } = require('child_process');
    const chave = JSON.parse(execSync('npx supabase status -o json 2>/dev/null', { cwd: __dirname + '/..' }).toString()).SERVICE_ROLE_KEY;
    const unico = `lead${Date.now()}@teste.dev`;
    await p.goto(SITE);
    await p.locator('#planos').getByRole('link', { name: 'Pedir demonstração' }).nth(1).click();   // plano Empresa
    const form = p.locator('#contato form');
    await form.getByLabel('Nome', { exact: true }).fill('Maria Teste');
    await form.getByLabel('E-mail', { exact: true }).fill(unico);
    await form.getByRole('textbox', { name: /^Empresa/ }).fill('Mineração Exemplo');
    await form.getByLabel(/Número de usuários/).fill('8');
    await form.getByRole('textbox', { name: /^Mensagem/ }).fill('Quero conhecer o plano Empresa.');
    if ((await form.getByLabel('Assunto').inputValue()) !== 'empresa') throw new Error('o botão do plano Empresa deveria escolher o assunto "Plano Empresa"');
    await p.screenshot({ path: `${S}/shots/landing-4-contato.png` });
    // sem aceitar a privacidade o navegador não deixa enviar
    await form.getByRole('button', { name: 'Enviar pedido' }).click();
    if (await p.getByText('Pedido recebido').count()) throw new Error('enviou sem o aceite da privacidade');
    await form.getByLabel(/Concordo que o FCapEx use estes dados/).check();
    await form.getByRole('button', { name: 'Enviar pedido' }).click();
    await p.getByText('Pedido recebido').waitFor();
    const r = await fetch('http://127.0.0.1:54321/rest/v1/contatos_comerciais?select=nome,empresa,interesse,usuarios,mensagem,email_enviado,email_erro&email=eq.' + encodeURIComponent(unico), { headers: { apikey: chave, Authorization: 'Bearer ' + chave } });
    const linhas = await r.json();
    if (linhas.length !== 1) throw new Error('pedido não gravado: ' + JSON.stringify(linhas));
    const l = linhas[0];
    if (l.nome !== 'Maria Teste' || l.empresa !== 'Mineração Exemplo' || l.interesse !== 'empresa' || l.usuarios !== 8) throw new Error('dados errados: ' + JSON.stringify(l));
    if (l.email_enviado !== false || !/RESEND_API_KEY/.test(l.email_erro || '')) throw new Error('sem a chave do Resend o aviso deveria constar como não enviado: ' + JSON.stringify(l));
    // visitante não lê a tabela pela API pública
    const anon = (await (await fetch('http://127.0.0.1:54321/rest/v1/contatos_comerciais?select=id', { headers: { apikey: process.env.ANON || '' } })).text());
    if (/Maria|lead/.test(anon)) throw new Error('a tabela ficou legível ao público');
  });
  await passo('o campo-isca descarta pedidos de robôs sem gravar', async () => {
    const { execSync } = require('child_process');
    const chave = JSON.parse(execSync('npx supabase status -o json 2>/dev/null', { cwd: __dirname + '/..' }).toString()).SERVICE_ROLE_KEY;
    const robo = `robo${Date.now()}@teste.dev`;
    await p.goto(SITE);
    const form = p.locator('#contato form');
    await form.getByLabel('Nome', { exact: true }).fill('Robô'); await form.getByLabel('E-mail', { exact: true }).fill(robo);
    await form.getByLabel(/Concordo que o FCapEx use estes dados/).check();
    await form.locator('.lp-isca input').fill('http://spam', { force: true });
    await form.getByRole('button', { name: 'Enviar pedido' }).click();
    await p.getByText('Pedido recebido').waitFor();
    const linhas = await (await fetch('http://127.0.0.1:54321/rest/v1/contatos_comerciais?select=id&email=eq.' + encodeURIComponent(robo), { headers: { apikey: chave, Authorization: 'Bearer ' + chave } })).json();
    if (linhas.length !== 0) throw new Error('o pedido do robô foi gravado');
  });
  await passo('outros endereços sem login continuam pedindo entrada', async () => {
    await p.goto(SITE + '/biblioteca'); await p.getByRole('heading', { name: 'Entrar', level: 1 }).waitFor();
  });
  await passo('no celular não há rolagem lateral e o menu cabe', async () => {
    const m = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
    const q = await m.newPage(); q.setDefaultTimeout(15000);
    await q.goto(SITE);
    await q.getByRole('heading', { level: 1, name: /Do orçamento de CapEx/ }).waitFor();
    const sobra = await q.evaluate(() => { const el = document.querySelector('.lp'); return el.scrollWidth - el.clientWidth; });
    if (sobra > 1) throw new Error('rolagem lateral de ' + sobra + 'px');
    await q.screenshot({ path: `${S}/shots/landing-3-celular.png` });
    await q.locator('.lp').evaluate(el => el.scrollTo(0, el.scrollHeight));
    await q.getByRole('link', { name: 'Privacidade', exact: true }).waitFor();
    await m.close();
  });
  console.log('FIM');
  await b.close();
})();
