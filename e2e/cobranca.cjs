// Cobrança pelo Mercado Pago (fase D1): o operador gera o link de pagamento no painel; quando o Mercado Pago avisa que o pagamento foi
// aprovado, o servidor libera o plano sozinho. Usa o Mercado Pago de mentira (e2e/mercadopago-falso.cjs, porta 54399, ligado pelo rodar.sh).
// Cobre: link gerado e guardado, aviso sem/ com assinatura errada recusado, pagamento aprovado aplica o contrato uma única vez,
// aviso repetido não estende de novo, cobrança cancelada paga depois vira pendência, cliente comum não gera cobrança.
// Desde a fase D3b a tela só oferece cobrança com renovação (automática ou mensal): cada pedido nasce junto com a renovação no cartão,
// que este roteiro cancela entre um pedido e outro para liberar o formulário. O pagamento aprovado é o mesmo de sempre.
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
  const semPerfil = async onde => { if (/mestre/i.test(await p.content())) throw new Error(`o perfil de operação apareceu na página (${onde})`); };
  const nova = async () => {
    p = await (await b.newContext({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1 })).newPage(); p.setDefaultTimeout(15000);
    p.on('pageerror', e => console.log('pageerror', e.message));
    p.on('request', r => { if (/mestre/i.test(r.url()) || /mestre/i.test(r.postData() || '')) vazou.push(r.url()); });
    return p;
  };
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 800)); await p.screenshot({ path: `${S}/shots/erro.png` }).catch(() => {}); process.exit(1); } };
  const psql = q => execFileSync('docker', ['exec', 'supabase_db_FCapEx', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], { encoding: 'utf8' }).trim();
  const t = Date.now(), ID = t * 10, operadora = `cobrador${t}@teste.dev`, adm = `admcob${t}@teste.dev`, cliente = `clicob${t}@teste.dev`;
  const empresa = `Cobrada ${t}`;
  const card = () => p.locator('article[data-empresa]', { hasText: empresa });
  const dialogo = () => p.getByRole('dialog', { name: `Cobrança · ${empresa}` });
  const acharCard = async () => {
    await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
    await p.getByRole('searchbox', { name: 'Buscar empresa' }).fill(empresa);
    await p.getByText('1 empresa com este filtro').waitFor();
    await card().waitFor();
  };
  const pedidoId = desc => psql(`select id from public.pedidos where empresa_nome = '${empresa}' and descricao like '${desc}%' order by criado_em desc limit 1`);
  const cb = (campo, id) => psql(`select ${campo} from public.pedidos where id = '${id}'`);
  const emp = campo => psql(`select ${campo} from public.empresas where nome = '${empresa}'`);
  const EMAIL_PAGADOR = `pagador${t}@cliente.com.br`;
  const valorForm = () => dialogo().getByLabel('Valor da cobrança em reais').inputValue();
  // gera o plano e a renovação automática pela tela (o e-mail da conta do Mercado Pago é obrigatório)
  const gerarPlano = async (d, { somar = true } = {}) => {
    if (!somar) await d.getByLabel(/^Renovação: somar ao plano atual/).uncheck().catch(() => {});
    await d.getByLabel('E-mail da conta do Mercado Pago de quem vai pagar').fill(EMAIL_PAGADOR);
    await d.getByRole('button', { name: 'Gerar links do plano e da renovação' }).click();
    await p.getByText('Links gerados. Copie a mensagem e envie ao cliente.').last().waitFor();
  };
  // a renovação anterior sai do caminho (cancelada direto no banco) e o diálogo é reaberto com o formulário livre
  const liberarFormulario = async () => {
    psql(`update public.assinaturas set status = 'cancelada', cancelada_em = now() where empresa_nome = '${empresa}' and status <> 'cancelada'`);
    await p.reload(); await acharCard();
    await card().getByRole('button', { name: 'Cobrança', exact: true }).click();
    await dialogo().getByRole('heading', { name: 'Nova cobrança' }).waitFor();
  };

  await nova();
  await passo('operador cai no painel e cria a empresa contratada (Empresa anual, 5 padrão + 5 premium)', async () => {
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
    await acharCard();
  });

  await passo('o botão Cobrança abre o diálogo com o valor sugerido pelo contrato (5 padrão × R$ 350 + 5 premium × R$ 650, 10 meses)', async () => {
    await card().getByRole('button', { name: 'Cobrança', exact: true }).click();
    await dialogo().getByText('Nenhuma cobrança ainda.').waitFor();
    await dialogo().getByLabel('Valor da cobrança em reais').waitFor();
    if (await valorForm() !== '50.000,00') throw new Error('valor sugerido errado: ' + await valorForm());
    await dialogo().getByRole('radio', { name: /Renovação automática/ }).waitFor();
    await dialogo().getByRole('note', { name: 'Aviso da renovação' }).getByText(/2 links/).waitFor();
    await dialogo().getByText(/o administrador não é cobrado/).waitFor();
    await p.screenshot({ path: `${S}/shots/cobranca-1-dialogo.png` });
    await semPerfil('diálogo de cobrança');
  });
  await passo('mais um usuário padrão muda o valor sugerido; menos de 10 usuários bloqueia', async () => {
    const d = dialogo();
    await d.getByLabel('E-mail da conta do Mercado Pago de quem vai pagar').fill(EMAIL_PAGADOR);
    await d.getByLabel('Usuários padrão').fill('6');
    if (await valorForm() !== '53.500,00') throw new Error('valor sugerido errado: ' + await valorForm());
    await d.getByLabel('Usuários premium').fill('3');
    await d.getByText(/no mínimo 10 usuários/).waitFor();
    if (await d.getByRole('button', { name: /Gerar links/ }).isEnabled()) throw new Error('com 9 usuários o botão deveria estar desligado');
    await d.getByLabel('Usuários premium').fill('5');
    if (await valorForm() !== '53.500,00') throw new Error('valor sugerido errado: ' + await valorForm());
  });
  let pedido;
  await passo('o operador ajusta o valor (desconto combinado) e gera o link de pagamento: aparece na lista, copiável', async () => {
    const d = dialogo();
    const emDoze = psql(`select to_char(((now() at time zone 'America/Sao_Paulo')::date + interval '12 months')::date, 'DD/MM/YYYY')`);
    // a empresa recém-criada já tem um contrato vigente (de 12 meses): é a primeira contratação, o plano conta do pagamento e não soma
    await d.getByLabel(/^Renovação: somar ao plano atual/).uncheck();
    await d.getByText(`Depois do pagamento o plano vai até ${emDoze}.`).waitFor();
    await d.getByLabel('Valor da cobrança em reais').fill('50.000,00');
    await gerarPlano(d);
    await d.getByRole('group', { name: 'Mensagem para o cliente' }).waitFor();
    const l = d.getByLabel('Link de pagamento');
    await l.waitFor();
    pedido = pedidoId('FCapEx Empresa · 12 meses');
    if (!/^[0-9a-f-]{36}$/.test(pedido)) throw new Error('pedido não encontrado no banco: ' + pedido);
    const v = await l.inputValue();
    if (v !== `http://127.0.0.1:54399/pagar/${pedido}`) throw new Error('link inesperado: ' + v);
    await d.getByText('Aguardando pagamento').waitFor();
    await d.getByText(/até 12x no cartão/).first().waitFor();
    await d.getByRole('button', { name: 'Copiar link', exact: true }).waitFor();
    await p.screenshot({ path: `${S}/shots/cobranca-2-link.png` });
    await semPerfil('cobrança gerada');
  });
  await passo('o Mercado Pago recebeu o pedido certo: referência, valor, até 12 parcelas, aviso para o webhook e expiração', async () => {
    const prefs = await (await fetch(`${MPFALSO}/_teste/preferencias`)).json();
    const pr = prefs.find(x => x.external_reference === pedido);
    if (!pr) throw new Error('o Mercado Pago de mentira não recebeu a preferência');
    if (pr.items[0].unit_price !== 50000 || pr.items[0].currency_id !== 'BRL') throw new Error('valor errado: ' + JSON.stringify(pr.items));
    if (pr.payment_methods.installments !== 12) throw new Error('parcelas erradas: ' + JSON.stringify(pr.payment_methods));
    if (!/\/functions\/v1\/cobranca-webhook$/.test(pr.notification_url)) throw new Error('notification_url: ' + pr.notification_url);
    if (!pr.expires || !pr.expiration_date_to) throw new Error('o link deveria expirar');
    if (pr.chave !== pedido) throw new Error('falta a chave de idempotência');
    if (cb('status', pedido) !== 'aberto' || emp('plano') !== 'empresa') throw new Error('gerar o link não pode mudar o contrato');
  });

  await passo('aviso sem assinatura, com segredo errado ou de tipo desconhecido não libera nada', async () => {
    await pagamentoNoMp({ id: ID + 1, status: 'approved', transaction_amount: 50000, external_reference: pedido, payment_type_id: 'credit_card', installments: 3 });
    const a = await aviso(ID + 1, { assinar: false });
    if (a.status !== 401) throw new Error('sem assinatura deveria dar 401, deu ' + a.status);
    const c = await aviso(ID + 1, { segredo: 'outro-segredo' });
    if (c.status !== 401) throw new Error('assinatura errada deveria dar 401, deu ' + c.status);
    const d = await aviso(ID + 1, { tipo: 'merchant_order' });
    if (d.status !== 200 || !d.corpo?.ignorado) throw new Error('tipo desconhecido deveria ser ignorado: ' + JSON.stringify(d));
    if (cb('status', pedido) !== 'aberto') throw new Error('o pedido não podia mudar');
  });
  const fimAntes = () => emp(`to_char(plano_fim at time zone 'America/Sao_Paulo', 'YYYY-MM-DD HH24:MI:SS')`);
  await passo('pagamento aprovado e assinado: o plano é aplicado (6 padrão + 5 premium, 12 meses) e o pedido fica pago', async () => {
    const a = await aviso(ID + 1);
    if (a.status !== 200 || a.corpo?.resultado !== 'aplicado') throw new Error('resposta inesperada: ' + JSON.stringify(a));
    if (cb('status', pedido) !== 'pago') throw new Error('o pedido deveria estar pago');
    if (emp(`usuarios_padrao || '/' || usuarios_premium || '/' || ciclo`) !== '6/5/anual') throw new Error('contrato errado: ' + emp(`usuarios_padrao || '/' || usuarios_premium`));
    const fim = emp(`to_char(plano_fim at time zone 'America/Sao_Paulo', 'YYYY-MM-DD HH24:MI:SS')`);
    const esperado = psql(`select to_char(((now() at time zone 'America/Sao_Paulo')::date + interval '12 months')::date + time '23:59:59', 'YYYY-MM-DD HH24:MI:SS')`);
    if (fim !== esperado) throw new Error(`fim do plano ${fim}, esperado ${esperado}`);
  });
  let fim1;
  await passo('o mesmo aviso repetido não estende o plano de novo nem duplica o pagamento', async () => {
    fim1 = fimAntes();
    const a = await aviso(ID + 1);
    if (a.status !== 200 || a.corpo?.resultado !== 'ja_aplicado') throw new Error('deveria ser "ja_aplicado": ' + JSON.stringify(a));
    if (fimAntes() !== fim1) throw new Error('o plano foi estendido de novo');
    if (psql(`select count(*) from public.pagamentos where mp_pagamento_id = '${ID + 1}'`) !== '1') throw new Error('pagamento duplicado');
  });
  await passo('pagamento que não é do FCapEx (sem referência) e pagamento inexistente são ignorados com 200', async () => {
    await pagamentoNoMp({ id: ID + 2, status: 'approved', transaction_amount: 10, external_reference: 'outra-loja-123' });
    const a = await aviso(ID + 2);
    if (a.status !== 200 || !a.corpo?.ignorado) throw new Error('deveria ser ignorado: ' + JSON.stringify(a));
    const c = await aviso(ID + 99);
    if (c.status !== 200 || !c.corpo?.ignorado) throw new Error('inexistente deveria ser ignorado: ' + JSON.stringify(c));
  });
  await passo('o painel mostra a cobrança paga, o pagamento (cartão em 3x) e o novo fim do plano', async () => {
    await p.reload();
    await acharCard();
    await card().getByText(/Ativo até/).waitFor();
    await card().getByRole('button', { name: 'Cobrança', exact: true }).click();
    const d = dialogo();
    await d.getByText('Paga', { exact: true }).waitFor();
    await d.getByText(`Pagamento ${ID + 1}: aprovado · cartão de crédito em 3x · R$ 50.000,00`).waitFor();
    if (await d.getByLabel('Link de pagamento').count()) throw new Error('cobrança paga não precisa mais do link');
    await p.screenshot({ path: `${S}/shots/cobranca-3-paga.png` });
    await semPerfil('cobrança paga');
  });
  await passo('renovação: a nova cobrança soma 12 meses ao fim do plano vigente e o aviso mostra a nova data', async () => {
    await liberarFormulario();
    const d = dialogo();
    const esperado = psql(`select to_char((plano_fim at time zone 'America/Sao_Paulo')::date + interval '12 months', 'DD/MM/YYYY') from public.empresas where nome = '${empresa}'`);
    await d.getByLabel(/^Renovação: somar ao plano atual/).waitFor();
    await d.getByText(`Depois do pagamento o plano vai até ${esperado}.`).waitFor();
    await gerarPlano(d);
    await d.getByText('FCapEx Empresa · 12 meses · 6 padrão + 5 premium').nth(0).waitFor();
    const ren = pedidoId('FCapEx Empresa · 12 meses');
    if (cb('renovacao', ren) !== 't') throw new Error('o pedido deveria ser renovação');
    await pagamentoNoMp({ id: ID + 5, status: 'approved', transaction_amount: 53500, external_reference: ren, payment_type_id: 'bank_transfer', installments: 1 });
    const a = await aviso(ID + 5);
    if (a.corpo?.resultado !== 'aplicado') throw new Error('resposta inesperada: ' + JSON.stringify(a));
    const fim = emp(`to_char(plano_fim at time zone 'America/Sao_Paulo', 'YYYY-MM-DD HH24:MI:SS')`);
    const dobro = psql(`select to_char((('${fim1}'::timestamp) + interval '12 months'), 'YYYY-MM-DD HH24:MI:SS')`);
    if (fim !== dobro) throw new Error(`renovação: fim ${fim}, esperado ${dobro}`);
  });
  await passo('cobrança cancelada pelo operador; se alguém pagar depois, vira pendência e o contrato não muda', async () => {
    await liberarFormulario();
    const d = dialogo();
    await gerarPlano(d, { somar: false });
    const ind = pedidoId('FCapEx Empresa · 12 meses');
    await d.getByRole('button', { name: 'Cancelar cobrança' }).click();
    await p.getByText('Cobrança cancelada.').waitFor();
    await d.getByText('Cancelada', { exact: true }).waitFor();
    const fim = fimAntes();
    await pagamentoNoMp({ id: ID + 3, status: 'approved', transaction_amount: 53500, external_reference: ind, payment_type_id: 'bank_transfer', installments: 1 });
    const a = await aviso(ID + 3);
    if (a.corpo?.resultado !== 'pago_apos_cancelar') throw new Error('resposta inesperada: ' + JSON.stringify(a));
    if (fimAntes() !== fim || emp('plano') !== 'empresa') throw new Error('o contrato não podia mudar');
    await p.reload(); await acharCard();
    await card().getByRole('button', { name: 'Cobrança', exact: true }).click();
    await dialogo().getByText(/Pago depois de a cobrança ser cancelada/).waitFor();
    await dialogo().getByRole('button', { name: 'Já resolvi' }).click();
    await dialogo().getByText(/Pago depois de a cobrança ser cancelada/).waitFor({ state: 'detached' });
  });
  await passo('valor pago diferente do pedido não libera o plano', async () => {
    await liberarFormulario();
    const d = dialogo();
    await gerarPlano(d, { somar: false });
    await d.getByRole('button', { name: 'Cancelar cobrança' }).waitFor();
    const ind = pedidoId('FCapEx Empresa · 12 meses');
    await pagamentoNoMp({ id: ID + 4, status: 'approved', transaction_amount: 1000, external_reference: ind, payment_type_id: 'credit_card', installments: 1 });
    const a = await aviso(ID + 4);
    if (a.corpo?.resultado !== 'valor_divergente') throw new Error('resposta inesperada: ' + JSON.stringify(a));
    if (cb('status', ind) !== 'aberto' || emp('plano') !== 'empresa') throw new Error('não podia liberar com valor diferente');
  });
  await passo('a auditoria do operador registra gerar e cancelar cobrança', async () => {
    if (psql(`select count(*) from public.auditoria_operador where empresa_nome = '${empresa}' and acao = 'gerar_cobranca'`) !== '4') throw new Error('gerar_cobranca deveria ter 4 registros');
    if (psql(`select count(*) from public.auditoria_operador where empresa_nome = '${empresa}' and acao = 'cancelar_cobranca'`) !== '1') throw new Error('cancelar_cobranca deveria ter 1 registro');
  });

  await passo('um cliente comum (qualquer conta) não consegue gerar link nem listar cobranças', async () => {
    const r = await fetch(`${API}/auth/v1/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON }, body: JSON.stringify({ email: cliente, password: SENHA }) });
    const tok = (await r.json()).access_token;
    if (!tok) throw new Error('não consegui criar a conta de teste');
    const sem = await fetch(`${API}/functions/v1/cobranca-link`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: `Bearer ${ANON}` }, body: JSON.stringify({ pedido_id: pedido }) });
    if (sem.status !== 401) throw new Error('sem login deveria dar 401, deu ' + sem.status);
    const com = await fetch(`${API}/functions/v1/cobranca-link`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: `Bearer ${tok}` }, body: JSON.stringify({ pedido_id: pedido }) });
    if (com.status !== 403) throw new Error('cliente deveria levar 403, levou ' + com.status);
    const lista = await fetch(`${API}/rest/v1/rpc/listar_pedidos`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: `Bearer ${tok}` }, body: JSON.stringify({ p_empresa: psql(`select id from public.empresas where nome = '${empresa}'`) }) });
    if (lista.ok) throw new Error('cliente não deveria listar cobranças');
    const tabela = await fetch(`${API}/rest/v1/pedidos?select=id`, { headers: { apikey: ANON, Authorization: `Bearer ${tok}` } });
    if (tabela.ok) throw new Error('cliente não deveria ler a tabela de pedidos');
  });
  if (vazou.length) { console.log('✘ o perfil de operação vazou em requisições:', vazou.join(', ')); process.exit(1); }
  await b.close();
})().catch(e => { console.log('✘ erro geral -', e.message); process.exit(1); });
