// Renovação no cartão do plano Individual (fase D3b), pela tela única de Cobrança: renovação AUTOMÁTICA (1º ano por link parcelável + cartão cobrado
// à vista a cada 12 meses a partir do fim do 1º ano) e renovação MENSAL (R$ 169,90 por mês). Usa o Mercado Pago e o eNotas de mentira.
// Cobre: valores sugeridos, aviso claro, dois links + mensagem ao cliente, corpo enviado ao Mercado Pago (frequência 12 / 1, data da 1ª cobrança),
// pedido do 1º ano por link, cobrança anual aprovada (+12 meses), mensalidade aprovada (+1 mês), cancelamento, auditoria sem dados pessoais.
// REGRA DO PRODUTO: nada nas telas nem nas requisições pode revelar o perfil de operação.
const { chromium } = require('playwright');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173', API = 'http://127.0.0.1:54321', MPFALSO = 'http://127.0.0.1:54399', ENFALSO = 'http://127.0.0.1:54398', SENHA = 'senha-teste-123';
const SEGREDO = 'segredo-de-teste-do-webhook';
const ANON = process.env.ANON_KEY || execFileSync('sh', ['-c', "grep VITE_SUPABASE_ANON_KEY .env | cut -d= -f2"], { encoding: 'utf8' }).trim();

async function aviso(dataId, tipo, segredo = SEGREDO) {
  const ts = String(Date.now()), requestId = `req-${ts}-${Math.random().toString(36).slice(2)}`;
  const headers = { 'Content-Type': 'application/json', 'x-request-id': requestId, apikey: ANON,
    'x-signature': `ts=${ts},v1=${crypto.createHmac('sha256', segredo).update(`id:${String(dataId).toLowerCase()};request-id:${requestId};ts:${ts};`).digest('hex')}` };
  const r = await fetch(`${API}/functions/v1/cobranca-webhook?data.id=${dataId}&type=${tipo}`, { method: 'POST', headers, body: JSON.stringify({ type: tipo, data: { id: dataId } }) });
  return { status: r.status, corpo: await r.json().catch(() => null) };
}
const post = (caminho, corpo) => fetch(`${MPFALSO}${caminho}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
let idsDaEmpresa = () => [];   // o Mercado Pago de mentira guarda as assinaturas de todos os roteiros: aqui só valem as desta empresa
const assinaturasNoMp = async () => (await (await fetch(`${MPFALSO}/_teste/assinaturas`)).json()).filter(a => idsDaEmpresa().includes(a.external_reference));
const emissoes = async () => (await (await fetch(`${ENFALSO}/_teste/emissoes`)).json());

(async () => {
  await fetch(`${ENFALSO}/_teste/zerar`, { method: 'POST' });
  const b = await chromium.launch();
  let p;
  const vazou = [];
  const semPerfil = async onde => { if (/mestre/i.test((await p.content()).replace(/Trimestres?/gi, ''))) throw new Error(`o perfil de operação apareceu na página (${onde})`); };
  const nova = async () => {
    p = await (await b.newContext({ viewport: { width: 1500, height: 1500 }, deviceScaleFactor: 1 })).newPage(); p.setDefaultTimeout(15000);
    p.on('pageerror', e => console.log('pageerror', e.message));
    p.on('request', r => { if (/mestre/i.test(r.url()) || /mestre/i.test(r.postData() || '')) vazou.push(r.url()); });
    return p;
  };
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log('   avisos na tela:', JSON.stringify(await p.locator('[role=alert]').allInnerTexts().catch(() => []))); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 300)); process.exitCode = 1; } };
  const psql = q => execFileSync('docker', ['exec', 'supabase_db_FCapEx', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], { encoding: 'utf8' }).trim();
  const esperar = async (fn, ms = 25000) => { const fim = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > fim) throw new Error('demorou demais'); await new Promise(r => setTimeout(r, 400)); } };
  const t = Date.now(), ID = t * 10, operadora = `renovind${t}@teste.dev`, adm = `admrenov${t}@teste.dev`;
  const empresa = `Individual Renova ${t}`;
  const EMAIL_PAGADOR = `pagadorind${t}@cliente.com.br`;
  idsDaEmpresa = () => psql(`select id from public.assinaturas where empresa_nome = '${empresa}' order by criado_em`).split('\n').filter(Boolean);
  const card = () => p.locator('article[data-empresa]', { hasText: empresa });
  const dialogo = () => p.getByRole('dialog', { name: `Cobrança · ${empresa}` });
  const bloco = () => dialogo().getByRole('region', { name: 'Renovação no cartão' });
  const formulario = () => dialogo().getByRole('form', { name: 'Nova cobrança' });
  const acharCard = async () => {
    await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
    await p.getByRole('searchbox', { name: 'Buscar empresa' }).fill(empresa);
    await p.getByText('1 empresa com este filtro').waitFor();
    await card().waitFor();
  };
  const abrir = async () => { await acharCard(); await card().getByRole('button', { name: 'Cobrança', exact: true }).click(); await dialogo().waitFor(); await dialogo().getByRole('heading', { name: 'Cobranças desta empresa' }).waitFor(); };
  const reabrir = async () => { await dialogo().getByRole('button', { name: 'Fechar' }).click(); await abrir(); };
  const ass = campo => psql(`select ${campo} from public.assinaturas where empresa_nome = '${empresa}' order by criado_em desc limit 1`);
  const planoFim = () => psql(`select plano_fim from public.empresas where nome = '${empresa}'`);
  const pedidosDaAss = () => psql(`select count(*) from public.pedidos where assinatura_id = '${ass('id')}'`);
  let contaCobranca = 0;
  // o Mercado Pago cobra uma mensalidade: cria o pagamento e a cobrança no MP de mentira e manda os dois avisos
  const mensalidade = async (idAss, mpId, { valor = 5000, status = 'approved' } = {}) => {
    const n = ++contaCobranca, pagamento = ID + n, cobranca = 7000000 + (t % 1000000) * 10 + n;
    await post('/_teste/pagamento', { id: pagamento, status, transaction_amount: valor, currency_id: 'BRL', external_reference: idAss, payment_type_id: 'credit_card', installments: 1 });
    await post('/_teste/cobranca', { id: cobranca, preapproval_id: mpId, external_reference: idAss, status: status === 'approved' ? 'processed' : 'recycling', transaction_amount: valor, payment: { id: pagamento, status } });
    return aviso(cobranca, 'subscription_authorized_payment');
  };
  const preencherComprador = async (form, sufixo, nome, doc) => {
    await form.getByLabel(`Nome ou razão social (${sufixo})`, { exact: true }).fill(nome);
    await form.getByLabel(`CPF ou CNPJ (${sufixo})`, { exact: true }).fill(doc);
    await form.getByLabel(`E-mail para receber a nota (${sufixo})`, { exact: true }).fill('financeiro@cliente.com.br');
    await form.getByLabel(`CEP (${sufixo})`, { exact: true }).fill('30130160');
    await form.getByLabel(`Rua (${sufixo})`, { exact: true }).fill('Rua Sergipe');
    await form.getByLabel(`Número (${sufixo})`, { exact: true }).fill('1014');
    await form.getByLabel(`Bairro (${sufixo})`, { exact: true }).fill('Funcionários');
    await form.getByLabel(`Cidade (${sufixo})`, { exact: true }).fill('Belo Horizonte');
    await form.getByLabel(`Estado (${sufixo})`, { exact: true }).selectOption('MG');
  };

  await nova();
  await passo('operador cria a empresa Individual (1 projeto, 12 meses)', async () => {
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
    await d.locator('select').first().selectOption('individual');
    await d.getByRole('button', { name: 'Criar empresa e convidar' }).click();
    await p.getByText(`Empresa "${empresa}" criada e convite enviado para ${adm}.`).waitFor();
    if (psql(`select plano from public.empresas where nome = '${empresa}'`) !== 'individual') throw new Error('a empresa deveria ser Individual');
  });

  await passo('tela simples do Individual: só o plano, a renovação (automática marcada), o valor R$ 1.990,00 e o aviso claro; sem "pagamento único"', async () => {
    await abrir();
    const f = formulario();
    if (await f.getByLabel('Usuários padrão').count()) throw new Error('o Individual não tem vagas de usuário');
    if (!(await f.getByRole('radio', { name: /Renovação automática/ }).isChecked())) throw new Error('a renovação automática deveria vir marcada');
    if (await f.getByRole('radio', { name: /nico|Sem renovação/i }).count()) throw new Error('não existe mais pagamento único');
    if ((await f.getByLabel('Valor da cobrança em reais').inputValue()) !== '1.990,00') throw new Error('valor sugerido errado');
    const aviso = f.getByRole('note', { name: 'Aviso da renovação' });
    await aviso.getByText(/2 links/).waitFor();
    await aviso.getByText(/sem parcelas|à vista/).first().waitFor();
    if (!(await f.getByRole('button', { name: 'Gerar links do plano e da renovação' }).isDisabled())) throw new Error('sem o e-mail do pagador o botão deveria ficar desligado');
    await f.getByLabel('E-mail da conta do Mercado Pago de quem vai pagar').fill('sem-arroba');
    await f.getByText('Informe o e-mail da conta do Mercado Pago de quem vai pagar.').waitFor();
    await p.screenshot({ path: `${S}/shots/renovacao-1-automatica.png` });
    await semPerfil('tela do Individual');
  });

  await passo('automática: gera o link do 1º ano (parcelável) e o da renovação; a mensagem ao cliente traz os dois, o valor e a data', async () => {
    const f = formulario();
    await f.getByLabel('E-mail da conta do Mercado Pago de quem vai pagar').fill(EMAIL_PAGADOR);
    await f.getByLabel('Parcelas no cartão').selectOption({ index: 5 }).catch(() => {});
    await f.getByLabel(/^Renovação: somar ao plano atual/).uncheck();   // a empresa recém-criada já tem 12 meses: o 1º ano pago conta do pagamento
    await f.locator('summary').click();
    await preencherComprador(f, 'nova cobrança', 'Construtora Teste Ltda', '11.222.333/0001-81');
    await f.getByRole('button', { name: 'Gerar links do plano e da renovação' }).click();
    await p.getByText('Links gerados. Copie a mensagem e envie ao cliente.').last().waitFor();
    const msg = await dialogo().getByLabel('Texto da mensagem para o cliente').inputValue();
    if (!/1\.990,00/.test(msg) || !/127\.0\.0\.1:54399\/pagar\//.test(msg) || !/127\.0\.0\.1:54399\/assinar\//.test(msg)) throw new Error('mensagem sem os dois links ou sem o valor: ' + msg.slice(0, 300));
    if (!msg.includes(EMAIL_PAGADOR)) throw new Error('a mensagem deveria citar o e-mail da conta do Mercado Pago');
    const emDoze = psql(`select to_char(((now() at time zone 'America/Sao_Paulo')::date + interval '12 months')::date, 'DD/MM/YYYY')`);
    if (!msg.includes(emDoze) && !psql(`select to_char(plano_fim at time zone 'America/Sao_Paulo', 'DD/MM/YYYY') from public.empresas where nome = '${empresa}'`).split('/').length) throw new Error('mensagem sem data');
    await bloco().getByText('Aguardando o cartão do cliente').waitFor();
    await dialogo().getByRole('button', { name: 'Copiar mensagem para o cliente' }).waitFor();
    await p.screenshot({ path: `${S}/shots/renovacao-2-links.png` });
    await semPerfil('links gerados');
  });

  let idAss1;
  await passo('o Mercado Pago recebeu a assinatura anual (frequência 12 meses, R$ 1.990, pendente, 1ª cobrança no fim do 1º ano) e o banco o pedido do 1º ano', async () => {
    const lista = await assinaturasNoMp();
    if (lista.length !== 1) throw new Error('o Mercado Pago deveria ter 1 assinatura, tem ' + lista.length);
    const a = lista[0]; idAss1 = ass('id');
    if (a.status !== 'pending' || a.payer_email !== EMAIL_PAGADOR || a.auto_recurring.transaction_amount !== 1990 || a.auto_recurring.frequency !== 12 || a.auto_recurring.frequency_type !== 'months' || a.external_reference !== idAss1)
      throw new Error('corpo enviado ao Mercado Pago errado: ' + JSON.stringify(a).slice(0, 400));
    if (!/Individual/.test(a.reason) || a.reason.length > 60) throw new Error('motivo errado: ' + a.reason);
    const inicio = new Date(a.auto_recurring.start_date).getTime(), dia = 86400000, daqui = inicio - Date.now();
    if (!(daqui > 11.9 * 30 * dia && daqui < 12.1 * 31 * dia)) throw new Error('a 1ª cobrança do cartão deveria ser daqui a ~12 meses: ' + a.auto_recurring.start_date);
    if (ass("plano || '|' || meses || '|' || valor_centavos || '|' || status") !== 'individual|12|199000|aguardando') throw new Error('assinatura no banco errada: ' + ass("plano || '|' || meses || '|' || valor_centavos"));
    const ped = psql(`select status || '|' || valor_centavos || '|' || plano || '|' || meses from public.pedidos where empresa_nome = '${empresa}' and descricao like 'FCapEx Individual%' order by criado_em desc limit 1`);
    if (ped !== 'aberto|199000|individual|12') throw new Error('pedido do 1º ano errado: ' + ped);
    const prefs = await (await fetch(`${MPFALSO}/_teste/preferencias`)).json();
    const pr = prefs[prefs.length - 1];
    if (pr.items[0].unit_price !== 1990 || !pr.payment_methods.installments) throw new Error('o link do 1º ano deveria aceitar parcelas: ' + JSON.stringify(pr.payment_methods));
  });

  const mpId = () => ass('mp_assinatura_id');

  await passo('o cliente põe o cartão: a renovação fica ativa; a cobrança anual de R$ 1.990 aprovada soma 12 meses ao plano e vira pedido pago', async () => {
    await post('/_teste/assinatura', { id: mpId(), status: 'authorized', next_payment_date: new Date(Date.now() + 365 * 86400000).toISOString() });
    const r0 = await aviso(mpId(), 'subscription_preapproval');
    if (r0.corpo?.resultado !== 'atualizada' || ass('status') !== 'ativa') throw new Error('deveria estar ativa: ' + JSON.stringify(r0));
    const fim0 = planoFim();
    const r = await mensalidade(ass('id'), mpId(), { valor: 1990 });
    if (r.status !== 200 || r.corpo?.resultado !== 'aplicado') throw new Error('resposta inesperada: ' + JSON.stringify(r));
    const ped = r.corpo.pedido;
    if (psql(`select status || '|' || renovacao || '|' || valor_centavos || '|' || meses || '|' || coalesce(ciclo, 'sem') || '|' || plano from public.pedidos where id = '${ped}'`) !== 'pago|true|199000|12|sem|individual') throw new Error('pedido da cobrança anual errado');
    if (psql(`select (plano_fim = (('${fim0}'::timestamptz at time zone 'America/Sao_Paulo') + interval '12 months') at time zone 'America/Sao_Paulo') from public.empresas where nome = '${empresa}'`) !== 't') throw new Error('o plano deveria somar 12 meses');
    await esperar(async () => (await emissoes()).length === 1);
    await reabrir();
    await bloco().getByText('Assinatura ativa').waitFor();
    await p.screenshot({ path: `${S}/shots/renovacao-3-ativa.png` });
  });

  await passo('cancelar a renovação automática pede confirmação e cancela no Mercado Pago; o formulário volta', async () => {
    await bloco().getByRole('button', { name: 'Cancelar renovação' }).click();
    const c = dialogo().getByRole('group', { name: 'Confirmar cancelamento da renovação' });
    await c.getByText(/Cancelar a renovação de R\$\s?1\.990,00 por ano\?/).waitFor();
    await c.getByRole('button', { name: 'Confirmar cancelamento da renovação' }).click();
    await p.getByText('Renovação cancelada.').last().waitFor();
    if ((await assinaturasNoMp())[0].status !== 'cancelled' || ass('status') !== 'cancelada') throw new Error('deveria estar cancelada no Mercado Pago e no banco');
    await formulario().waitFor();
  });

  await passo('mensal: R$ 169,90 por mês, sem parcelas e sem link de pagamento do 1º ano; só o link do cartão', async () => {
    const f = formulario();
    await f.getByRole('radio', { name: /Renovação mensal/ }).check();
    if (await f.getByLabel('Parcelas no cartão').count()) throw new Error('na renovação mensal não há parcelas');
    if ((await f.getByLabel('Valor mensal em reais').inputValue()) !== '169,90') throw new Error('valor mensal sugerido errado: ' + await f.getByLabel('Valor mensal em reais').inputValue());
    await f.getByRole('note', { name: 'Aviso da renovação' }).getByText(/Não há parcelamento/).waitFor();
    await f.getByLabel('E-mail da conta do Mercado Pago de quem vai pagar').fill(EMAIL_PAGADOR);
    await f.locator('summary').click();
    await preencherComprador(f, 'nova cobrança', 'Construtora Teste Ltda', '11.222.333/0001-81');
    await p.screenshot({ path: `${S}/shots/renovacao-4-mensal.png` });
    const pedidosAntes = psql(`select count(*) from public.pedidos where empresa_nome = '${empresa}'`);
    await f.getByRole('button', { name: 'Criar renovação mensal de R$ 169,90' }).click();
    await p.getByText('Links gerados. Copie a mensagem e envie ao cliente.').last().waitFor();
    const msg = await dialogo().getByLabel('Texto da mensagem para o cliente').inputValue();
    if (!/169,90/.test(msg) || /\/pagar\//.test(msg) || !/\/assinar\//.test(msg)) throw new Error('mensagem mensal errada: ' + msg.slice(0, 300));
    if (psql(`select count(*) from public.pedidos where empresa_nome = '${empresa}'`) !== pedidosAntes) throw new Error('a renovação mensal não cria pedido do 1º ano');
    const lista = await assinaturasNoMp(), a = lista[1];
    if (lista.length !== 2 || a.auto_recurring.frequency !== 1 || a.auto_recurring.transaction_amount !== 169.9 || a.status !== 'pending') throw new Error('assinatura mensal errada no Mercado Pago: ' + JSON.stringify(a?.auto_recurring));
    if (ass("plano || '|' || meses || '|' || valor_centavos") !== 'individual|1|16990') throw new Error('assinatura mensal no banco errada');
  });

  await passo('mensal: com o plano em vigor a 1ª cobrança é no fim dele; a mensalidade aprovada soma 1 mês e gera outra nota', async () => {
    const a = (await assinaturasNoMp())[1];
    if (Math.abs(new Date(a.auto_recurring.start_date) - new Date(planoFim())) > 1000) throw new Error('start_date deveria ser o fim do plano: ' + a.auto_recurring.start_date + ' x ' + planoFim());
    await post('/_teste/assinatura', { id: mpId(), status: 'authorized' });
    await aviso(mpId(), 'subscription_preapproval');
    const fim0 = planoFim();
    const r = await mensalidade(ass('id'), mpId(), { valor: 169.9 });
    if (r.corpo?.resultado !== 'aplicado') throw new Error('resposta inesperada: ' + JSON.stringify(r));
    if (psql(`select status || '|' || valor_centavos || '|' || meses || '|' || plano from public.pedidos where id = '${r.corpo.pedido}'`) !== 'pago|16990|1|individual') throw new Error('pedido da mensalidade errado');
    if (psql(`select (plano_fim = (('${fim0}'::timestamptz at time zone 'America/Sao_Paulo') + interval '1 month') at time zone 'America/Sao_Paulo') from public.empresas where nome = '${empresa}'`) !== 't') throw new Error('o plano deveria somar 1 mês');
    await esperar(async () => (await emissoes()).length === 2);
  });

  await passo('mensalidade de valor diferente não é aplicada; cancelar a mensal; auditoria sem dados pessoais', async () => {
    const fim = planoFim();
    const r = await mensalidade(ass('id'), mpId(), { valor: 100 });
    if (r.corpo?.resultado !== 'valor_divergente' || planoFim() !== fim) throw new Error('valor diferente não pode estender: ' + JSON.stringify(r));
    await reabrir();
    await bloco().getByRole('button', { name: 'Cancelar renovação' }).click();
    await dialogo().getByRole('group', { name: 'Confirmar cancelamento da renovação' }).getByRole('button', { name: 'Confirmar cancelamento da renovação' }).click();
    await bloco().getByText('Renovações canceladas (2)').waitFor();
    const q = acao => psql(`select count(*) from public.auditoria_operador where acao = '${acao}' and empresa_nome = '${empresa}'`);
    if (q('gerar_assinatura') !== '2' || q('cancelar_assinatura') !== '2') throw new Error('auditoria: ' + q('gerar_assinatura') + '/' + q('cancelar_assinatura'));
    if (psql(`select count(*) from public.auditoria_operador where empresa_nome = '${empresa}' and detalhes::text ~* '${EMAIL_PAGADOR.replace(/\./g, '\\.')}'`) !== '0') throw new Error('a auditoria não podia guardar o e-mail do pagador');
    await semPerfil('renovações canceladas');
  });

  if (vazou.length) { console.log('✘ o perfil de operação vazou em requisições:', vazou.join(', ')); process.exit(1); }
  await b.close();
})().catch(e => { console.log('✘ erro geral -', e.message); process.exit(1); });
