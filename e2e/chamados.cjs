// Fase B: contratante pessoa física (Excel só depois dos 7 dias), chamados de suporte e aviso diário para baixar as informações.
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
  const t = Date.now(), operadora = `suporte${t}@teste.dev`, adm = `adm${t}@teste.dev`;
  const empresa = `Pessoa Fisica ${t}`;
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

  // ---------------------------------------------------------------- o operador cria a empresa de uma pessoa física (plano Individual)
  await nova();
  await passo('conta nova vira operadora (cadastro por SQL) e cai no painel', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(operadora); await p.getByLabel('Senha').fill(SENHA);
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').waitFor();
    psql(`insert into public.administradores_plataforma (usuario_id) select id from auth.users where email = '${operadora}'`);
    await p.reload();
    await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
    await p.getByRole('tab', { name: 'Chamados' }).waitFor();
    await semPerfil('painel');
  });
  await passo('nova empresa Individual marcada como pessoa física: o card mostra a marca e o banco guardou', async () => {
    await p.getByRole('button', { name: 'Nova empresa contratada' }).click();
    const d = p.getByRole('dialog', { name: 'Nova empresa contratada' });
    await d.getByLabel('Nome da empresa').fill(empresa);
    await d.getByLabel('E-mail do administrador').fill(adm);
    await d.locator('select').first().selectOption('individual');
    await d.getByLabel(/Contratante é pessoa física/).check();
    await p.screenshot({ path: `${S}/shots/chamados-0-contrato-pf.png` });
    await d.getByRole('button', { name: 'Criar empresa e convidar' }).click();
    await p.getByText(`Empresa "${empresa}" criada e convite enviado para ${adm}.`).waitFor();
    await acharCard();
    await card().getByText('Pessoa física', { exact: true }).waitFor();
    if (psql(`select pessoa_fisica::text from public.empresas where nome = '${empresa}'`) !== 'true') throw new Error('pessoa_fisica não ficou true no banco');
  });

  // ---------------------------------------------------------------- o cliente entra: Termos novos, Excel travado, chamado
  let conv;
  await passo('o e-mail de convite chega ao administrador', async () => { conv = await email(adm); if (conv.assunto !== 'Convite para o FCapEx') throw new Error('assunto: ' + conv.assunto); });
  await nova();
  await passo('o administrador cria a senha, aceita os Termos e entra', async () => {
    await p.goto(conv.link);
    await p.getByRole('heading', { name: 'Bem-vindo! Crie sua senha' }).waitFor();
    await p.getByLabel('Nova senha').fill(SENHA); await p.getByLabel('Repita a senha').fill(SENHA);
    await p.getByRole('button', { name: 'Criar senha e entrar' }).click();
    await p.getByRole('heading', { name: 'Aceite os Termos de Uso' }).waitFor();
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Aceitar e continuar' }).click();
    await p.locator('.conta-cab small', { hasText: 'Administrador' }).waitFor();
    await semPerfil('administrador');
  });
  await passo('os Termos publicados falam de tipos de usuário, 7 dias para pessoa física, congelamento, chamados e responsabilidade pelo uso dos dados', async () => {
    const pg = await p.context().newPage();
    await pg.goto(SITE + '/termos');
    await pg.getByText(/Tipos de usuário no plano Empresa/).waitFor();
    await pg.getByText(/no mínimo 10 usuários/).waitFor();
    await pg.getByText(/só é liberada depois dos 7 dias/).waitFor();
    await pg.getByText(/Congelamento:/).waitFor();
    await pg.getByText(/chamados abertos dentro do sistema/).first().waitFor();
    await pg.getByText(/inteiramente do usuário/).waitFor();
    await pg.close();
  });
  await passo('pessoa física dentro dos 7 dias: o Plano avisa a data de liberação e o Excel da Carteira está bloqueado com o motivo', async () => {
    await nav().getByRole('link', { name: 'Plano', exact: true }).click();
    await p.getByRole('heading', { name: /^Plano ·/ }).waitFor();
    await p.getByText(/O Excel será liberado em \d{2}\/\d{2}\/\d{4}, depois dos 7 dias de garantia do plano\./).waitFor();
    await nav().getByRole('link', { name: 'Carteira de Investimentos' }).click();
    const b = p.getByRole('button', { name: 'Exportar Excel' });
    await b.waitFor();
    if (await b.isEnabled()) throw new Error('o Excel deveria estar bloqueado');
    const dica = await b.getAttribute('title');
    if (!/liberado em/.test(dica || '')) throw new Error('título do botão: ' + dica);
    await p.screenshot({ path: `${S}/shots/chamados-1-excel-bloqueado.png` });
  });
  await passo('abre um chamado em Chamados: aparece na lista como aberto e o banco guarda quem abriu', async () => {
    await nav().getByRole('link', { name: 'Chamados', exact: true }).click();
    await p.getByRole('heading', { name: /^Chamados ·/ }).waitFor();
    await p.getByLabel('Assunto').fill('Dúvida sobre o Excel');
    await p.getByLabel('Mensagem').fill('Quando o Excel fica liberado?\nObrigado.');
    await p.screenshot({ path: `${S}/shots/chamados-2-cliente.png` });
    await p.getByRole('button', { name: 'Enviar chamado' }).click();
    await p.getByText(/Chamado #\d+ enviado\./).waitFor();
    const c = p.getByLabel(/^Chamado \d+$/).first();
    await c.getByText('Dúvida sobre o Excel').waitFor();
    await c.getByText('aberto', { exact: true }).waitFor();
    if (psql(`select count(*) from public.chamados c join public.empresas e on e.id = c.empresa_id where e.nome = '${empresa}' and c.email = '${adm}' and c.status = 'aberto'`) !== '1') throw new Error('o chamado não foi gravado');
    await p.screenshot({ path: `${S}/shots/chamados-3-lista.png` });
  });
  await passo('o cliente não grava chamado direto pela API (só a função de servidor grava)', async () => {
    const r = await p.evaluate(async ([site, anon]) => {
      const tok = JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /auth-token/.test(k))))?.access_token;
      const x = await fetch('http://127.0.0.1:54321/rest/v1/chamados', { method: 'POST', headers: { apikey: anon, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
        body: JSON.stringify({ empresa_id: '00000000-0000-0000-0000-000000000000', email: 'x@y.com', assunto: 'forjado', mensagem: 'forjado' }) });
      return x.status;
    }, [SITE, require('fs').readFileSync('.env', 'utf8').match(/VITE_SUPABASE_ANON_KEY=(.*)/)[1].trim()]);
    if (r < 400) throw new Error('a API aceitou gravar o chamado direto: HTTP ' + r);
  });

  // ---------------------------------------------------------------- o operador atende
  await passo('o operador vê o chamado na aba Chamados, abre o botão Responder (e-mail da pessoa) e marca como resolvido', async () => {
    await nova();
    await entrar(operadora);
    await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
    await p.getByRole('tab', { name: /^Chamados \(1 em aberto\)/ }).click();
    const c = p.getByLabel(/^Chamado \d+$/).filter({ hasText: 'Dúvida sobre o Excel' });
    await c.waitFor();
    await c.getByText(empresa).waitFor();
    await c.getByText(adm).waitFor();
    await c.getByText(/Quando o Excel fica liberado\?/).waitFor();
    const href = await c.getByRole('link', { name: 'Responder' }).getAttribute('href');
    if (!href.startsWith(`mailto:${adm}?subject=`)) throw new Error('mailto errado: ' + href);
    await p.screenshot({ path: `${S}/shots/chamados-4-painel.png` });
    await c.getByRole('button', { name: 'Marcar como resolvido' }).click();
    await p.getByText(/Chamado #\d+ resolvido\./).waitFor();
    await p.getByText('Nenhum chamado aberto.').waitFor();
    await p.getByRole('tab', { name: /^Resolvidos \(\d+\)/ }).click();
    await p.getByLabel(/^Chamado \d+$/).filter({ hasText: 'Dúvida sobre o Excel' }).first().getByText('resolvido', { exact: true }).waitFor();
    await semPerfil('painel de chamados');
    await p.getByRole('tab', { name: 'Ativas' }).click();
    await acharCard();
    await card().getByText(/chamado aberto/).waitFor({ state: 'detached' });
  });
  await passo('de volta ao cliente, o chamado aparece como resolvido', async () => {
    await nova();
    await entrar(adm);
    await p.locator('.conta-cab small', { hasText: 'Administrador' }).waitFor();
    await nav().getByRole('link', { name: 'Chamados', exact: true }).click();
    await p.getByLabel(/^Chamado \d+$/).first().getByText('resolvido', { exact: true }).waitFor();
  });

  // ---------------------------------------------------------------- aviso diário para baixar as informações (Individual perto do fim)
  await passo('Individual perto do fim: no primeiro acesso do dia aparece "Baixe as suas informações" com a data de exclusão; no mesmo dia não repete', async () => {
    psql(`update public.empresas set plano_inicio = now() - interval '345 days', plano_fim = now() + interval '20 days' where nome = '${empresa}'`);
    await p.reload();
    const d = p.getByRole('dialog', { name: 'Baixe as suas informações' });
    await d.waitFor();
    await d.getByText(/serão excluídos em \d{2}\/\d{2}\/\d{4} \(\d+ dias\)/).waitFor();
    await p.screenshot({ path: `${S}/shots/chamados-5-aviso-diario.png` });
    await d.getByRole('button', { name: 'Entendi' }).click();
    await d.waitFor({ state: 'detached' });
    await p.getByText(/baixe as suas informações em Excel enquanto há tempo/).waitFor();   // a faixa fica o tempo todo
    await p.reload();
    await p.locator('.faixa-plano').waitFor();
    if (await p.getByRole('dialog', { name: 'Baixe as suas informações' }).count()) throw new Error('o aviso diário repetiu no mesmo dia');
    // outro dia: apagar o marcador de hoje faz o aviso voltar
    await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('fcapex.aviso-download.')).forEach(k => localStorage.setItem(k, '2000-01-01')));
    await p.reload();
    await p.getByRole('dialog', { name: 'Baixe as suas informações' }).waitFor();
  });
  await passo('o operador desmarca pessoa física no contrato: o Excel do cliente é liberado', async () => {
    const adminPag = p;
    await nova();
    await entrar(operadora);
    await acharCard();
    await card().getByRole('button', { name: 'Contrato' }).click();
    const d = p.getByRole('dialog', { name: new RegExp(`Contrato · ${empresa}`) });
    await d.getByLabel(/Contratante é pessoa física/).uncheck();
    await d.getByRole('button', { name: 'Salvar contrato' }).click();
    await p.getByText(`Contrato de "${empresa}" atualizado.`).waitFor();
    if (psql(`select pessoa_fisica::text from public.empresas where nome = '${empresa}'`) !== 'false') throw new Error('pessoa_fisica não foi desmarcada');
    p = adminPag;
    await p.goto(SITE + '/negocio');
    await p.getByRole('heading', { name: /Carteira/ }).first().waitFor();
    const dica = await p.getByRole('button', { name: 'Exportar Excel' }).getAttribute('title');
    if (/liberado em/.test(dica || '')) throw new Error('o Excel continua bloqueado: ' + dica);
  });
  await passo('nenhuma requisição do navegador citou o perfil de operação', async () => {
    if (vazou.length) throw new Error('requisições citando o perfil: ' + vazou.join(', '));
  });
  console.log('FIM');
  await b.close();
})();
