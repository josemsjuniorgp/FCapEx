// Confirmação de e-mail no cadastro. O ambiente local não exige confirmação, então as respostas do servidor
// (cadastro, reenvio e login) são simuladas; o relógio do navegador é adiantado para não esperar 3 minutos de verdade.
const { chromium } = require('playwright');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
const json = (route, status, corpo) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
const usuario = (identities) => ({ id: '11111111-1111-1111-1111-111111111111', aud: 'authenticated', role: '', email: 'novo@exemplo.com', identities, app_metadata: {}, user_metadata: {}, created_at: '2026-12-06T12:00:00Z' });

(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 });
  const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('  [erro de página]', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; } };
  await p.clock.install();

  let cadastros = 0, reenvios = 0, respostaSignup = () => usuario([{ id: 'x' }]), respostaReenvio = null, respostaLogin = null;
  await p.route('**/auth/v1/signup**', r => { cadastros++; json(r, 200, respostaSignup()); });
  await p.route('**/auth/v1/resend**', r => { reenvios++; respostaReenvio ? json(r, respostaReenvio.status, respostaReenvio.corpo) : json(r, 200, {}); });
  await p.route('**/auth/v1/token**', r => json(r, respostaLogin.status, respostaLogin.corpo));

  async function preencherCadastro(email) {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(email);
    await p.getByLabel('Senha').fill('senha-de-teste-1');
    await p.getByRole('checkbox').check();
    await p.getByRole('button', { name: 'Criar conta', exact: true }).click();
  }

  await passo('cadastro novo: mostra "Confirme seu e-mail" com cronômetro de 3:00 e sem botão de reenviar', async () => {
    await preencherCadastro('novo@exemplo.com');
    await p.getByRole('heading', { name: 'Confirme seu e-mail', level: 1 }).waitFor();
    await p.getByText('novo@exemplo.com').waitFor();
    await p.getByRole('timer').getByText('3:00').waitFor();
    if (await p.getByRole('button', { name: 'Reenviar e-mail de confirmação' }).count()) throw new Error('o botão de reenviar não deveria aparecer antes dos 3 minutos');
    await p.screenshot({ path: `${S}/shots/confirmacao-1-cronometro.png` });
  });
  await passo('o cronômetro desce; aos 3 minutos aparece "Reenviar e-mail de confirmação"', async () => {
    await p.clock.fastForward(61_000);
    await p.getByRole('timer').getByText(/^1:5\d$|^2:00$/).waitFor();
    await p.clock.fastForward(120_000);
    await p.getByRole('button', { name: 'Reenviar e-mail de confirmação' }).waitFor();
    if (await p.getByRole('timer').count()) throw new Error('o cronômetro deveria sumir ao zerar');
    await p.screenshot({ path: `${S}/shots/confirmacao-2-reenviar.png` });
  });
  await passo('reenviar: pede ao servidor, avisa e reinicia o cronômetro em 3:00', async () => {
    await p.getByRole('button', { name: 'Reenviar e-mail de confirmação' }).click();
    await p.getByText('Enviamos um novo e-mail de confirmação.').waitFor();
    await p.getByRole('timer').getByText('3:00').waitFor();
    if (reenvios !== 1) throw new Error(`esperava 1 reenvio, houve ${reenvios}`);
  });
  await passo('reenviar com erro do servidor: mostra o motivo em português e mantém o botão', async () => {
    await p.clock.fastForward(181_000);
    respostaReenvio = { status: 429, corpo: { code: 429, error_code: 'over_email_send_rate_limit', msg: 'email rate limit exceeded' } };
    await p.getByRole('button', { name: 'Reenviar e-mail de confirmação' }).click();
    await p.getByRole('alert').getByText(/Aguarde alguns minutos/).waitFor();
    await p.getByRole('button', { name: 'Reenviar e-mail de confirmação' }).waitFor();
    respostaReenvio = null;
  });
  await passo('"Usar outro e-mail" volta ao formulário de cadastro', async () => {
    await p.getByRole('button', { name: 'Usar outro e-mail' }).click();
    await p.getByRole('heading', { name: 'Criar conta', level: 1 }).waitFor();
    await p.getByLabel('E-mail').waitFor();
  });
  await passo('cadastro com e-mail que já tem conta: avisa e oferece Entrar / Esqueci minha senha (sem cronômetro)', async () => {
    respostaSignup = () => usuario([]);                 // é assim que o Supabase sinaliza "já existe"
    await preencherCadastro('existente@exemplo.com');
    await p.getByText('Este e-mail já tem conta.').waitFor();
    await p.getByRole('button', { name: 'Esqueci minha senha' }).waitFor();
    if (await p.getByRole('timer').count()) throw new Error('não deveria haver cronômetro: nenhum e-mail foi enviado');
    await p.screenshot({ path: `${S}/shots/confirmacao-3-ja-tem-conta.png` });
    await p.getByRole('button', { name: 'Entrar', exact: true }).first().click();
    await p.getByRole('heading', { name: 'Entrar', level: 1 }).waitFor();
  });
  await passo('cadastro com falha no envio do e-mail: mostra o erro, sem cronômetro', async () => {
    respostaSignup = null;
    await p.unroute('**/auth/v1/signup**');
    await p.route('**/auth/v1/signup**', r => json(r, 500, { code: 500, error_code: 'unexpected_failure', msg: 'Error sending confirmation email' }));
    await preencherCadastro('falha@exemplo.com');
    await p.getByRole('alert').getByText(/Não conseguimos enviar o e-mail agora/).waitFor();
    if (await p.getByRole('heading', { name: 'Confirme seu e-mail' }).count()) throw new Error('não deveria mostrar "Confirme seu e-mail" quando o envio falhou');
  });
  await passo('login com e-mail não confirmado: oferece reenviar de imediato', async () => {
    respostaLogin = { status: 400, corpo: { code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' } };
    await p.goto(SITE + '/entrar');
    await p.getByLabel('E-mail').fill('pendente@exemplo.com');
    await p.getByLabel('Senha').fill('qualquer-senha-1');
    await p.getByRole('button', { name: 'Entrar', exact: true }).click();
    await p.getByRole('heading', { name: 'Confirme seu e-mail', level: 1 }).waitFor();
    await p.getByText('ainda não foi confirmado').waitFor();
    await p.getByRole('button', { name: 'Reenviar e-mail de confirmação' }).click();
    await p.getByText('Enviamos um novo e-mail de confirmação.').waitFor();
    await p.screenshot({ path: `${S}/shots/confirmacao-4-login-nao-confirmado.png` });
  });
  await passo('login com senha errada continua só mostrando o erro', async () => {
    respostaLogin = { status: 400, corpo: { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' } };
    await p.goto(SITE + '/entrar');
    await p.getByLabel('E-mail').fill('alguem@exemplo.com');
    await p.getByLabel('Senha').fill('senha-errada-123');
    await p.getByRole('button', { name: 'Entrar', exact: true }).click();
    await p.getByRole('alert').getByText('E-mail ou senha incorretos.').waitFor();
  });
  console.log('FIM');
  await b.close();
})();
