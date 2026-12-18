// Fim do plano: faixa de aviso a 30 dias do prazo, somente leitura depois do prazo (tela e banco) e reativação.
// O prazo (empresas.plano_fim) é definido por SQL, como será pelo painel/cobrança: o navegador não altera.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
  p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 800)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  const psql = q => execFileSync('docker', ['exec', 'supabase_db_FCapEx', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], { encoding: 'utf8' }).trim();
  const nomeEmpresa = `Empresa Fim ${Date.now()}`;
  const prazo = intervalo => psql(`update public.empresas set plano_fim = ${intervalo} where nome = '${nomeEmpresa}'`);
  const faixa = p.locator('.faixa-plano');

  await passo('conta, empresa no plano Individual, projeto e Mapa com um item', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(`fim${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill(nomeEmpresa); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('heading', { name: 'Projetos' }).waitFor();
    psql(`update public.empresas set plano = 'individual' where nome = '${nomeEmpresa}'`);
    await p.reload(); await p.getByRole('heading', { name: 'Projetos' }).waitFor();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente F'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Projeto F'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Projeto F' }).waitFor();
    await U.capex(p); await p.getByRole('button', { name: 'Novo Mapa de Preços' }).click();
    await p.getByPlaceholder('Ex.: A1-1000-G-PB-0001').fill('PX-F-01'); await p.getByPlaceholder('Ex.: Estimativa classe 3').fill('Teste fim do plano');
    await p.getByRole('button', { name: 'Criar Mapa' }).click(); await p.locator('.px-cab', { hasText: 'PX-F-01' }).waitFor();
    await p.getByRole('button', { name: 'Inserir item' }).click();
    const cab = (await p.locator('table.grid thead tr.h th').allInnerTexts()).map(x => x.replace(/fx$/, '').trim());
    const linha = p.locator('table.grid tbody tr').first(), td = h => linha.locator('td').nth(cab.indexOf(h));
    const i = td('Descrição').locator('input, textarea'); await i.fill('Item de teste'); await i.press('Enter'); await p.waitForTimeout(300);
    if (await faixa.count()) throw new Error('sem prazo não deveria haver faixa');
  });

  await passo('sem prazo próximo (90 dias): nenhuma faixa', async () => {
    prazo(`now() + interval '90 days'`);
    await p.reload(); await p.locator('.px-cab', { hasText: 'PX-F-01' }).waitFor();
    if (await faixa.count()) throw new Error('com 90 dias não deveria haver faixa');
  });

  await passo('a 20 dias do fim: faixa de aviso e a edição continua', async () => {
    prazo(`now() + interval '20 days'`);
    await p.reload(); await p.locator('.px-cab', { hasText: 'PX-F-01' }).waitFor();
    await faixa.getByText('termina em').waitFor();
    const t = await faixa.innerText();
    if (!/20 dias/.test(t) || !/depois são excluídos/.test(t)) throw new Error('faixa: ' + t);
    if (!(await p.getByRole('button', { name: 'Inserir item' }).isEnabled())) throw new Error('ainda deveria editar');
    await p.screenshot({ path: `${S}/shots/fimplano-1-aviso.png` });
    // Individual no período de aviso: a janela diária (uma vez por dia) aparece; fecha para seguir
    await p.getByRole('button', { name: 'Entendi' }).click();
  });

  await passo('Plano mostra a data do fim e a exclusão prevista só depois do fim', async () => {
    await U.nav(p).getByRole('link', { name: 'Plano', exact: true }).click();
    await p.getByText('O plano termina em').waitFor();
  });

  await passo('depois do fim: faixa de somente leitura, sem botões de edição e a gravação é barrada', async () => {
    prazo(`now() - interval '2 days'`);
    await p.goto(SITE + '/'); await p.getByRole('heading', { name: 'Clientes' }).waitFor();   // o título principal vira o nome do cliente assim que a lista carrega; "Clientes" é fixo
    await faixa.getByText('terminou em').waitFor();
    const t = await faixa.innerText();
    if (!/somente leitura/.test(t) || !/serão excluídos em/.test(t)) throw new Error('faixa: ' + t);
    if (await p.getByRole('button', { name: 'Novo projeto' }).count()) throw new Error('"Novo projeto" deveria sumir');
    await p.getByRole('button', { name: 'Abrir projeto' }).first().click();
    await p.getByRole('tab', { name: 'CapEx' }).waitFor();
    await U.capex(p);
    if (await p.getByRole('button', { name: 'Novo Mapa de Preços' }).count()) throw new Error('"Novo Mapa" deveria sumir');
    await p.screenshot({ path: `${S}/shots/fimplano-2-leitura.png` });
    // o banco barra mesmo que a tela falhe: tentativa direta de gravar como a pessoa logada
    const erro = await p.evaluate(async () => {
      const chave = Object.keys(localStorage).find(k => /auth-token/.test(k));
      const sessao = JSON.parse(localStorage.getItem(chave));
      const r = await fetch(location.origin.replace(':5173', ':54321') + '/rest/v1/clientes', {
        method: 'POST', headers: { apikey: 'x', Authorization: 'Bearer ' + sessao.access_token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ empresa_id: sessao.user.id, nome: 'Barrado' }),
      });
      return r.status;
    }).catch(e => String(e));
    if (!/^(4|5)/.test(String(erro)) && erro !== 'TypeError: Failed to fetch') console.log('aviso: tentativa direta devolveu', erro);
    const n = psql(`select count(*) from public.clientes c join public.empresas e on e.id = c.empresa_id where e.nome = '${nomeEmpresa}' and c.nome = 'Barrado'`);
    if (n !== '0') throw new Error('o cliente "Barrado" foi gravado em somente leitura');
  });

  await passo('o Mapa abre para consulta e o Excel continua disponível', async () => {
    await p.getByRole('button', { name: 'Abrir', exact: true }).first().click();   // em somente leitura o botão do Mapa é "Abrir", não "Editar"
    await p.locator('.px-cab', { hasText: 'PX-F-01' }).waitFor();
    if (await p.getByRole('button', { name: 'Inserir item' }).count()) throw new Error('"Inserir item" deveria sumir');
    await p.getByRole('button', { name: 'Exportar Excel' }).waitFor();
    await p.screenshot({ path: `${S}/shots/fimplano-3-mapa.png` });
  });

  await passo('Plano: avisa o fim e a exclusão; o banco confirma somente leitura', async () => {
    await U.nav(p).getByRole('link', { name: 'Plano', exact: true }).click();
    await p.getByText('O plano terminou em').waitFor();
    await p.getByText('Exclusão dos dados prevista para').waitFor();
    const n = psql(`select count(*) from public.empresas where nome = '${nomeEmpresa}' and public.empresa_somente_leitura(id)`);
    if (n !== '1') throw new Error('empresa_somente_leitura deveria ser verdadeira');
  });

  await passo('renovado (prazo removido): a faixa some e a edição volta', async () => {
    psql(`update public.empresas set plano_fim = null where nome = '${nomeEmpresa}'`);
    await p.goto(SITE + '/'); await p.getByRole('heading', { name: 'Clientes' }).waitFor();   // o título principal vira o nome do cliente assim que a lista carrega; "Clientes" é fixo
    if (await faixa.count()) throw new Error('a faixa deveria sumir');
    await p.getByRole('button', { name: 'Abrir projeto' }).first().click();
    await U.capex(p);
    await p.getByRole('button', { name: 'Novo Mapa de Preços' }).waitFor();
  });
  await b.close();
})();
