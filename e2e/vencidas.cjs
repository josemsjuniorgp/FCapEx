// Aba "Vencidas" do painel de quem opera a plataforma (migração 56): empresa com o plano terminado sai de Ativas e espera a decisão do operador.
// NADA é apagado sozinho. As três decisões: Restaurar (renovar o contrato: a empresa volta para Ativas), Mover para Excluídas (reversível)
// e Apagar de vez (só com o nome digitado; apaga tudo, inclusive os arquivos da biblioteca; fica registrado).
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173', SENHA = 'senha-teste-123';
(async () => {
  const b = await chromium.launch();
  let p;
  const nova = async () => { p = await (await b.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 })).newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message)); };
  const passo = async (n, fn) => {
    try { await fn(); console.log('✔', n); }
    catch (e) {
      console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | '));
      console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 400).replace(/\n+/g, ' / '));   // o que a tela mostrava na hora da falha
      await p.screenshot({ path: `${S}/shots/vencidas-falha.png` }).catch(() => {});
    }
  };
  const psql = q => execFileSync('docker', ['exec', 'supabase_db_FCapEx', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], { encoding: 'utf8' }).trim();
  const ANON = require('fs').readFileSync(require('path').join(__dirname, '..', '.env'), 'utf8').match(/VITE_SUPABASE_ANON_KEY=(.*)/)[1].trim();
  const t = Date.now(), dono = `dono${t}@teste.dev`, operadora = `suporte${t}@teste.dev`, empresa = `Empresa Vencida ${t}`;
  const semMestre = async onde => { if (/mestre/i.test(await p.content())) throw new Error(`a palavra "mestre" apareceu na página (${onde})`); };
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
  const sair = async () => {
    await p.getByRole('button', { name: 'Sair', exact: true }).click();
    await p.waitForFunction(() => !Object.keys(localStorage).some(k => /auth-token/.test(k)));
  };
  const nav = () => p.getByRole('navigation', { name: 'Navegação' });
  const card = () => p.locator('article[data-empresa]', { hasText: empresa });
  /** abre a aba (Ativas, Vencidas ou Excluídas) e acha a empresa pela busca (o banco de testes acumula empresas de outras rodadas) */
  const acharCard = async aba => {
    await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
    await p.getByRole('tab', { name: new RegExp('^' + aba) }).click();
    await p.getByRole('searchbox', { name: 'Buscar empresa' }).fill(empresa);
    await p.getByText('1 empresa com este filtro').waitFor();
    await card().waitFor();
  };
  const semCard = async aba => {
    await p.getByRole('tab', { name: new RegExp('^' + aba) }).click();
    await p.getByRole('searchbox', { name: 'Buscar empresa' }).fill(empresa);
    await p.getByText(/Nenhuma empresa/).waitFor();
    if (await card().count()) throw new Error(`o card não deveria estar em ${aba}`);
  };

  await nova();
  await passo('a pessoa dona cria a conta, a empresa, um cliente, um projeto e envia um arquivo à biblioteca', async () => {
    await criarConta(dono);
    await p.getByPlaceholder('Nome da empresa').fill(empresa); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('heading', { name: 'Projetos' }).waitFor();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente da Dona');
    await p.getByRole('button', { name: 'Criar cliente' }).click(); await p.getByText('Cliente da Dona', { exact: true }).first().waitFor();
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
  psql(`update public.empresas set plano = 'individual', plano_fim = now() + interval '60 days' where id = '${idEmpresa}'`);

  await passo('a conta de quem opera é cadastrada e cai no painel; com o plano em dia a empresa está em Ativas e fora de Vencidas', async () => {
    await criarConta(operadora);
    psql(`insert into public.administradores_plataforma (usuario_id) select id from auth.users where email = '${operadora}'`);
    await p.reload();
    await acharCard('Ativas');
    await card().getByText(/Ativo até/).waitFor();
    await semCard('Vencidas');
  });

  // o plano termina há 20 dias (dentro dos 3 meses de somente leitura) e nenhum aviso foi enviado
  psql(`update public.empresas set plano_fim = now() - interval '20 days' where id = '${idEmpresa}'`);

  await passo('plano terminado: sai de Ativas e aparece em Vencidas, com a contagem na aba', async () => {
    await p.reload();
    await semCard('Ativas');
    await p.getByRole('tab', { name: /^Vencidas \(\d+\)/ }).waitFor();
    await acharCard('Vencidas');
    await card().getByText(/Encerrado em/).waitFor();
    await p.getByText('Nada é apagado sozinho.').first().waitFor();
    await p.screenshot({ path: `${S}/shots/vencidas-1-aba.png` });
  });

  await passo('o card diz há quantos dias o plano terminou, os avisos enviados e o fim dos 3 meses; mostra as três decisões', async () => {
    const info = card().locator('[data-vencida]');
    await info.getByText('há 20 dias').waitFor();
    await info.getByText('0 avisos enviados por e-mail').waitFor();
    await info.getByText(/os 3 meses em somente leitura \(plano Individual\) terminam em/).waitFor();
    for (const nome of ['Restaurar (renovar contrato)', 'Mover para Excluídas', 'Apagar de vez', 'Cobrança', 'Abrir empresa', 'Clientes e projetos'])
      await card().getByRole('button', { name: nome }).waitFor();
    if (await card().getByRole('button', { name: 'Excluir empresa' }).count()) throw new Error('em Vencidas o botão é "Mover para Excluídas"');
    await semMestre('aba Vencidas');
  });

  await passo('Apagar de vez: avisa dos 3 meses e da falta de aviso, só libera com o nome exato; Cancelar não apaga nada', async () => {
    await card().getByRole('button', { name: 'Apagar de vez' }).click();
    const conf = card().locator('.confirm');
    await conf.getByText('Não há como desfazer.').waitFor();
    await conf.getByText(/os Termos preveem 3 meses em somente leitura/).waitFor();
    await conf.getByText(/nenhum aviso de fim do plano foi enviado/).waitFor();
    const botao = conf.getByRole('button', { name: 'Apagar de vez' });
    if (await botao.isEnabled()) throw new Error('o botão deveria esperar o nome da empresa');
    await conf.getByLabel('Digite o nome da empresa para confirmar').fill('outro nome');
    if (await botao.isEnabled()) throw new Error('com o nome errado o botão deveria continuar bloqueado');
    await p.screenshot({ path: `${S}/shots/vencidas-2-apagar-de-vez.png` });
    await conf.getByRole('button', { name: 'Cancelar' }).click();
    if (psql(`select count(*) from public.empresas where id = '${idEmpresa}'`) !== '1') throw new Error('cancelar não deveria apagar');
    if (arquivos() !== '1') throw new Error('o arquivo não deveria sair');
  });

  await passo('Restaurar (renovar contrato): com a nova data de fim, a empresa volta para Ativas e sai de Vencidas; a dona volta a editar', async () => {
    await card().getByRole('button', { name: 'Restaurar (renovar contrato)' }).click();
    const d = p.getByRole('dialog');
    await d.getByLabel('Fim do plano').fill('2031-01-01');
    await d.getByRole('button', { name: 'Salvar contrato' }).click();
    await d.waitFor({ state: 'detached' });
    await semCard('Vencidas');
    await acharCard('Ativas');
    await card().getByText(/Ativo até/).waitFor();
    if (psql(`select plano_fim > now() from public.empresas where id = '${idEmpresa}'`) !== 't') throw new Error('o contrato não foi renovado no banco');
    await sair();
    await entrar(dono);
    await p.getByRole('heading', { name: 'Clientes' }).waitFor();   // o título principal vira o nome do cliente assim que a lista carrega; "Clientes" é fixo
    if (await p.locator('.faixa-plano.encerrado').count()) throw new Error('com o plano renovado a faixa de plano encerrado deveria sumir');
    await sair();
  });

  psql(`update public.empresas set plano_fim = now() - interval '20 days' where id = '${idEmpresa}'`);
  await passo('Mover para Excluídas: nada é apagado; sai de Vencidas, entra em Excluídas e dá para restaurar (volta a Vencidas, porque o plano segue terminado)', async () => {
    await entrar(operadora);
    await acharCard('Vencidas');
    await card().getByRole('button', { name: 'Mover para Excluídas' }).click();
    await card().locator('.confirm').getByText(/nada é apagado/).waitFor();
    await card().locator('.confirm').getByRole('button', { name: 'Excluir empresa' }).click();
    await p.getByText(`Empresa "${empresa}" movida para Excluídas.`).waitFor();
    if (psql(`select count(*) from public.empresas where id = '${idEmpresa}' and excluida_em is not null`) !== '1') throw new Error('a empresa não ficou marcada como excluída');
    if (arquivos() !== '1') throw new Error('o arquivo da biblioteca não deveria sair');
    await acharCard('Excluídas');
    await card().getByRole('button', { name: 'Restaurar empresa' }).click();
    await p.getByText(`Empresa "${empresa}" restaurada.`).waitFor();
    await acharCard('Vencidas');
    await semMestre('depois de restaurar');
  });

  await passo('plano Individual com mais de 3 meses e aviso enviado: o diálogo de apagar não traz as atenções', async () => {
    psql(`update public.empresas set plano_fim = now() - interval '4 months' where id = '${idEmpresa}'`);
    psql(`insert into public.avisos_plano (empresa_id, tipo, dias, referencia, enviado_em)
          select id, 'exclusao', 1, ((plano_fim + interval '3 months') at time zone 'America/Sao_Paulo')::date, now() - interval '5 days' from public.empresas where id = '${idEmpresa}'`);
    await p.reload();
    await acharCard('Vencidas');
    await card().locator('[data-vencida]').getByText('1 aviso enviado por e-mail').waitFor();
    await card().getByRole('button', { name: 'Apagar de vez' }).click();
    const conf = card().locator('.confirm');
    await conf.getByText('Não há como desfazer.').waitFor();
    if (await conf.getByText(/Atenção/).count()) throw new Error('não deveria haver atenção: já passou dos 3 meses e há aviso enviado');
    await conf.getByRole('button', { name: 'Cancelar' }).click();
  });

  await passo('Apagar de vez com o nome digitado: apaga a empresa, os dados e os arquivos; a conta da dona fica; tudo registrado', async () => {
    await card().getByRole('button', { name: 'Apagar de vez' }).click();
    const conf = card().locator('.confirm');
    await conf.getByLabel('Digite o nome da empresa para confirmar').fill(empresa);
    await p.screenshot({ path: `${S}/shots/vencidas-3-nome-digitado.png` });
    await conf.getByRole('button', { name: 'Apagar de vez' }).click();
    await p.getByText(`Empresa "${empresa}" apagada de vez.`).waitFor();
    // o aviso aparece um instante antes de a lista atualizar: espera o card sair em vez de contar na hora
    await card().first().waitFor({ state: 'detached' }).catch(() => { throw new Error('o card da empresa apagada continua na tela'); });
    if (psql(`select count(*) from public.empresas where id = '${idEmpresa}'`) !== '0') throw new Error('a empresa continua no banco');
    if (psql(`select count(*) from public.projetos where empresa_id = '${idEmpresa}'`) !== '0') throw new Error('os projetos continuam no banco');
    if (arquivos() !== '0') throw new Error('o arquivo da biblioteca continua no armazenamento');
    if (psql(`select count(*) from auth.users where email = '${dono}'`) !== '1') throw new Error('a conta da dona não deveria sair');
    if (psql(`select count(*) from public.exclusoes_plano where empresa_id = '${idEmpresa}' and empresa_nome = '${empresa}' and plano = 'individual' and projetos = 1 and arquivos = 1 and avisos_enviados = 1`) !== '1') throw new Error('a exclusão não ficou registrada');
    if (psql(`select count(*) from public.auditoria_operador where acao = 'apagar_empresa' and empresa_nome = '${empresa}' and operador_email = '${operadora}'`) !== '1') throw new Error('a auditoria não registrou quem apagou');
    await semMestre('depois de apagar');
  });

  await passo('a dona entra de novo e, sem empresa, volta ao cadastro de empresa', async () => {
    await sair();
    await entrar(dono);
    await p.getByPlaceholder('Nome da empresa').waitFor();
  });

  await passo('uma conta comum (a da dona, agora sem empresa) não consegue apagar nem listar as vencidas pelo servidor', async () => {
    const r = await p.evaluate(async anon => {
      const chave = Object.keys(localStorage).find(k => /auth-token/.test(k));
      const sessao = JSON.parse(localStorage.getItem(chave));
      const base = location.origin.replace(':5173', ':54321');
      const h = { apikey: anon, Authorization: 'Bearer ' + sessao.access_token, 'Content-Type': 'application/json' };
      const a = await fetch(base + '/rest/v1/rpc/apagar_empresa_vencida', { method: 'POST', headers: h, body: JSON.stringify({ emp: crypto.randomUUID(), confirmacao: 'x' }) });
      const l = await fetch(base + '/rest/v1/rpc/empresas_vencidas_aguardando', { method: 'POST', headers: h, body: '{}' });
      const pn = await fetch(base + '/rest/v1/rpc/painel_empresas', { method: 'POST', headers: h, body: JSON.stringify({ situacao: 'vencidas' }) });
      return [a.status, l.status, pn.status];
    }, ANON);
    if (r.some(s => s < 400)) throw new Error('uma conta comum não deveria conseguir: ' + r.join(','));
  });
  await b.close();
})();
