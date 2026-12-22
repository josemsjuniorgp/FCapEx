// Cobrança pelo administrador da empresa (fase D2): contratar e renovar pela página Plano, pagando no Mercado Pago.
// Usa o Mercado Pago de mentira (e2e/mercadopago-falso.cjs). A chave "autoatendimento_cobranca" nasce DESLIGADA: este roteiro a liga e desliga de novo no fim.
// Cobre: desligado (só o pedido por e-mail), ligado (botão Contratar ou renovar), valor calculado no servidor, mínimo de 10 usuários,
// ida ao pagamento, aprovação libera o plano, volta do Mercado Pago, renovação soma, não reduz vagas, cancelar cobrança.
// REGRA DO PRODUTO: nada nas telas nem nas requisições pode revelar o perfil de operação.
const { chromium } = require('playwright');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173', API = 'http://127.0.0.1:54321', MPFALSO = 'http://127.0.0.1:54399', SENHA = 'senha-teste-123';
const SEGREDO = 'segredo-de-teste-do-webhook';
const ANON = process.env.ANON_KEY || execFileSync('sh', ['-c', "grep VITE_SUPABASE_ANON_KEY .env | cut -d= -f2"], { encoding: 'utf8' }).trim();

async function aviso(dataId) {
  const ts = String(Date.now()), requestId = `req-${ts}-${Math.random().toString(36).slice(2)}`;
  const headers = { 'Content-Type': 'application/json', 'x-request-id': requestId, apikey: ANON,
    'x-signature': `ts=${ts},v1=${crypto.createHmac('sha256', SEGREDO).update(`id:${dataId};request-id:${requestId};ts:${ts};`).digest('hex')}` };
  const r = await fetch(`${API}/functions/v1/cobranca-webhook?data.id=${dataId}&type=payment`, { method: 'POST', headers, body: JSON.stringify({ type: 'payment', data: { id: dataId } }) });
  return { status: r.status, corpo: await r.json().catch(() => null) };
}
const pagamentoNoMp = p => fetch(`${MPFALSO}/_teste/pagamento`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currency_id: 'BRL', ...p }) });

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 })).newPage(); p.setDefaultTimeout(15000);
  const vazou = [];
  p.on('pageerror', e => console.log('pageerror', e.message));
  p.on('request', r => { if (/mestre/i.test(r.url()) || /mestre/i.test(r.postData() || '')) vazou.push(r.url()); });
  const psql = q => execFileSync('docker', ['exec', 'supabase_db_FCapEx', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], { encoding: 'utf8' }).trim();
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 800)); await p.screenshot({ path: `${S}/shots/erro-autoatendimento.png` }).catch(() => {}); psql(`update public.plataforma_config set valor = 'desligado' where chave = 'autoatendimento_cobranca'`); process.exit(1); } };
  const t = Date.now(), ID = t * 10, email = `autoatend${t}@teste.dev`, empresa = `Autoatendimento ${t}`;
  const menu = nome => U.nav(p).getByRole('link', { name: nome, exact: true });
  const emp = campo => psql(`select ${campo} from public.empresas where nome = '${empresa}'`);
  const pedido = desc => psql(`select id from public.pedidos where empresa_nome = '${empresa}' and descricao like '${desc}%' order by criado_em desc limit 1`);
  const dialogo = () => p.getByRole('dialog', { name: 'Contratar ou renovar o plano' });
  const abrirPlano = async () => { await menu('Plano').click(); await p.getByRole('heading', { name: `Plano · ${empresa}` }).waitFor(); };

  psql(`update public.plataforma_config set valor = 'desligado' where chave = 'autoatendimento_cobranca'`);

  await passo('conta e empresa nova no plano Grátis', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(email); await p.getByLabel('Senha').fill(SENHA);
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByText('Cadastre sua empresa').waitFor();
    await p.getByPlaceholder('Nome da empresa').fill(empresa);
    await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('heading', { name: 'Projetos' }).waitFor();
    psql(`update public.empresas set plano = 'gratis' where nome = '${empresa}'`);
    await p.reload(); await p.getByRole('heading', { name: 'Projetos' }).waitFor();
  });

  await passo('com a chave desligada o administrador só vê o pedido por e-mail (sem botão de pagamento)', async () => {
    await abrirPlano();
    await p.getByRole('button', { name: 'Pedir contratação ou upgrade' }).waitFor();
    if (await p.getByRole('button', { name: 'Contratar ou renovar' }).count()) throw new Error('o botão de pagamento não deveria aparecer com a chave desligada');
    await p.getByText('A cobrança automática (Pix, boleto e cartão) ainda não está disponível.').waitFor();
    const r = await fetch(`${API}/rest/v1/rpc/criar_pedido_cliente`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: `Bearer ${await p.evaluate(() => Object.keys(localStorage).filter(k => /auth-token/.test(k)).map(k => JSON.parse(localStorage.getItem(k)).access_token)[0])}` },
      body: JSON.stringify({ emp: psql(`select id from public.empresas where nome = '${empresa}'`), p_plano: 'empresa', p_ciclo: 'anual', p_padrao: 6, p_premium: 5, p_parcelas: 12 }) });
    if (r.ok) throw new Error('o banco não deveria criar a cobrança com a chave desligada');
  });

  psql(`update public.plataforma_config set valor = 'ligado' where chave = 'autoatendimento_cobranca'`);
  await passo('com a chave ligada aparece "Contratar ou renovar"', async () => {
    await p.reload(); await p.getByRole('heading', { name: `Plano · ${empresa}` }).waitFor();
    await p.getByRole('button', { name: 'Contratar ou renovar' }).waitFor();
    await p.getByText('O pagamento é feito por cartão, Pix ou boleto, na página segura do Mercado Pago.').waitFor();
    await p.screenshot({ path: `${S}/shots/autoatendimento-1-plano.png` });
  });

  await passo('o diálogo mostra o total calculado (5 padrão + 5 premium, anual = R$ 50.000,00); menos de 10 usuários bloqueia', async () => {
    await p.getByRole('button', { name: 'Contratar ou renovar' }).click();
    await dialogo().waitFor();
    await dialogo().getByLabel('Total a pagar').filter({ hasText: 'R$ 50.000,00' }).waitFor();
    await dialogo().getByLabel('Usuários padrão').fill('4');
    await dialogo().getByText('O plano Empresa precisa de no mínimo 10 usuários').waitFor();
    if (!(await dialogo().getByRole('button', { name: /Ir para o pagamento/ }).isDisabled())) throw new Error('com menos de 10 usuários o botão deveria estar desabilitado');
    await dialogo().getByLabel('Usuários padrão').fill('6');
    await dialogo().getByLabel('Total a pagar').filter({ hasText: 'R$ 53.500,00' }).waitFor();
    await dialogo().getByText(/Depois do pagamento o plano vai até \d\d\/\d\d\/\d{4}/).waitFor();
    await dialogo().getByText('Nenhuma cobrança ainda.').waitFor();
    await p.screenshot({ path: `${S}/shots/autoatendimento-2-dialogo.png` });
  });

  let ped;
  await passo('"Ir para o pagamento" cria a cobrança (valor do servidor) e leva à página do Mercado Pago', async () => {
    await dialogo().getByRole('button', { name: /Ir para o pagamento/ }).click();
    await p.waitForURL(/127\.0\.0\.1:54399\/pagar\//);
    ped = pedido('FCapEx Empresa · 12 meses · 6 padrão + 5 premium');
    if (!ped) throw new Error('a cobrança não foi criada');
    const l = psql(`select valor_centavos || '/' || parcelas_max || '/' || renovacao || '/' || status || '/' || (link_pagamento is not null) from public.pedidos where id = '${ped}'`);
    if (l !== '5350000/12/false/aberto/true') throw new Error('cobrança gravada errada: ' + l);
    if (!p.url().endsWith(ped)) throw new Error('foi para o link errado: ' + p.url());
    const prefs = await (await fetch(`${MPFALSO}/_teste/preferencias`)).json();
    const pref = prefs.find(x => x.external_reference === ped);
    if (!pref || pref.items[0].unit_price !== 53500 || !String(pref.back_urls?.success).endsWith('/plano')) throw new Error('preferência errada no Mercado Pago: ' + JSON.stringify(pref));
  });

  await passo('o Mercado Pago aprova e avisa: o plano é liberado; ao voltar, a página Plano mostra o novo plano', async () => {
    await pagamentoNoMp({ id: ID + 1, status: 'approved', transaction_amount: 53500, external_reference: ped, payment_type_id: 'credit_card', installments: 5 });
    const a = await aviso(ID + 1);
    if (a.status !== 200 || a.corpo?.resultado !== 'aplicado') throw new Error('resposta inesperada: ' + JSON.stringify(a));
    if (emp(`plano || '/' || ciclo || '/' || usuarios_padrao || '/' || usuarios_premium`) !== 'empresa/anual/6/5') throw new Error('contrato errado');
    await p.goto(`${SITE}/plano?collection_status=approved&payment_id=${ID + 1}`);
    await p.getByText('Obrigado! Assim que o Mercado Pago confirmar o pagamento').waitFor();
    await p.locator('.pill', { hasText: 'Empresa' }).first().waitFor();
    await p.getByText('O plano termina em').waitFor();
    await p.screenshot({ path: `${S}/shots/autoatendimento-3-voltou.png` });
  });

  await passo('renovação: o diálogo avisa que soma ao plano atual; reduzir vagas é barrado; a lista mostra a cobrança paga', async () => {
    await p.getByRole('button', { name: 'Contratar ou renovar' }).click();
    await dialogo().waitFor();
    await dialogo().getByText(/Renovação: soma ao plano atual, que vai até/).waitFor();
    await dialogo().getByLabel('Usuários padrão').fill('5');
    await dialogo().getByText('Com o plano em vigor não é possível reduzir as vagas').waitFor();
    if (!(await dialogo().getByRole('button', { name: /Ir para o pagamento/ }).isDisabled())) throw new Error('reduzir vagas deveria bloquear');
    await dialogo().getByLabel('Usuários padrão').fill('6');
    const cartao = dialogo().getByRole('article', { name: /6 padrão \+ 5 premium/ });
    await cartao.getByText('Paga', { exact: true }).waitFor();
    await p.screenshot({ path: `${S}/shots/autoatendimento-4-renovacao.png` });
  });

  await passo('nova renovação em aberto: aparece na lista com Pagar e Cancelar; cancelar funciona', async () => {
    const fimAntes = emp(`plano_fim`);
    await dialogo().getByLabel('Usuários padrão').fill('7');
    await dialogo().getByRole('button', { name: /Ir para o pagamento/ }).click();
    await p.waitForURL(/127\.0\.0\.1:54399\/pagar\//);
    const ren = pedido('FCapEx Empresa · 12 meses · 7 padrão + 5 premium');
    if (psql(`select renovacao || '/' || valor_centavos from public.pedidos where id = '${ren}'`) !== 'true/5700000') throw new Error('renovação gravada errada');
    if (emp(`plano_fim`) !== fimAntes) throw new Error('criar a cobrança não pode mexer no plano');
    await p.goto(SITE + '/plano');
    await p.getByRole('heading', { name: `Plano · ${empresa}` }).waitFor();
    await p.getByRole('button', { name: 'Contratar ou renovar' }).click();
    const cartao = dialogo().getByRole('article', { name: /7 padrão \+ 5 premium/ });
    await cartao.getByText('Aguardando pagamento').waitFor();
    await cartao.getByRole('button', { name: 'Pagar' }).waitFor();
    await cartao.getByRole('button', { name: 'Cancelar cobrança' }).click();
    await cartao.getByText('Cancelada', { exact: true }).waitFor();
    if (psql(`select status from public.pedidos where id = '${ren}'`) !== 'cancelado') throw new Error('o pedido deveria estar cancelado');
  });

  await passo('o perfil de operação não aparece em nenhuma tela', async () => {
    if (/mestre/i.test((await p.content()).replace(/Trimestres?/gi, ''))) throw new Error('o perfil de operação apareceu na página');
  });

  psql(`update public.plataforma_config set valor = 'desligado' where chave = 'autoatendimento_cobranca'`);
  if (vazou.length) { console.log('✘ o perfil de operação vazou em requisições:', vazou.join(', ')); process.exit(1); }
  await b.close();
})().catch(e => { console.log('✘ erro geral -', e.message); process.exit(1); });
