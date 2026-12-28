// Novo aceite dos Termos: quando a versão muda, a conta vê a mensagem com o resumo e só segue depois de aceitar.
// Também confere o registro de acessos (Marco Civil, art. 15): um registro por acesso, gravado no servidor.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 })).newPage();
  p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 800)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  const psql = q => execFileSync('docker', ['exec', 'supabase_db_FCapEx', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], { encoding: 'utf8' }).trim();
  const email = `aceite${Date.now()}@teste.dev`;
  const meta = () => psql(`select raw_user_meta_data->>'termos_versao' from auth.users where email = '${email}'`);
  const acessos = () => Number(psql(`select count(*) from public.registros_acesso r join auth.users u on u.id = r.usuario_id where u.email = '${email}'`));
  const esperaAcessos = async n => { for (let i = 0; i < 20; i++) { if (acessos() === n) return; await p.waitForTimeout(500); } throw new Error(`esperava ${n} registro(s) de acesso, há ${acessos()}`); };

  await passo('cadastro aceita a versão vigente e entra direto, sem a tela de aceite', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(email); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Aceite'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('navigation', { name: 'Navegação' }).waitFor();
    if (await p.getByRole('heading', { name: /Termos de Uso/ }).count()) throw new Error('não deveria pedir aceite de novo');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta())) throw new Error('versão aceita não gravada: ' + meta());
  });

  await passo('o acesso foi registrado no servidor (data, hora e IP); recarregar a página não duplica', async () => {
    await esperaAcessos(1);
    const ip = psql(`select ip from public.registros_acesso r join auth.users u on u.id = r.usuario_id where u.email = '${email}'`);
    if (!ip) throw new Error('registro sem IP');
    await p.reload(); await p.getByRole('navigation', { name: 'Navegação' }).waitFor(); await p.waitForTimeout(1200);
    if (acessos() !== 1) throw new Error('recarregar duplicou o registro: ' + acessos());
  });

  await passo('o cliente não consegue ler nem gravar registros de acesso', async () => {
    const r = await p.evaluate(async () => {
      const url = 'http://127.0.0.1:54321/rest/v1/registros_acesso';
      const k = Object.keys(localStorage).find(x => x.includes('auth-token')); const tok = JSON.parse(localStorage.getItem(k)).access_token;
      const h = { apikey: tok, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' };
      const l = await fetch(url, { headers: h });
      const g = await fetch(url, { method: 'POST', headers: h, body: JSON.stringify({ usuario_id: '00000000-0000-0000-0000-000000000001' }) });
      return [l.status, g.status];
    });
    if (r[0] < 400 || r[1] < 400) throw new Error('acesso indevido liberado: ' + r.join(','));
  });

  await passo('a versão dos Termos muda: no próximo acesso aparece a mensagem com o que mudou', async () => {
    psql(`update auth.users set raw_user_meta_data = raw_user_meta_data || '{"termos_versao":"2026-12-11"}' where email = '${email}'`);
    await p.getByRole('button', { name: 'Sair' }).click();
    await p.waitForFunction(() => !Object.keys(localStorage).some(k => k.includes('auth-token')));   // a saída terminou
    await p.goto(SITE + '/entrar');
    await p.getByLabel('E-mail').fill(email); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByRole('button', { name: 'Entrar', exact: true }).click();
    await p.getByRole('heading', { name: 'Atualizamos os Termos de Uso' }).waitFor();
    await p.getByTestId('mudancas-termos').getByText('renovação automática', { exact: false }).first().waitFor();
    if (await p.getByRole('navigation', { name: 'Navegação' }).count()) throw new Error('o sistema não deveria abrir antes do aceite');
    await p.screenshot({ path: `${S}/shots/96-novo-aceite.png` });
    await esperaAcessos(2);   // o novo login também é um acesso registrado
  });

  await passo('sem marcar a caixa não dá para continuar; não aceitar leva de volta à entrada', async () => {
    if (!(await p.getByRole('button', { name: 'Aceitar e continuar' }).isDisabled())) throw new Error('o botão deveria estar desabilitado');
    await p.getByRole('button', { name: 'Não aceito, sair' }).click();
    await p.waitForFunction(() => !Object.keys(localStorage).some(k => k.includes('auth-token')));
    await p.goto(SITE + '/entrar');
    await p.getByRole('button', { name: 'Entrar', exact: true }).waitFor();
    if (meta() !== '2026-12-11') throw new Error('a versão aceita não deveria mudar: ' + meta());
  });

  await passo('aceitando, o sistema abre e a nova versão fica gravada na conta', async () => {
    await p.getByLabel('E-mail').fill(email); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByRole('button', { name: 'Entrar', exact: true }).click();
    await p.getByRole('heading', { name: 'Atualizamos os Termos de Uso' }).waitFor();
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Aceitar e continuar' }).click();
    await p.getByRole('navigation', { name: 'Navegação' }).waitFor();
    const v = meta(); if (v === '2026-12-11' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error('versão não atualizada: ' + v);
    const quando = psql(`select raw_user_meta_data->>'termos_aceito_em' from auth.users where email = '${email}'`);
    if (!quando) throw new Error('data do aceite não gravada');
  });

  await passo('depois de aceitar, recarregar não pede de novo', async () => {
    await p.reload(); await p.getByRole('navigation', { name: 'Navegação' }).waitFor();
    if (await p.getByRole('heading', { name: /Termos de Uso/ }).count()) throw new Error('pediu aceite de novo');
  });
  await b.close();
})();
