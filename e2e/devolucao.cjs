// Devolução de pagamento pelo painel (fase D4): o operador devolve o valor inteiro pelo Mercado Pago (de mentira), com ou sem encerrar o plano.
// Cobre: botão só em cobrança paga, confirmação com o aviso dos 7 dias, o Mercado Pago recebe a devolução (uma vez), pedido "Devolvida",
// plano encerrado na hora (ou mantido), auditoria do operador, cliente comum e sem login barrados.
// REGRA DO PRODUTO: nada nas telas nem nas requisições pode revelar o perfil de operação.
const { chromium } = require('playwright');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173', API = 'http://127.0.0.1:54321', MPFALSO = 'http://127.0.0.1:54399', SENHA = 'senha-teste-123';
const SEGREDO = 'segredo-de-teste-do-webhook';
const ANON = process.env.ANON_KEY || execFileSync('sh', ['-c', "grep VITE_SUPABASE_ANON_KEY .env | cut -d= -f2"], { encoding: 'utf8' }).trim();

async function aviso(dataId, { assinar = true, segredo = SEGREDO, tipo = 'payment' } = {}) {
  const ts = String(Date.now()), requestId = `req-${ts}-${Math.random().toString(36).slice(2)}`;
  const headers = { 'Content-Type': 'application/json', 'x-request-id': requestId, apikey: ANON };
  if (assinar) headers['x-signature'] = `ts=${ts},v1=${crypto.createHmac('sha256', segredo).update(`id:${dataId};request-id:${requestId};ts:${ts};`).digest('hex')}`;
  const r = await fetch(`${API}/functions/v1/cobranca-webhook?data.id=${dataId}&type=${tipo}`, { method: 'POST', headers, body: JSON.stringify({ type: tipo, data: { id: dataId } }) });
  return { status: r.status, corpo: await r.json().catch(() => null) };
}
const pagamentoNoMp = p => fetch(`${MPFALSO}/_teste/pagamento`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currency_id: 'BRL', ...p }) });

(async () => {
  const b = await chromium.launch();
  let p;
  const vazou = [];
  const semPerfil = async onde => { if (/mestre/i.test((await p.content()).replace(/Trimestres?/gi, ''))) throw new Error(`o perfil de operação apareceu na página (${onde})`); };
  const nova = async () => {
    p = await (await b.newContext({ viewport: { width: 1500, height: 1100 }, deviceScaleFactor: 1 })).newPage(); p.setDefaultTimeout(15000);
    p.on('pageerror', e => console.log('pageerror', e.message));
    p.on('request', r => { if (/mestre/i.test(r.url()) || /mestre/i.test(r.postData() || '')) vazou.push(r.url()); });
    return p;
  };
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 800)); await p.screenshot({ path: `${S}/shots/erro-devolucao.png` }).catch(() => {}); process.exit(1); } };
  const psql = q => execFileSync('docker', ['exec', 'supabase_db_FCapEx', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], { encoding: 'utf8' }).trim();
  const t = Date.now(), ID = t * 10, operadora = `devolvedor${t}@teste.dev`, adm = `admdev${t}@teste.dev`, comum = `comumdev${t}@teste.dev`;
  const empresa = `Devolvida ${t}`;
  const card = () => p.locator('article[data-empresa]', { hasText: empresa });
  const dialogo = () => p.getByRole('dialog', { name: `Cobrança · ${empresa}` });
  /** acha a empresa pela busca: em Ativas e, se o plano dela já terminou, em Vencidas */
  const acharCard = async () => {
    await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
    for (const aba of ['Ativas', 'Vencidas']) {
      await p.getByRole('tab', { name: new RegExp('^' + aba) }).click();
      await p.getByRole('searchbox', { name: 'Buscar empresa' }).fill(empresa);
      if (await p.getByText('1 empresa com este filtro').waitFor({ timeout: 4000 }).then(() => true, () => false)) break;
    }
    await card().waitFor();
  };
  const abrir = async () => { await acharCard(); await card().getByRole('button', { name: 'Cobrança', exact: true }).click(); await dialogo().waitFor(); };
  const emp = campo => psql(`select ${campo} from public.empresas where nome = '${empresa}'`);
  const EMAIL_PAGADOR = `pagador${t}@cliente.com.br`;
  // com uma renovação em andamento o formulário some: para a próxima cobrança do roteiro, a anterior é cancelada direto no banco e o diálogo reaberto
  const garantirForm = async () => {
    if (await dialogo().getByRole('form', { name: 'Nova cobrança' }).count()) return;
    psql(`update public.assinaturas set status = 'cancelada', cancelada_em = now() where empresa_nome = '${empresa}' and status <> 'cancelada'`);
    if (await dialogo().count()) await dialogo().getByRole('button', { name: 'Fechar' }).click();
    await abrir();
    await dialogo().getByRole('form', { name: 'Nova cobrança' }).waitFor();
  };
  const gerarPlano = async () => {
    await garantirForm();
    const d = dialogo();
    await d.getByLabel(/^Renovação: somar ao plano atual/).uncheck().catch(() => {});
    await d.getByLabel('E-mail da conta do Mercado Pago de quem vai pagar').fill(EMAIL_PAGADOR);
    await d.getByRole('button', { name: 'Gerar links do plano e da renovação' }).click();
    await p.getByText('Links gerados. Copie a mensagem e envie ao cliente.').last().waitFor();
  };
  const ultimoPedido = () => psql(`select id from public.pedidos where empresa_nome = '${empresa}' order by criado_em desc limit 1`);
  const cb = (campo, id) => psql(`select ${campo} from public.pedidos where id = '${id}'`);
  const estornosMp = async () => (await (await fetch(`${MPFALSO}/_teste/estornos`)).json());

  await nova();
  await passo('operador cria a empresa contratada (Empresa anual, 5 padrão + 5 premium)', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');
    await p.getByLabel('E-mail').fill(operadora); await p.getByLabel('Senha').fill(SENHA);
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').waitFor();
    psql(`insert into public.administradores_plataforma (usuario_id) select id from auth.users where email = '${operadora}'`);
    await p.reload();
    await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
    await p.getByRole('button', { name: 'Nova empresa contratada' }).click();
    const d = p.getByRole('dialog', { name: 'Nova empresa contratada' });
    await d.getByLabel('Nome da empresa').fill(empresa);
    await d.getByLabel('E-mail do administrador').fill(adm);
    await d.getByLabel('Usuários padrão').fill('5'); await d.getByLabel('Usuários premium').fill('5');
    await d.getByLabel('Cobrança').selectOption('anual');
    await d.getByRole('button', { name: 'Criar empresa e convidar' }).click();
    await p.getByText(`Empresa "${empresa}" criada e convite enviado para ${adm}.`).waitFor();
  });

  let ped1;
  await passo('gera a cobrança, o cliente paga (aviso assinado) e o botão "Devolver pagamento" aparece só na cobrança paga', async () => {
    await abrir();
    await gerarPlano();
    ped1 = ultimoPedido();
    if (await dialogo().getByRole('button', { name: 'Devolver pagamento' }).count()) throw new Error('cobrança em aberto não pode ser devolvida');
    await pagamentoNoMp({ id: ID + 1, status: 'approved', transaction_amount: 50000, external_reference: ped1, payment_type_id: 'credit_card', installments: 1 });
    const a = await aviso(ID + 1);
    if (a.corpo?.resultado !== 'aplicado') throw new Error('resposta inesperada: ' + JSON.stringify(a));
    await dialogo().getByRole('button', { name: 'Fechar' }).click();
    await abrir();
    await dialogo().getByText('Paga', { exact: true }).waitFor();
    await dialogo().getByRole('button', { name: 'Devolver pagamento' }).waitFor();
  });

  await passo('a confirmação mostra o valor, o aviso dos 7 dias e já vem marcada para encerrar o plano; "Voltar" não devolve nada', async () => {
    await dialogo().getByRole('button', { name: 'Devolver pagamento' }).click();
    const c = dialogo().getByRole('group', { name: 'Confirmar devolução' });
    await c.getByText('Devolver R$ 50.000,00 ao cliente?').waitFor();
    await c.getByText('Está dentro dos 7 dias de desistência.').waitFor();
    if (!(await c.getByLabel(/Encerrar o plano da empresa agora/).isChecked())) throw new Error('dentro dos 7 dias o encerramento deveria vir marcado');
    await p.screenshot({ path: `${S}/shots/devolucao-1-confirmar.png` });
    await c.getByRole('button', { name: 'Voltar' }).click();
    if ((await estornosMp()).length !== 0 || cb('status', ped1) !== 'pago') throw new Error('Voltar não podia devolver');
  });

  await passo('confirmar devolve no Mercado Pago (uma vez), marca "Devolvida", encerra o plano e registra na auditoria', async () => {
    const antes = (await estornosMp()).length;
    await dialogo().getByRole('button', { name: 'Devolver pagamento' }).click();
    await dialogo().getByRole('button', { name: 'Confirmar devolução' }).click();
    await p.getByText('Pagamento devolvido.').waitFor();
    await dialogo().getByText('Devolvida', { exact: true }).waitFor();
    const e = await estornosMp();
    if (e.length !== antes + 1 || e[e.length - 1].pagamento !== String(ID + 1) || !String(e[e.length - 1].chave).startsWith('estorno-')) throw new Error('devolução no Mercado Pago errada: ' + JSON.stringify(e));
    if (cb(`status || '/' || coalesce(pendencia, 'sem')`, ped1) !== 'estornado/sem') throw new Error('pedido deveria estar estornado sem pendência');
    if (psql(`select status from public.pagamentos where mp_pagamento_id = '${ID + 1}'`) !== 'refunded') throw new Error('pagamento deveria estar devolvido');
    if (psql(`select plano_fim <= now() from public.empresas where nome = '${empresa}'`) !== 't') throw new Error('o plano deveria ter terminado');
    const aud = psql(`select count(*) from public.auditoria_operador where acao = 'devolver_cobranca' and empresa_nome = '${empresa}' and (detalhes ->> 'plano_encerrado')::boolean`);
    if (aud !== '1') throw new Error('auditoria da devolução: ' + aud);
    if (await dialogo().getByRole('button', { name: 'Devolver pagamento' }).count()) throw new Error('cobrança já devolvida não oferece devolver de novo');
    await semPerfil('depois de devolver');
    await p.screenshot({ path: `${S}/shots/devolucao-2-devolvida.png` });
  });

  await passo('o aviso do Mercado Pago sobre a devolução chega depois e não bagunça nada (já estava registrado)', async () => {
    const a = await aviso(ID + 1);
    if (a.status !== 200) throw new Error('aviso deveria dar 200: ' + JSON.stringify(a));
    if (cb(`status || '/' || coalesce(pendencia, 'sem')`, ped1) !== 'estornado/sem') throw new Error('o aviso não podia recriar pendência');
  });

  await passo('segunda cobrança paga, devolvida SEM encerrar o plano: o plano continua e o painel avisa quando passaram os 7 dias', async () => {
    await p.reload(); await abrir();
    await gerarPlano();
    const ped2 = ultimoPedido();
    await pagamentoNoMp({ id: ID + 2, status: 'approved', transaction_amount: 50000, external_reference: ped2, payment_type_id: 'bank_transfer', installments: 1 });
    const a = await aviso(ID + 2);
    if (a.corpo?.resultado !== 'aplicado') throw new Error('resposta inesperada: ' + JSON.stringify(a));
    psql(`update public.pedidos set pago_em = now() - interval '9 days' where id = '${ped2}'`);
    await dialogo().getByRole('button', { name: 'Fechar' }).click();
    await abrir();
    const cartao = dialogo().getByRole('article', { name: /^Cobrança / }).filter({ hasText: 'Paga' });
    await cartao.getByRole('button', { name: 'Devolver pagamento' }).click();
    const c = dialogo().getByRole('group', { name: 'Confirmar devolução' });
    await c.getByText(/Já passaram os 7 dias de desistência/).waitFor();
    if (await c.getByLabel(/Encerrar o plano da empresa agora/).isChecked()) throw new Error('passados os 7 dias o encerramento não deveria vir marcado');
    const fim = emp('plano_fim');
    await c.getByRole('button', { name: 'Confirmar devolução' }).click();
    await p.getByText('Pagamento devolvido.').waitFor();
    if (cb('status', ped2) !== 'estornado') throw new Error('segunda cobrança deveria estar estornada');
    if (emp('plano_fim') !== fim) throw new Error('o plano não podia mudar sem o encerramento');
    if (psql(`select count(*) from public.auditoria_operador where acao = 'devolver_cobranca' and empresa_nome = '${empresa}'`) !== '2') throw new Error('deveria haver 2 devoluções na auditoria');
  });

  await passo('sem login ou com conta de cliente a devolução é barrada (401 e 403); nada muda', async () => {
    const pedido = ped1;
    const sem = await fetch(`${API}/functions/v1/cobranca-estorno`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: `Bearer ${ANON}` }, body: JSON.stringify({ pedido_id: pedido }) });
    if (sem.status !== 401) throw new Error('sem login deveria dar 401, deu ' + sem.status);
    const cad = await (await fetch(`${API}/auth/v1/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON }, body: JSON.stringify({ email: comum, password: SENHA }) })).json();
    const tok = cad.access_token;
    if (!tok) throw new Error('não consegui criar a conta de cliente do teste');
    const com = await fetch(`${API}/functions/v1/cobranca-estorno`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: `Bearer ${tok}` }, body: JSON.stringify({ pedido_id: pedido }) });
    if (com.status !== 403) throw new Error('cliente deveria levar 403, levou ' + com.status);
    const rpc = await fetch(`${API}/rest/v1/rpc/registrar_estorno`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: `Bearer ${tok}` }, body: JSON.stringify({ p_pedido: pedido, p_operador: null, p_encerrar: true }) });
    if (rpc.ok) throw new Error('cliente não deveria executar registrar_estorno');
  });

  if (vazou.length) { console.log('✘ o perfil de operação vazou em requisições:', vazou.join(', ')); process.exit(1); }
  await b.close();
})().catch(e => { console.log('✘ erro geral -', e.message); process.exit(1); });
