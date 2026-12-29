// Fase C: visão geral (indicadores) e auditoria de quem opera a plataforma.
// REGRA DO PRODUTO: nada nas telas nem nas requisições pode revelar o perfil de operação (a palavra que o identifica não aparece).
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173', SENHA = 'senha-teste-123';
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
  const t = Date.now(), operadora = `auditor${t}@teste.dev`, adm = `adm${t}@teste.dev`;
  const empresa = `Auditada ${t}`;
  const card = () => p.locator('article[data-empresa]', { hasText: empresa });
  const aba = nome => p.getByRole('tab', { name: new RegExp('^' + nome) });
  const registros = () => p.getByLabel(/^Registro \d+$/);
  const acharCard = async () => {
    await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
    await p.getByRole('tab', { name: /^Ativas/ }).click();
    await p.getByRole('searchbox', { name: 'Buscar empresa' }).fill(empresa);
    await p.getByText('1 empresa com este filtro').waitFor();
    await card().waitFor();
  };

  await nova();
  await passo('conta nova vira operadora (cadastro por SQL) e cai no painel, que ganhou as abas Visão geral e Auditoria', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(operadora); await p.getByLabel('Senha').fill(SENHA);
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').waitFor();
    psql(`insert into public.administradores_plataforma (usuario_id) select id from auth.users where email = '${operadora}'`);
    await p.reload();
    await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
    await aba('Visão geral').waitFor(); await aba('Auditoria').waitFor();
    await semPerfil('painel');
  });
  await passo('cria a empresa contratada (Individual, anual) e congela com um motivo', async () => {
    await p.getByRole('button', { name: 'Nova empresa contratada' }).click();
    const d = p.getByRole('dialog', { name: 'Nova empresa contratada' });
    await d.getByLabel('Nome da empresa').fill(empresa);
    await d.getByLabel('E-mail do administrador').fill(adm);
    await d.locator('select').first().selectOption('individual');
    await d.getByRole('button', { name: 'Criar empresa e convidar' }).click();
    await p.getByText(`Empresa "${empresa}" criada e convite enviado para ${adm}.`).waitFor();
    await acharCard();
    await card().getByRole('button', { name: 'Congelar' }).click();
    await card().getByLabel('Motivo do congelamento (só você vê)').fill('Pendência de pagamento');
    await card().locator('.confirm').getByRole('button', { name: 'Congelar empresa' }).click();
    await p.getByText(`Empresa "${empresa}" congelada.`).waitFor();
    await card().getByRole('button', { name: 'Descongelar' }).click();
    await p.getByText(`Empresa "${empresa}" descongelada.`).waitFor();
  });
  await passo('Auditoria lista criar, congelar (com o motivo) e descongelar; a criação não repete "Alterou o contrato"', async () => {
    await aba('Auditoria').click();
    const meus = registros().filter({ hasText: empresa });
    await meus.filter({ hasText: 'Criou a empresa' }).waitFor();
    await meus.filter({ hasText: 'Congelou a empresa' }).filter({ hasText: 'Motivo: Pendência de pagamento' }).waitFor();
    await meus.filter({ hasText: 'Descongelou a empresa' }).waitFor();
    await meus.filter({ hasText: operadora }).first().waitFor();
    if (await meus.filter({ hasText: 'Alterou o contrato' }).count()) throw new Error('a criação não deveria gerar um registro de contrato');
    await p.screenshot({ path: `${S}/shots/auditoria-0-lista.png` });
    await semPerfil('auditoria');
  });
  await passo('mudar o contrato (fim do plano) registra o que mudou, antes e depois', async () => {
    await aba('Ativas').click();
    await acharCard();
    await card().getByRole('button', { name: 'Contrato' }).click();
    const d = p.getByRole('dialog');
    await d.getByLabel('Fim do plano').fill('2027-12-31');
    await d.getByRole('button', { name: 'Salvar contrato' }).click();
    await d.waitFor({ state: 'detached' });
    await aba('Auditoria').click();
    await registros().filter({ hasText: empresa }).filter({ hasText: 'Alterou o contrato' }).filter({ hasText: /Fim do plano: .* → 31\/12\/2027/ }).first().waitFor();
  });
  await passo('abrir a empresa de um cliente fica registrado (e abrir de novo em seguida não duplica)', async () => {
    await acharCard();
    await card().getByRole('button', { name: 'Abrir empresa' }).click();
    await p.locator('.faixa-plano, nav[aria-label="Navegação"]').first().waitFor();
    await p.waitForTimeout(800);
    const n = psql(`select count(*) from public.auditoria_operador where acao = 'abrir_empresa' and empresa_nome = '${empresa}'`);
    if (n !== '1') throw new Error('esperava 1 registro de abertura, veio ' + n);
  });
  await passo('de volta ao painel, a Auditoria mostra "Abriu a empresa do cliente"', async () => {
    await p.getByRole('button', { name: 'Painel de empresas' }).click();
    await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
    await aba('Auditoria').click();
    await registros().filter({ hasText: empresa }).filter({ hasText: 'Abriu a empresa do cliente' }).first().waitFor();
  });
  await passo('o filtro por tipo de ação mostra só aquela ação', async () => {
    await p.getByLabel('Tipo de ação').selectOption('congelar');
    await registros().first().waitFor();
    const todos = await registros().allInnerTexts();
    if (!todos.length || todos.some(x => !/Congelou a empresa/.test(x))) throw new Error('filtro misturou ações: ' + todos.join(' || ').slice(0, 300));
    await p.getByLabel('Tipo de ação').selectOption('');
  });
  await passo('Visão geral: números, a vencer em 30 dias e encerradas com o fim dos 3 meses em somente leitura', async () => {
    psql(`update public.empresas set plano_fim = now() + interval '12 days' where nome = '${empresa}'`);
    await aba('Visão geral').click();
    await p.getByText('Empresas ativas').waitFor();
    await p.getByText(/Vencidas: \d+/).waitFor();
    await p.getByText(/Planos que vencem nos próximos 30 dias/).waitFor();
    const itens = p.getByRole('listitem').filter({ hasText: empresa });
    await itens.waitFor();
    await itens.getByText(/vence em/).waitFor();
    await p.getByText('Cadastros nos últimos 6 meses').waitFor();
    await p.screenshot({ path: `${S}/shots/auditoria-1-visao-geral.png` });
    psql(`update public.empresas set plano_fim = now() - interval '5 days' where nome = '${empresa}'`);
    await aba('Auditoria').click(); await aba('Visão geral').click();
    const enc = p.getByRole('listitem').filter({ hasText: empresa });
    await enc.getByText(/3 meses em somente leitura até/).waitFor();
    await semPerfil('visão geral');
  });
  await passo('o registro só aparece para o operador: no banco, usuário logado comum não lê a tabela', async () => {
    const r = psql(`select has_table_privilege('authenticated','public.auditoria_operador','select')::text || ',' || has_table_privilege('anon','public.auditoria_operador','select')::text || ',' || has_table_privilege('authenticated','public.auditoria_operador','insert')::text`);
    if (r !== 'false,false,false') throw new Error('privilégios da auditoria: ' + r);
  });
  await passo('nenhuma requisição do navegador citou o perfil de operação', async () => {
    if (vazou.length) throw new Error('requisições citando o perfil: ' + vazou.join(', '));
  });
  console.log('FIM');
  await b.close();
})();
