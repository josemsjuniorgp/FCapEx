// Congelar câmbio, tributos e fretes na emissão da revisão: a Rev 0 emitida guarda o câmbio da época; mudar o câmbio depois altera
// só a revisão em edição, e a leitura, a comparação e o Excel da Rev 0 continuam com o total emitido.
// Revisão emitida antes de a foto existir (simulada no banco) volta a ser lida com os valores de hoje, com aviso.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 800)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  const psql = q => execFileSync('docker', ['exec', 'supabase_db_FCapEx', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], { encoding: 'utf8' }).trim();
  const totalBruto = async () => (await p.locator('.kpi', { hasText: 'Total Geral Bruto (R$)' }).locator('b').innerText()).replace(/\s/g, ' ').trim();
  const mudarLibra = async v => {
    await U.nav(p).getByRole('link', { name: 'Projetos', exact: true }).click();
    await U.aba(p, 'Parâmetros');
    const campo = p.getByRole('row', { name: /GBP/ }).locator('input, textarea');
    await campo.fill(v); await campo.blur();
    await p.getByText('Câmbio de GBP salvo.').waitFor();
  };
  let pxId, t0;

  await passo('conta, empresa, cliente, projeto e a moeda Libra a R$ 7', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(`cng${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Congela'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente C'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Projeto C'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Projeto C' }).waitFor();
    await U.aba(p, 'Parâmetros');
    await p.getByPlaceholder('GBP').fill('gbp'); await p.getByPlaceholder('Libra esterlina').fill('Libra esterlina');
    await p.getByPlaceholder('£').fill('£'); await p.getByPlaceholder('7,1000').fill('7');
    await p.getByRole('button', { name: 'Adicionar moeda' }).click();
    await p.getByText('Moeda GBP adicionada.').waitFor();
  });

  await passo('Mapa com um item de £ 100 × 10: R$ 7.713,50 com a libra a R$ 7', async () => {
    await U.nav(p).getByRole('link', { name: 'Projetos', exact: true }).click();
    await U.capex(p); await p.getByRole('button', { name: 'Novo Mapa de Preços' }).click();
    await p.getByPlaceholder('Ex.: A1-1000-G-PB-0001').fill('PX-C-01'); await p.getByPlaceholder('Ex.: Estimativa classe 3').fill('Teste congelar');
    await p.getByRole('button', { name: 'Criar Mapa' }).click(); await p.locator('.px-cab', { hasText: 'PX-C-01' }).waitFor();
    await p.getByRole('button', { name: 'Inserir item' }).click();
    const cab = (await p.locator('table.grid thead tr.h th').allInnerTexts()).map(x => x.replace(/fx$/, '').trim());
    const linha = p.locator('table.grid tbody tr').first(), td = h => linha.locator('td').nth(cab.indexOf(h));
    const escrever = async (h, v) => { const i = td(h).locator('input, textarea'); await i.fill(v); await i.press('Enter'); await p.waitForTimeout(250); };
    await escrever('Descrição', 'Equipamento importado'); await escrever('Quantidade', '10'); await escrever('Pacote', 'P-1');
    await td('Tipo de Trabalho').locator('select').selectOption('F'); await p.waitForTimeout(250);
    await td('Natureza').locator('select').selectOption('N'); await p.waitForTimeout(250);
    await td('Moeda').locator('select').selectOption('GBP'); await p.waitForTimeout(250);
    await escrever('Preço unit.', '100');
    await linha.getByText('OK', { exact: true }).waitFor();
    pxId = p.url().match(/\/px\/([0-9a-f-]{36})/)[1];
    t0 = await totalBruto();
    if (t0 !== 'R$ 7.713,50') throw new Error('total com a libra a R$ 7: ' + t0);
  });

  await passo('emitir a Rev 0 guarda a foto dos parâmetros no banco (libra a 7)', async () => {
    await p.getByRole('button', { name: 'Emitir nova revisão' }).click();
    await p.getByRole('button', { name: 'Emitir Rev 0' }).click();
    await p.locator('.px-cab', { hasText: 'PX-C-01' }).filter({ hasText: 'Rev 1' }).waitFor();
    const libra = psql(`select parametros_congelados -> 'cambio' ->> 'GBP' from public.revisoes where px_id = '${pxId}' and numero = 0`);
    if (Number(libra) !== 7) throw new Error('foto da libra: ' + libra);
    const nTrib = psql(`select jsonb_array_length(parametros_congelados -> 'tributos') from public.revisoes where px_id = '${pxId}' and numero = 0`);
    if (Number(nTrib) < 7) throw new Error('foto dos tributos: ' + nTrib);
  });

  await passo('mudar a libra para R$ 9 depois: a Rev 1 (em edição) acompanha, a Rev 0 não', async () => {
    await mudarLibra('9');
    await U.nav(p).getByRole('link', { name: 'Projetos', exact: true }).click();
    await U.capex(p); await p.getByRole('button', { name: 'Editar', exact: true }).first().click();
    await p.locator('table.grid tbody tr').first().getByText('OK', { exact: true }).waitFor();
    await p.locator('.px-cab').getByText('Rev 1 · em edição').waitFor();
    const t1 = await totalBruto();
    if (t1 === t0) throw new Error('a Rev 1 deveria usar a libra de hoje (R$ 9): ' + t1);
  });

  await passo('abrir a Rev 0: mesmo total emitido, aviso de "congelado" e nenhum aviso de divergência', async () => {
    await U.capex(p);
    await p.locator('.px-card', { hasText: 'PX-C-01' }).getByRole('button', { name: 'Revisões' }).click();
    const dlg = p.getByRole('dialog', { name: /Revisões · PX-C-01/ });
    await dlg.locator('.row', { hasText: 'Rev 0' }).getByRole('button', { name: 'Abrir' }).click();
    await p.getByText('Você está vendo a Rev 0').waitFor();
    await p.getByText(/Câmbio, tributos e fretes congelados na emissão/).waitFor();
    // o aviso aparece antes dos itens da revisão terminarem de carregar: espera o total chegar (até 15 s) em vez de ler uma vez só
    let t = await totalBruto();
    for (let i = 0; i < 30 && t !== t0; i++) { await p.waitForTimeout(500); t = await totalBruto(); }
    if (t !== t0) throw new Error(`a Rev 0 deveria manter o total emitido ${t0}, mas mostra ${t}`);
    if (await p.getByText(/mudaram desde a emissão/).count()) throw new Error('com a foto dos parâmetros não deveria haver aviso de divergência');
    await p.screenshot({ path: `${S}/shots/revisao-congelada.png` });
  });

  await passo('Comparar Rev 0 × Rev 1: nota sobre parâmetros da emissão e a variação reflete o novo câmbio', async () => {
    await p.getByRole('button', { name: 'Comparar com a atual' }).first().click();
    await p.getByText('Comparar revisões · PX-C-01').waitFor();
    await p.getByText(/Cada revisão emitida é calculada com o câmbio, os tributos e os fretes da sua emissão; a revisão em edição usa os de hoje/).waitFor();
    await p.locator('.kpi', { hasText: 'Total Rev 0' }).getByText(t0.replace('R$ ', '')).waitFor();
    await p.screenshot({ path: `${S}/shots/comparar-congelado.png` });
  });

  await passo('revisão emitida antes da foto (simulada): volta a usar os valores de hoje e avisa', async () => {
    const foto = psql(`select parametros_congelados::text from public.revisoes where px_id = '${pxId}' and numero = 0`);
    // o banco protege revisões emitidas; só neste teste local os gatilhos são desligados (na sessão do psql) para simular uma revisão sem foto
    const mexer = q => execFileSync('docker', ['exec', 'supabase_db_FCapEx', 'psql', '-U', 'postgres', '-d', 'postgres', '-c', `set session_replication_role = replica; ${q}`], { stdio: 'pipe' });
    mexer(`update public.revisoes set parametros_congelados = null where px_id = '${pxId}' and numero = 0`);
    try {
      await U.capex(p);
      await p.locator('.px-card', { hasText: 'PX-C-01' }).getByRole('button', { name: 'Revisões' }).click();
      await p.getByRole('dialog', { name: /Revisões · PX-C-01/ }).locator('.row', { hasText: 'Rev 0' }).getByRole('button', { name: 'Abrir' }).click();
      await p.getByText(/emitida antes de o sistema congelar esses valores/).waitFor();
      if (await p.getByText(/Câmbio, tributos e fretes congelados na emissão/).count()) throw new Error('sem foto não deveria dizer que está congelado');
      await p.screenshot({ path: `${S}/shots/revisao-sem-foto.png` });
    } finally { mexer(`update public.revisoes set parametros_congelados = $json$${foto}$json$::jsonb where px_id = '${pxId}' and numero = 0`); }
  });

  console.log('\ncongelar: ok');
  await b.close();
})();
