// Painel da plataforma (a tela inicial de quem opera o sistema, o desenvolvedor; "usuário mestre" só nos documentos internos).
// Sem ser membro de nenhuma empresa, quem opera: cai no painel ao entrar, vê as empresas em cards, abre qualquer empresa e projeto,
// edita mesmo depois do fim do plano e exclui projetos e clientes, move empresas pagas para Excluídas (e restaura) e só apaga de vez as do plano Grátis. O cadastro é feito por SQL (painel do Supabase).
// REGRA DO PRODUTO: nada na interface nem nas requisições do navegador pode revelar que esse perfil existe (a palavra "mestre" não aparece).
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173', SENHA = 'senha-teste-123';
(async () => {
  const b = await chromium.launch();
  let p;
  const vazou = [];
  const conferirSemMestre = async onde => {
    const html = await p.content();
    if (/mestre/i.test(html)) throw new Error(`a palavra "mestre" apareceu na página (${onde})`);
  };
  const nova = async () => { p = await (await b.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 })).newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message)); p.on('request', r => { if (/mestre/i.test(r.url()) || /mestre/i.test(r.postData() || '')) vazou.push(r.url()); }); return p; };
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 800)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  const psql = q => execFileSync('docker', ['exec', 'supabase_db_FCapEx', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], { encoding: 'utf8' }).trim();
  const t = Date.now(), dono = `dono${t}@teste.dev`, operadora = `suporte${t}@teste.dev`, empresa = `Empresa Dona ${t}`;
  const criarConta = async e => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(e); await p.getByLabel('Senha').fill(SENHA);
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').waitFor();
  };
  const entrar = async e => {
    await p.goto(SITE + '/entrar');
    await p.getByLabel('E-mail').fill(e); await p.getByLabel('Senha').fill(SENHA);
    await p.getByRole('button', { name: 'Entrar', exact: true }).click();
  };
  const novoCliente = async nome => {
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill(nome);
    await p.getByRole('button', { name: 'Criar cliente' }).click(); await p.getByText(nome, { exact: true }).first().waitFor();
  };
  /** clica em Sair e espera a sessão sumir do navegador (navegar antes disso deixaria a pessoa ainda logada) */
  const sair = async () => {
    await p.getByRole('button', { name: 'Sair', exact: true }).click();
    await p.waitForFunction(() => !Object.keys(localStorage).some(k => /auth-token/.test(k)));
  };
  const nav = () => p.getByRole('navigation', { name: 'Navegação' });
  const card = () => p.locator('article[data-empresa]', { hasText: empresa });
  /** o banco de testes acumula empresas de outras rodadas: acha a da dona pela busca (que é parte do recurso) */
  const acharCard = async (aba = 'Ativas') => {
    await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
    await p.getByRole('tab', { name: new RegExp('^' + aba) }).click();
    await p.getByRole('searchbox', { name: 'Buscar empresa' }).fill(empresa);
    await p.getByText('1 empresa com este filtro').waitFor();      // a busca espera a pessoa parar de digitar
    await card().waitFor();
  };

  await nova();
  await passo('a pessoa dona cria a conta, a empresa, um cliente, um projeto e envia um arquivo à biblioteca', async () => {
    await criarConta(dono);
    await p.getByPlaceholder('Nome da empresa').fill(empresa); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('heading', { name: 'Projetos' }).waitFor();
    await novoCliente('Cliente da Dona');
    await p.getByRole('button', { name: 'Novo projeto' }).click();
    await p.getByPlaceholder('Nome do projeto').fill('Projeto da Dona');
    await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('button', { name: 'Projeto da Dona' }).waitFor();
    await nav().getByRole('link', { name: 'Biblioteca' }).click();
    await p.getByPlaceholder('Nova pasta').fill('Quantidades');
    await p.getByRole('button', { name: 'Criar pasta' }).click();
    await p.getByRole('button', { name: /Quantidades/ }).first().click();
    await p.locator('input[type=file]').setInputFiles(`${S}/PQ-Teste_Rev0.xlsx`);
    await p.getByText('PQ-Teste_Rev0.xlsx', { exact: true }).waitFor();
    await sair();
  });
  const idEmpresa = psql(`select id from public.empresas where nome = '${empresa}'`);
  const arquivos = () => psql(`select count(*) from storage.objects where bucket_id = 'biblioteca' and name like '${idEmpresa}/%'`);
  if (arquivos() !== '1') { console.log('✘ o arquivo da dona não foi para o armazenamento:', arquivos()); process.exit(1); }

  await passo('conta nova, ainda sem o perfil de operação: não vê a empresa da dona nem o painel', async () => {
    await criarConta(operadora);
    if (await p.getByText(empresa).count()) throw new Error('uma conta comum não deveria ver a empresa de outra pessoa');
    if (await p.getByRole('heading', { name: 'Painel de empresas' }).count()) throw new Error('uma conta comum não deveria ver o painel');
    await conferirSemMestre('conta comum');
  });

  await passo('depois de cadastrada (por SQL), a conta cai no painel com um card por empresa, sem nenhum aviso ou selo', async () => {
    psql(`insert into public.administradores_plataforma (usuario_id) select id from auth.users where email = '${operadora}'`);
    if (psql(`select count(*) from public.membros m join auth.users u on u.id = m.usuario_id where u.email = '${operadora}'`) !== '0') throw new Error('quem opera não deveria ser membro de nenhuma empresa');
    await p.reload();
    await acharCard();
    const c = card();
    await c.getByText(dono).waitFor();                                           // responsável
    await c.getByText('1 projeto', { exact: true }).waitFor();
    await c.getByText('1 cliente', { exact: true }).waitFor();
    await c.getByText('1 pessoa', { exact: true }).waitFor();
    await c.getByText('Sem limites', { exact: true }).waitFor();                // plano do ambiente de teste
    await c.getByText('Ativo', { exact: true }).waitFor();
    if (await p.getByRole('heading', { name: 'Escolha a empresa' }).count()) throw new Error('quem opera deveria cair no painel, não na escolha de empresa');
    await conferirSemMestre('painel');
    await p.screenshot({ path: `${S}/shots/painel-1-cards.png` });
  });

  await passo('"Clientes e projetos" mostra os clientes e os projetos da empresa dentro do card', async () => {
    await card().getByRole('button', { name: 'Clientes e projetos' }).click();
    await card().locator('[data-cliente="Cliente da Dona"]').waitFor();
    await card().locator('[data-projeto="Projeto da Dona"]').waitFor();
    await p.screenshot({ path: `${S}/shots/painel-2-clientes-e-projetos.png` });
  });

  await passo('"Abrir projeto" leva direto ao projeto da empresa; "Painel de empresas" volta ao painel', async () => {
    await card().locator('[data-projeto="Projeto da Dona"]').getByRole('button', { name: 'Abrir projeto' }).click();
    await p.getByRole('tab', { name: 'CapEx' }).waitFor();
    if (!/\/projeto\//.test(p.url())) throw new Error('não abriu o projeto: ' + p.url());
    await p.locator('.conta-cab small', { hasText: 'Administrador' }).waitFor();   // aparece como um administrador comum
    await conferirSemMestre('projeto da dona');
    await p.getByRole('button', { name: 'Painel de empresas' }).click();
    await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
  });

  await passo('abre a empresa da dona: vê o cliente dela e edita (cria um cliente)', async () => {
    await acharCard();
    await card().getByRole('button', { name: 'Abrir empresa' }).click();
    await p.getByRole('heading', { name: 'Projetos' }).waitFor();
    await p.getByText('Cliente da Dona', { exact: true }).first().waitFor();
    await novoCliente('Cliente do Suporte');
    if (psql(`select count(*) from public.clientes c join public.empresas e on e.id = c.empresa_id where e.nome = '${empresa}' and c.nome = 'Cliente do Suporte'`) !== '1') throw new Error('o cliente criado não foi gravado na empresa da dona');
    await conferirSemMestre('empresa da dona');
    await p.screenshot({ path: `${S}/shots/painel-3-empresa-da-dona.png` });
  });

  await passo('é tratado como administrador: Equipe lista a dona e Padrões da empresa está no menu', async () => {
    await nav().getByRole('link', { name: 'Equipe', exact: true }).click();
    await p.getByText(dono).first().waitFor();
    await nav().getByRole('link', { name: 'Padrões da empresa' }).waitFor();
  });

  await passo('plano da empresa terminou: o aviso é o do plano, sem citar perfil, e ainda grava', async () => {
    psql(`update public.empresas set plano_fim = now() - interval '1 day' where nome = '${empresa}'`);
    await p.reload(); await p.getByRole('heading', { name: 'Equipe' }).waitFor();       // recarregar dentro da empresa volta para ela
    await p.locator('.faixa-plano').getByText('O plano desta empresa terminou.').waitFor();
    await conferirSemMestre('plano encerrado');
    await nav().getByRole('link', { name: 'Projetos', exact: true }).click();
    await p.getByRole('heading', { name: 'Projetos' }).waitFor();
    await novoCliente('Cliente depois do fim do plano');
    await p.screenshot({ path: `${S}/shots/painel-4-plano-encerrado.png` });
  });

  await passo('a dona (conta comum) continua só com a empresa dela, em somente leitura, sem nenhum selo', async () => {
    await sair();
    await entrar(dono);
    await p.locator('.conta-cab small', { hasText: 'Administrador' }).waitFor();
    await conferirSemMestre('dona');
    await p.locator('.faixa-plano.encerrado').waitFor();
    if (await p.getByRole('button', { name: '+ Novo cliente' }).count() && await p.getByRole('button', { name: '+ Novo cliente' }).isEnabled()) throw new Error('em somente leitura a dona não deveria criar cliente');
    if (await p.getByRole('button', { name: 'Painel de empresas' }).count()) throw new Error('a dona não deveria ver o botão do painel');
    await sair();
  });

  await nova();
  await passo('em um novo login, mesmo tendo saído dentro de uma empresa, a conta cai no painel e o card (agora na aba Vencidas) mostra o plano encerrado', async () => {
    await entrar(operadora);
    await acharCard('Vencidas');
    await card().getByText(/Encerrado em/).waitFor();
    await card().locator('.meta').getByText('3 clientes', { exact: true }).waitFor();
  });

  await passo('exclui um projeto pelo painel (com confirmação): o card passa a mostrar 0 projetos', async () => {
    await card().getByRole('button', { name: 'Clientes e projetos' }).click();
    const proj = card().locator('[data-projeto="Projeto da Dona"]');
    await proj.getByRole('button', { name: 'Excluir projeto' }).click();
    await proj.locator('.confirm').getByRole('button', { name: 'Cancelar' }).click();   // cancelar não exclui
    if (psql(`select count(*) from public.projetos where empresa_id = '${idEmpresa}'`) !== '1') throw new Error('cancelar não deveria excluir');
    await proj.getByRole('button', { name: 'Excluir projeto' }).click();
    await proj.locator('.confirm').getByRole('button', { name: 'Excluir projeto' }).click();
    await card().locator('.meta').getByText('0 projetos', { exact: true }).waitFor();
    if (psql(`select count(*) from public.projetos where empresa_id = '${idEmpresa}'`) !== '0') throw new Error('o projeto não foi excluído no banco');
  });

  await passo('exclui um cliente pelo painel', async () => {
    const cli = card().locator('[data-cliente="Cliente do Suporte"]');
    await cli.getByRole('button', { name: 'Excluir cliente' }).click();
    await cli.locator('.confirm').getByRole('button', { name: 'Excluir cliente' }).click();
    await card().locator('.meta').getByText('2 clientes', { exact: true }).waitFor();
    if (psql(`select count(*) from public.clientes where empresa_id = '${idEmpresa}' and nome = 'Cliente do Suporte'`) !== '0') throw new Error('o cliente não foi excluído no banco');
    await p.screenshot({ path: `${S}/shots/painel-5-exclusoes.png` });
  });

  const abaExcluidas = async () => {
    await p.getByRole('tab', { name: /^Excluídas/ }).click();
    await p.getByRole('searchbox', { name: 'Buscar empresa' }).fill(empresa);
    await p.getByText('1 empresa com este filtro').waitFor();
    await card().waitFor();
  };

  await passo('empresa com plano contratado: "Excluir empresa" não apaga, só a move para a aba Excluídas (nada some do banco)', async () => {
    await card().getByRole('button', { name: 'Mover para Excluídas' }).click();
    await card().locator('.confirm').getByText(/nada é apagado/).waitFor();
    await card().locator('.confirm').getByRole('button', { name: 'Cancelar' }).click();       // cancelar não muda nada
    if (psql(`select excluida_em is null from public.empresas where id = '${idEmpresa}'`) !== 't') throw new Error('cancelar não deveria excluir');
    await card().getByRole('button', { name: 'Mover para Excluídas' }).click();
    await p.screenshot({ path: `${S}/shots/painel-6-excluir-empresa.png` });
    await card().locator('.confirm').getByRole('button', { name: 'Excluir empresa' }).click();
    await p.getByText(`Empresa "${empresa}" movida para Excluídas.`).waitFor();
    await p.locator('article[data-empresa]', { hasText: empresa }).waitFor({ state: 'detached' }).catch(() => { throw new Error('o card continua em Vencidas'); });   // a lista recarrega depois do aviso
    if (psql(`select count(*) from public.empresas where id = '${idEmpresa}' and excluida_em is not null`) !== '1') throw new Error('a empresa não ficou marcada como excluída');
    if (arquivos() !== '1') throw new Error('o arquivo da biblioteca não deveria sair');
    if (psql(`select count(*) from public.clientes where empresa_id = '${idEmpresa}'`) !== '2') throw new Error('os clientes não deveriam sair');
    await conferirSemMestre('depois de mover para Excluídas');
  });

  await passo('na aba Excluídas o card mostra a data, "Restaurar empresa", e não deixa apagar clientes por dentro', async () => {
    await abaExcluidas();
    await card().getByText(/Excluída em/).waitFor();
    await card().getByRole('button', { name: 'Restaurar empresa' }).waitFor();
    if (await card().getByRole('button', { name: 'Apagar de vez' }).count()) throw new Error('empresa de plano contratado não pode ser apagada de vez');
    await card().getByRole('button', { name: 'Clientes e projetos' }).click();
    await card().locator('[data-cliente]').first().waitFor();
    if (await card().getByRole('button', { name: /^Excluir (cliente|projeto)$/ }).count()) throw new Error('empresa excluída não deveria permitir apagar clientes e projetos');
    await p.screenshot({ path: `${S}/shots/painel-7-excluidas.png` });
  });

  await passo('enquanto está excluída, a dona perde o acesso: volta ao cadastro de empresa e a conta continua existindo', async () => {
    await sair();
    await entrar(dono);
    await p.getByPlaceholder('Nome da empresa').waitFor();
    if (psql(`select count(*) from auth.users where email = '${dono}'`) !== '1') throw new Error('a conta da dona não deveria sair');
    await sair();
  });

  await passo('restaurar tira a empresa de Excluídas (como o plano dela terminou, ela volta a Vencidas) e a dona volta a entrar nela', async () => {
    await entrar(operadora);
    await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
    await abaExcluidas();
    await card().getByRole('button', { name: 'Restaurar empresa' }).click();
    await p.getByText(`Empresa "${empresa}" restaurada.`).waitFor();
    if (psql(`select excluida_em is null from public.empresas where id = '${idEmpresa}'`) !== 't') throw new Error('a empresa continua marcada como excluída');
    await sair();
    await entrar(dono);
    await p.locator('.faixa-plano.encerrado').waitFor();
    await sair();
  });

  await passo('plano Grátis: aí sim apaga de vez — só com o nome digitado; leva os arquivos da biblioteca; as contas ficam', async () => {
    psql(`update public.empresas set plano = 'gratis', plano_fim = null where id = '${idEmpresa}'`);   // Grátis não tem fim de plano: fica em Ativas
    await entrar(operadora);
    await acharCard();
    await card().getByRole('button', { name: 'Excluir empresa' }).click();
    const botao = card().locator('.confirm').getByRole('button', { name: 'Apagar de vez' });
    if (await botao.isEnabled()) throw new Error('o botão deveria esperar o nome da empresa');
    await card().getByLabel('Digite o nome da empresa para confirmar').fill('outro nome');
    if (await botao.isEnabled()) throw new Error('com o nome errado o botão deveria continuar bloqueado');
    await card().getByLabel('Digite o nome da empresa para confirmar').fill(empresa);
    await p.screenshot({ path: `${S}/shots/painel-8-apagar-gratis.png` });
    await botao.click();
    await p.getByText(`Empresa "${empresa}" apagada.`).waitFor();
    if (await p.locator('article[data-empresa]', { hasText: empresa }).count()) throw new Error('o card da empresa apagada continua na tela');
    if (psql(`select count(*) from public.empresas where id = '${idEmpresa}'`) !== '0') throw new Error('a empresa continua no banco');
    if (arquivos() !== '0') throw new Error('o arquivo da biblioteca continua no armazenamento');
    if (psql(`select count(*) from auth.users where email = '${dono}'`) !== '1') throw new Error('a conta da dona não deveria sair junto');
    await conferirSemMestre('depois de apagar');
  });

  await passo('a dona entra de novo e, sem empresa, volta ao cadastro de empresa', async () => {
    await sair();
    await entrar(dono);
    await p.getByPlaceholder('Nome da empresa').waitFor();
  });

  if (vazou.length) { console.log('✘ requisições citam "mestre":', vazou.slice(0, 3)); process.exit(1); }
  console.log('✔ nenhuma requisição do navegador cita "mestre"');
  await b.close();
  console.log('Roteiro do painel da plataforma concluído.');
})();
