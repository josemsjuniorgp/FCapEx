// Contrato da empresa (plano Empresa com usuários padrão e premium) e congelamento.
// O operador cria a empresa contratada pelo painel (mínimo de 10 usuários), o administrador convidado entra, convida usuário padrão
// (um único projeto) e premium (todos os projetos), as vagas acabam, e o operador congela e descongela a empresa.
// REGRA DO PRODUTO: nada nas telas nem nas requisições pode revelar o perfil de operação (a palavra que o identifica não aparece).
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173', MP = 'http://127.0.0.1:54324/api/v1', SENHA = 'senha-teste-123';
async function email(para, assunto) {
  for (let i = 0; i < 30; i++) {
    const l = await (await fetch(`${MP}/messages`)).json();
    const m = l.messages.find(x => x.To.some(t => t.Address === para) && (!assunto || x.Subject.includes(assunto)));
    if (m) { const d = await (await fetch(`${MP}/message/${m.ID}`)).json(); return { assunto: m.Subject, link: d.HTML.match(/href="([^"]+)"/)[1].replace(/&amp;/g, '&') }; }
    await new Promise(r => setTimeout(r, 1000));
  }
  throw new Error('e-mail não chegou para ' + para);
}
(async () => {
  const b = await chromium.launch();
  let p;
  const vazou = [];
  const semPerfil = async onde => {
    const html = await p.content();
    if (/mestre/i.test(html)) throw new Error(`o perfil de operação apareceu na página (${onde})`);
  };
  const nova = async () => {
    p = await (await b.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 })).newPage(); p.setDefaultTimeout(15000);
    p.on('pageerror', e => console.log('pageerror', e.message));
    p.on('request', r => { if (/mestre/i.test(r.url()) || /mestre/i.test(r.postData() || '')) vazou.push(r.url()); });
    return p;
  };
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 800)); await p.screenshot({ path: `${S}/shots/erro.png` }).catch(() => {}); process.exit(1); } };
  const psql = q => execFileSync('docker', ['exec', 'supabase_db_FCapEx', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], { encoding: 'utf8' }).trim();
  const t = Date.now(), operadora = `suporte${t}@teste.dev`, adm = `adm${t}@teste.dev`, padrao = `padrao${t}@teste.dev`, premium = `premium${t}@teste.dev`, extra = `extra${t}@teste.dev`;
  const empresa = `Contratada ${t}`;
  const nav = () => p.getByRole('navigation', { name: 'Navegação' });
  const card = () => p.locator('article[data-empresa]', { hasText: empresa });
  const entrar = async (e, senha = SENHA) => {
    await p.goto(SITE + '/entrar');
    await p.getByLabel('E-mail').fill(e); await p.getByLabel('Senha').fill(senha);
    await p.getByRole('button', { name: 'Entrar', exact: true }).click();
  };
  const sair = async () => {
    await p.getByRole('button', { name: 'Sair', exact: true }).click();
    await p.waitForFunction(() => !Object.keys(localStorage).some(k => /auth-token/.test(k)));
  };
  const acharCard = async () => {
    await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
    await p.getByRole('searchbox', { name: 'Buscar empresa' }).fill(empresa);
    await p.getByText('1 empresa com este filtro').waitFor();
    await card().waitFor();
  };
  const vagas = () => psql(`select usuarios_admin || '/' || usuarios_padrao || '/' || usuarios_premium || '/' || usuarios_contratados from public.empresas where nome = '${empresa}'`);

  // ---------------------------------------------------------------- o operador cria a empresa contratada
  await nova();
  await passo('conta nova vira operadora (cadastro por SQL) e cai no painel, que tem o botão "Nova empresa contratada"', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(operadora); await p.getByLabel('Senha').fill(SENHA);
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').waitFor();
    psql(`insert into public.administradores_plataforma (usuario_id) select id from auth.users where email = '${operadora}'`);
    await p.reload();
    await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
    await p.getByRole('button', { name: 'Nova empresa contratada' }).waitFor();
    await semPerfil('painel');
  });
  await passo('o contrato do plano Empresa exige no mínimo 10 usuários (padrão + premium): abaixo disso o botão fica desligado e a mensagem diz o motivo', async () => {
    await p.getByRole('button', { name: 'Nova empresa contratada' }).click();
    const d = p.getByRole('dialog', { name: 'Nova empresa contratada' });
    await d.getByLabel('Nome da empresa').fill(empresa);
    await d.getByLabel('E-mail do administrador').fill(adm);
    await d.getByLabel('Usuários padrão').fill('2'); await d.getByLabel('Usuários premium').fill('3');
    await d.getByText(/no mínimo 10 usuários \(padrão \+ premium\)\. Informado: 5/).waitFor();
    if (await d.getByRole('button', { name: 'Criar empresa e convidar' }).isEnabled()) throw new Error('com 5 usuários o botão deveria estar desligado');
    await p.screenshot({ path: `${S}/shots/contrato-1-minimo.png` });
    await d.getByLabel('Usuários padrão').fill('1'); await d.getByLabel('Usuários premium').fill('9');
    await d.getByText(/no mínimo 10/).waitFor({ state: 'detached' });
    await d.getByLabel('Usuários padrão').fill('5'); await d.getByLabel('Usuários premium').fill('5');
    await d.getByLabel('Cobrança').selectOption('anual');
    await d.getByLabel('Administradores').fill('1');
    await p.screenshot({ path: `${S}/shots/contrato-2-novo.png` });
    await d.getByRole('button', { name: 'Criar empresa e convidar' }).click();
    await p.getByText(`Empresa "${empresa}" criada e convite enviado para ${adm}.`).waitFor();
  });
  await passo('o card da empresa nova mostra o contrato (anual, 1 administrador, 5 padrão, 5 premium) e o banco guardou tudo', async () => {
    await acharCard();
    const c = card();
    await c.getByText('Anual', { exact: true }).waitFor();
    await c.getByText('Administradores 1/1', { exact: true }).waitFor();
    await c.getByText('Padrão 0/5', { exact: true }).waitFor();
    await c.getByText('Premium 0/5', { exact: true }).waitFor();
    if (vagas() !== '1/5/5/11') throw new Error('contrato errado no banco: ' + vagas());
    if (psql(`select plano from public.empresas where nome = '${empresa}'`) !== 'empresa') throw new Error('o plano não ficou Empresa');
    await p.screenshot({ path: `${S}/shots/contrato-3-card.png` });
    await semPerfil('card com contrato');
  });

  // ---------------------------------------------------------------- o administrador convidado entra e monta a equipe
  let conv;
  await passo('o e-mail de convite chega ao administrador', async () => { conv = await email(adm); if (conv.assunto !== 'Convite para o FCapEx') throw new Error('assunto: ' + conv.assunto); });
  await nova();
  await passo('o administrador cria a senha, aceita os Termos e entra na empresa contratada', async () => {
    await p.goto(conv.link);
    await p.getByRole('heading', { name: 'Bem-vindo! Crie sua senha' }).waitFor();
    await p.getByLabel('Nova senha').fill(SENHA); await p.getByLabel('Repita a senha').fill(SENHA);
    await p.getByRole('button', { name: 'Criar senha e entrar' }).click();
    await p.getByRole('heading', { name: 'Aceite os Termos de Uso' }).waitFor();
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Aceitar e continuar' }).click();
    await p.locator('.conta-cab small', { hasText: 'Administrador' }).waitFor();
    await p.getByText(empresa).first().waitFor();
    await semPerfil('administrador');
  });
  await passo('cria um cliente e dois projetos', async () => {
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente C');
    await p.getByRole('button', { name: 'Criar cliente' }).click(); await p.getByText('Cliente C', { exact: true }).first().waitFor();
    for (const n of ['Projeto A', 'Projeto B']) {
      await p.getByRole('button', { name: 'Novo projeto' }).click();
      await p.getByPlaceholder('Nome do projeto').fill(n);
      await p.getByRole('button', { name: 'Criar projeto' }).click();
      await p.getByRole('button', { name: n }).waitFor();
    }
  });
  await passo('Equipe mostra as vagas do contrato e o administrador ocupa a dele', async () => {
    await nav().getByRole('link', { name: 'Equipe', exact: true }).click();
    await p.getByRole('heading', { name: /^Equipe/ }).waitFor();
    const v = p.getByLabel('Vagas do contrato');
    await v.getByText('Administradores 1/1').waitFor();
    await v.getByText('Usuários padrão 0/5').waitFor();
    await v.getByText('Usuários premium 0/5').waitFor();
    await p.getByRole('columnheader', { name: 'Tipo' }).waitFor();
    await p.screenshot({ path: `${S}/shots/contrato-4-equipe.png` });
  });
  await passo('usuário padrão: um único projeto (não existe "Todos os projetos" e marcar um projeto desmarca o outro)', async () => {
    await p.getByPlaceholder('e-mail da pessoa').fill(padrao);
    await p.getByLabel('Papel', { exact: true }).selectOption('orcamentista');
    await p.getByLabel('Tipo de usuário').selectOption('padrao');
    await p.getByText('Usuário padrão: um único projeto.').waitFor();
    if (await p.getByLabel(/Todos os projetos/).count()) throw new Error('usuário padrão não pode ter "Todos os projetos"');
    await p.getByLabel('Papel em Projeto A').selectOption('orcamentista');
    await p.getByLabel('Papel em Projeto B').selectOption('leitura');
    if ((await p.getByLabel('Papel em Projeto A').inputValue()) !== '') throw new Error('marcar o projeto B deveria desmarcar o A');
    await p.getByLabel('Papel em Projeto A').selectOption('orcamentista');       // fica só o A
    await p.screenshot({ path: `${S}/shots/contrato-5-padrao.png` });
    await p.getByRole('button', { name: 'Convidar' }).click();
    await p.getByText(`Convite enviado para ${padrao}.`).waitFor();
    await p.getByLabel('Vagas do contrato').getByText('Usuários padrão 1/5').waitFor();
    const l = p.locator('tr', { hasText: padrao });
    await l.getByText('Usuário padrão', { exact: true }).waitFor();
    await l.getByText(/^1 projeto/).waitFor();
    if (psql(`select licenca from public.membros m join auth.users u on u.id = m.usuario_id where u.email = '${padrao}'`) !== 'padrao') throw new Error('o tipo não ficou padrão no banco');
  });
  await passo('usuário premium: pode ter todos os projetos', async () => {
    await p.getByPlaceholder('e-mail da pessoa').fill(premium);
    await p.getByLabel('Tipo de usuário').selectOption('premium');
    await p.getByLabel(/Todos os projetos/).check();
    await p.getByRole('button', { name: 'Convidar' }).click();
    await p.getByText(`Convite enviado para ${premium}.`).waitFor();
    await p.getByLabel('Vagas do contrato').getByText('Usuários premium 1/5').waitFor();
    const l = p.locator('tr', { hasText: premium });
    await l.getByText('Usuário premium', { exact: true }).waitFor();
    await l.getByText(/^Todos os projetos/).waitFor();
  });
  await passo('o usuário padrão não ganha um segundo projeto em "Gerenciar acesso"', async () => {
    await p.locator('tr', { hasText: padrao }).getByRole('button', { name: 'Gerenciar acesso' }).click();
    const d = p.getByRole('dialog');
    await d.getByText('Usuário padrão: um único projeto.').waitFor();
    await d.getByLabel('Papel em Projeto B').selectOption('leitura');              // troca o A pelo B
    await d.getByRole('button', { name: 'Salvar acesso' }).click();
    await p.getByText('Acesso atualizado.').waitFor();
    if (psql(`select count(*) from public.membros_projetos mp join auth.users u on u.id = mp.usuario_id where u.email = '${padrao}'`) !== '1') throw new Error('o usuário padrão deveria ter só 1 projeto');
    if (psql(`select p.nome from public.membros_projetos mp join auth.users u on u.id = mp.usuario_id join public.projetos p on p.id = mp.projeto_id where u.email = '${padrao}'`) !== 'Projeto B') throw new Error('o projeto deveria ter trocado para o B');
  });
  await passo('com as vagas de usuário padrão esgotadas, o convite é bloqueado com a mensagem do contrato (o banco também recusa)', async () => {
    psql(`update public.empresas set usuarios_padrao = 1, usuarios_premium = 9, usuarios_contratados = 11 where nome = '${empresa}'`);
    await p.reload();
    await p.getByRole('heading', { name: /^Equipe/ }).waitFor();
    await p.getByPlaceholder('e-mail da pessoa').fill(extra);
    await p.getByLabel('Tipo de usuário').selectOption('padrao');
    await p.getByText(/Todas as vagas de usuário padrão do contrato \(1\) estão em uso/).first().waitFor();
    if (await p.getByRole('button', { name: 'Convidar' }).isEnabled()) throw new Error('sem vaga o botão deveria estar desligado');
    await p.screenshot({ path: `${S}/shots/contrato-6-sem-vaga.png` });
    await p.getByLabel('Tipo de usuário').selectOption('premium');
    if (!await p.getByRole('button', { name: 'Convidar' }).isEnabled()) throw new Error('premium ainda tem vaga: o botão deveria ligar');
  });

  // ---------------------------------------------------------------- o operador congela e descongela
  const adminPg = p;
  await nova();
  const opPg = p;
  await passo('o operador congela a empresa com um motivo; só ele vê o motivo no card', async () => {
    await entrar(operadora);
    await acharCard();
    await card().getByRole('button', { name: 'Congelar' }).click();
    await card().getByText(/equipe continua vendo tudo/).waitFor();
    await card().getByLabel('Motivo do congelamento (só você vê)').fill('Pendência de pagamento');
    await card().locator('.confirm').getByRole('button', { name: 'Congelar empresa' }).click();
    await p.getByText(`Empresa "${empresa}" congelada.`).waitFor();
    await card().getByText(/Congelada em/).waitFor();
    await card().getByText(/Motivo: Pendência de pagamento/).waitFor();
    if (psql(`select congelada_em is not null from public.empresas where nome = '${empresa}'`) !== 't') throw new Error('não congelou no banco');
    await p.screenshot({ path: `${S}/shots/contrato-7-congelada-painel.png` });
  });
  await passo('o administrador vê a faixa de empresa congelada (sem o motivo), não cria cliente e não convida; os dados continuam à vista', async () => {
    p = adminPg;
    await p.reload();
    await p.locator('.faixa-plano').getByText(/Esta empresa está congelada/).waitFor();
    if (/Pendência de pagamento/.test(await p.content())) throw new Error('o motivo do congelamento não pode aparecer ao cliente');
    await nav().getByRole('link', { name: 'Projetos', exact: true }).click();
    await p.getByText('Cliente C', { exact: true }).first().waitFor();            // consulta continua
    const novoCli = p.getByRole('button', { name: '+ Novo cliente' });
    if (await novoCli.count() && await novoCli.isEnabled()) throw new Error('congelada: o administrador não deveria criar cliente');
    await nav().getByRole('link', { name: 'Equipe', exact: true }).click();
    await p.getByRole('heading', { name: /^Equipe/ }).waitFor();
    await p.getByPlaceholder('e-mail da pessoa').fill(extra);
    if (await p.getByRole('button', { name: 'Convidar' }).isEnabled()) throw new Error('congelada: convidar deveria estar desligado');
    await p.screenshot({ path: `${S}/shots/contrato-8-congelada-cliente.png` });
    await semPerfil('empresa congelada');
  });
  await passo('mesmo burlando a tela, o banco recusa gravar na empresa congelada', async () => {
    const anon = /VITE_SUPABASE_ANON_KEY=(.+)/.exec(require('fs').readFileSync('.env', 'utf8'))[1].trim();
    const tok = await p.evaluate(() => { const k = Object.keys(localStorage).find(x => /auth-token/.test(x)); return k ? JSON.parse(localStorage.getItem(k)).access_token : null; });
    if (!tok) throw new Error('sem sessão');
    const emp = psql(`select id from public.empresas where nome = '${empresa}'`);
    const resp = await p.evaluate(async ({ anon, tok, emp }) => {
      const x = await fetch('http://127.0.0.1:54321/rest/v1/clientes', { method: 'POST', headers: { apikey: anon, Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ empresa_id: emp, nome: 'Burlando a tela' }) });
      return { status: x.status, texto: await x.text() };
    }, { anon, tok, emp });
    if (resp.status < 400 || !/congelada/i.test(resp.texto)) throw new Error('o banco deveria recusar com a mensagem de empresa congelada: ' + JSON.stringify(resp));
    if (psql(`select count(*) from public.clientes where nome = 'Burlando a tela'`) !== '0') throw new Error('o cliente foi gravado');
  });
  await passo('o operador descongela e o administrador volta a editar', async () => {
    p = opPg;
    await card().getByRole('button', { name: 'Descongelar' }).click();
    await p.getByText(`Empresa "${empresa}" descongelada.`).waitFor();
    await card().getByText(/Congelada em/).waitFor({ state: 'detached' });
    p = adminPg;
    await p.reload();
    await p.getByRole('heading', { name: /^Equipe/ }).waitFor();
    if (await p.locator('.faixa-plano').count()) throw new Error('a faixa deveria sumir');
    await nav().getByRole('link', { name: 'Projetos', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente depois');
    await p.getByRole('button', { name: 'Criar cliente' }).click(); await p.getByText('Cliente depois', { exact: true }).first().waitFor();
  });

  // ---------------------------------------------------------------- o operador altera o contrato
  await passo('o operador altera o contrato (cobrança mensal): o mínimo de 10 continua valendo e a página Plano do cliente mostra a cobrança', async () => {
    p = opPg;
    await card().getByRole('button', { name: 'Contrato' }).click();
    const d = p.getByRole('dialog', { name: new RegExp(`Contrato · ${empresa}`) });
    await d.getByLabel('Cobrança').selectOption('mensal');
    await d.getByLabel('Usuários padrão').fill('4'); await d.getByLabel('Usuários premium').fill('5');
    await d.getByText(/no mínimo 10 usuários/).waitFor();
    if (await d.getByRole('button', { name: 'Salvar contrato' }).isEnabled()) throw new Error('abaixo de 10 o botão deveria estar desligado');
    await d.getByLabel('Usuários padrão').fill('3'); await d.getByLabel('Usuários premium').fill('9');
    await d.getByRole('button', { name: 'Salvar contrato' }).click();
    await p.getByText(`Contrato de "${empresa}" atualizado.`).waitFor();
    if (psql(`select ciclo from public.empresas where nome = '${empresa}'`) !== 'mensal') throw new Error('o ciclo não mudou no banco');
    if (vagas() !== '1/3/9/13') throw new Error('vagas erradas: ' + vagas());
    await card().getByText('Mensal', { exact: true }).waitFor();
    await card().getByText('Padrão 1/3', { exact: true }).waitFor();
    p = adminPg;
    await p.goto(SITE + '/plano');                                                  // no plano Empresa o menu esconde o link; a página existe
    await p.getByRole('heading', { name: /^Plano ·/ }).waitFor();
    await p.getByText('Mensal', { exact: true }).waitFor();
    await p.screenshot({ path: `${S}/shots/contrato-9-plano.png` });
    await semPerfil('plano do cliente');
  });
  await passo('nenhuma requisição do navegador citou o perfil de operação', async () => {
    if (vazou.length) throw new Error('requisições citando o perfil: ' + vazou.join(', '));
  });
  console.log('FIM');
  await b.close();
})();
