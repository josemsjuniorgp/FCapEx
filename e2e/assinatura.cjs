// Renovação mensal no cartão do plano Empresa (fase D3, agora na tela única de Cobrança): o operador cria a renovação, o Mercado Pago de mentira (porta 54399) guarda o cartão e cobra todo mês;
// cada mensalidade aprovada vira um pedido pago (+1 mês no plano, nota fiscal pelo eNotas de mentira); recusada não estende; cancelar vale no Mercado Pago.
// Cobre: conferências do formulário, corpo enviado ao Mercado Pago, avisos assinados (e recusa de assinatura errada), situação ativa/pausada/cancelada,
// mensalidades repetidas, dados da nota trocados para os próximos meses, cobrança recusada e de valor diferente, cancelamento (confirmação, auditoria),
// assinatura nova depois de cancelar, falha ao criar o link e nova tentativa, barreiras de acesso.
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
  const t = Date.now(), ID = t * 10, operadora = `assinatura${t}@teste.dev`, adm = `admassin${t}@teste.dev`, comum = `comumassin${t}@teste.dev`;
  const empresa = `Com Assinatura ${t}`;
  const EMAIL_PAGADOR = `pagador${t}@cliente.com.br`;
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
  const planoFimDaEmpresa = () => psql(`select plano_fim from public.empresas where nome = '${empresa}'`);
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

  await passo('formulário: menos de 10 usuários ou e-mail ruim trava o botão e mostra o motivo; o valor sugerido é R$ 5.000,00', async () => {
    await abrir();
    const f = formulario();
    await f.getByRole('radio', { name: /Renovação mensal/ }).check();
    const botao = f.getByRole('button', { name: /^Criar renovação mensal de/ });
    await botao.waitFor();
    if (!(await botao.isDisabled())) throw new Error('sem e-mail do pagador o botão deveria ficar desligado');
    await f.getByLabel('E-mail da conta do Mercado Pago de quem vai pagar').fill('sem-arroba');
    await f.getByText('Informe o e-mail da conta do Mercado Pago de quem vai pagar.').waitFor();
    await f.getByLabel('E-mail da conta do Mercado Pago de quem vai pagar').fill(EMAIL_PAGADOR);
    if (await botao.isDisabled()) throw new Error('com e-mail certo e 5+5 usuários o botão deveria liberar');
    if (!/R\$\s?5\.000,00/.test(await botao.innerText())) throw new Error('valor sugerido errado: ' + await botao.innerText());
    await f.getByLabel('Usuários padrão', { exact: true }).fill('3');
    await f.getByLabel('Usuários premium', { exact: true }).fill('3');
    await f.getByText(/no mínimo 10 usuários/).waitFor();
    if (!(await botao.isDisabled())) throw new Error('com 6 usuários o botão deveria ficar desligado');
    await p.screenshot({ path: `${S}/shots/assinatura-1-formulario.png` });
    await f.getByLabel('Usuários padrão', { exact: true }).fill('5');
    await f.getByLabel('Usuários premium', { exact: true }).fill('5');
  });

  await passo('cria a assinatura com os dados da nota: o link sai, o Mercado Pago recebe o corpo certo (pendente, mensal, e-mail do pagador)', async () => {
    const f = formulario();
    await f.locator('summary').click();
    await preencherComprador(f, 'nova cobrança', 'Construtora Teste Ltda', '11.222.333/0001-81');
    await f.getByRole('button', { name: /^Criar renovação mensal de/ }).click();
    await p.getByText('Links gerados. Copie a mensagem e envie ao cliente.').last().waitFor();
    await dialogo().getByRole('group', { name: 'Mensagem para o cliente' }).waitFor();
    await bloco().getByText('Aguardando o cartão do cliente').waitFor();
    const link = await bloco().getByLabel('Link da renovação').inputValue();
    if (!/^http:\/\/127\.0\.0\.1:54399\/assinar\/assfalsa[0-9a-z]+$/.test(link)) throw new Error('link inesperado: ' + link);
    if (await formulario().count()) throw new Error('com uma renovação em andamento não pode haver outra');
    const lista = await assinaturasNoMp();
    if (lista.length !== 1) throw new Error('o Mercado Pago deveria ter 1 assinatura, tem ' + lista.length);
    const a = lista[0], id = ass('id');
    if (a.status !== 'pending' || a.external_reference !== id || a.payer_email !== EMAIL_PAGADOR || a.auto_recurring.transaction_amount !== 5000
      || a.auto_recurring.frequency !== 1 || a.auto_recurring.frequency_type !== 'months' || a.auto_recurring.currency_id !== 'BRL' || !/\/plano$/.test(a.back_url) || a.chave !== id)
      throw new Error('corpo enviado ao Mercado Pago errado: ' + JSON.stringify(a).slice(0, 400));
    if (a.reason.length > 60 || a.card_token_id) throw new Error('motivo longo demais ou cartão enviado');
    if (!a.auto_recurring.start_date) throw new Error('a empresa já tem plano em vigor: a primeira cobrança deveria ser no fim dele (start_date)');
    if (Math.abs(new Date(a.auto_recurring.start_date) - new Date(planoFim())) > 1000) throw new Error('start_date deveria ser o fim do plano: ' + a.auto_recurring.start_date + ' x ' + planoFim());
    if (ass("status || '|' || valor_centavos || '|' || mp_assinatura_id") !== `aguardando|500000|${a.id}`) throw new Error('assinatura no banco errada');
    if (ass("comprador ->> 'documento'") !== '11222333000181') throw new Error('dados da nota não ficaram na assinatura');
    await p.screenshot({ path: `${S}/shots/assinatura-2-link.png` });
    await semPerfil('assinatura criada');
  });

  const idAss = () => ass('id'), mpId = () => ass('mp_assinatura_id');

  await passo('aviso com assinatura errada é recusado (401) e não muda nada', async () => {
    const r = await aviso(mpId(), 'subscription_preapproval', 'segredo-errado');
    if (r.status !== 401) throw new Error('deveria dar 401: ' + r.status);
    if (ass('status') !== 'aguardando') throw new Error('a assinatura não podia mudar');
  });

  await passo('o cliente põe o cartão no Mercado Pago: o aviso ativa a assinatura e o painel mostra a próxima cobrança', async () => {
    const proxima = new Date(Date.now() + 40 * 86400000).toISOString();
    await post('/_teste/assinatura', { id: mpId(), status: 'authorized', next_payment_date: proxima });
    const r = await aviso(mpId(), 'subscription_preapproval');
    if (r.status !== 200 || r.corpo?.resultado !== 'atualizada') throw new Error('resposta inesperada: ' + JSON.stringify(r));
    if (ass('status') !== 'ativa') throw new Error('deveria estar ativa: ' + ass('status'));
    const rep = await aviso(mpId(), 'subscription_preapproval');
    if (rep.status !== 200) throw new Error('aviso repetido deveria dar 200');
    await reabrir();
    await bloco().getByText('Assinatura ativa').waitFor();
    await bloco().getByText(/Próxima cobrança em/).waitFor();
    if (await bloco().getByLabel('Link da renovação').count()) throw new Error('renovação ativa não mostra mais o link');
    await p.screenshot({ path: `${S}/shots/assinatura-3-ativa.png` });
  });

  let fim0, ped1;
  await passo('1ª mensalidade aprovada: vira pedido pago, o plano soma 1 mês e a nota fiscal sai sozinha; aviso repetido não duplica', async () => {
    fim0 = planoFim();
    const r = await mensalidade(idAss(), mpId());
    if (r.status !== 200 || r.corpo?.resultado !== 'aplicado') throw new Error('resposta inesperada: ' + JSON.stringify(r));
    ped1 = r.corpo.pedido;
    if (psql(`select status || '|' || renovacao || '|' || valor_centavos || '|' || meses || '|' || ciclo from public.pedidos where id = '${ped1}'`) !== 'pago|true|500000|1|mensal') throw new Error('pedido da mensalidade errado');
    if (psql(`select (plano_fim = (('${fim0}'::timestamptz at time zone 'America/Sao_Paulo') + interval '1 month') at time zone 'America/Sao_Paulo') from public.empresas where nome = '${empresa}'`) !== 't') throw new Error('o plano deveria somar 1 mês: ' + fim0 + ' -> ' + planoFim());
    await esperar(async () => (await emissoes()).length === 1);
    const e = (await emissoes())[0].corpo;
    if (e.idExterno !== `fcapex-${ped1}` || e.valorTotal !== 5000 || e.cliente.cpfCnpj !== '11222333000181') throw new Error('nota errada: ' + JSON.stringify(e).slice(0, 300));
    const rep = await aviso(7000000 + (t % 1000000) * 10 + 1, 'subscription_authorized_payment');
    if (rep.corpo?.resultado !== 'ja_aplicado') throw new Error('repetido deveria ser ja_aplicado: ' + JSON.stringify(rep));
    await new Promise(r => setTimeout(r, 2000));
    if (pedidosDaAss() !== '1' || (await emissoes()).length !== 1) throw new Error('repetido não podia criar outro pedido nem outra nota');
    await reabrir();
    await bloco().getByText(/1 cobrança paga/).waitFor();
    await p.screenshot({ path: `${S}/shots/assinatura-4-mensalidade.png` });
  });

  await passo('2ª mensalidade: o plano soma mais 1 mês e sai a 2ª nota', async () => {
    const antes = planoFim();
    const r = await mensalidade(idAss(), mpId());
    if (r.corpo?.resultado !== 'aplicado') throw new Error('resposta inesperada: ' + JSON.stringify(r));
    if (psql(`select (plano_fim = (('${antes}'::timestamptz at time zone 'America/Sao_Paulo') + interval '1 month') at time zone 'America/Sao_Paulo') from public.empresas where nome = '${empresa}'`) !== 't') throw new Error('o plano deveria somar mais 1 mês');
    await esperar(async () => (await emissoes()).length === 2);
    if (pedidosDaAss() !== '2') throw new Error('deveria haver 2 pedidos da assinatura');
  });

  await passo('dados da nota trocados para os próximos meses: a 3ª nota sai para o novo comprador (CPF); as anteriores não mudam', async () => {
    await reabrir();
    await bloco().getByRole('button', { name: 'Dados para a nota (renovação)' }).click();
    const f = bloco().getByRole('form', { name: 'Dados para a nota da renovação' });
    await preencherComprador(f, 'renovação', 'Maria da Silva', '529.982.247-25');
    await f.getByRole('button', { name: 'Salvar dados' }).click();
    await p.getByText('Dados da nota salvos para as próximas cobranças.').waitFor();
    if (ass("comprador ->> 'documento'") !== '52998224725') throw new Error('dados novos não gravados');
    const r = await mensalidade(idAss(), mpId());
    if (r.corpo?.resultado !== 'aplicado') throw new Error('resposta inesperada: ' + JSON.stringify(r));
    await esperar(async () => (await emissoes()).length === 3);
    const e = await emissoes();
    if (e[2].corpo.cliente.cpfCnpj !== '52998224725') throw new Error('3ª nota deveria sair para o CPF');
    if (e[0].corpo.cliente.cpfCnpj !== '11222333000181') throw new Error('a 1ª nota não podia mudar');
    if (psql(`select count(*) from public.pedidos where assinatura_id = '${idAss()}' and comprador ->> 'documento' = '11222333000181'`) !== '2') throw new Error('os pedidos antigos guardam o comprador antigo');
  });

  await passo('mensalidade recusada não cria pedido nem estende o plano; o painel avisa da falha', async () => {
    const fim = planoFim(), emis = (await emissoes()).length;
    const r = await mensalidade(idAss(), mpId(), { status: 'rejected' });
    if (r.status !== 200 || r.corpo?.resultado !== 'tentativa_registrada') throw new Error('resposta inesperada: ' + JSON.stringify(r));
    if (pedidosDaAss() !== '3' || planoFim() !== fim) throw new Error('recusada não pode criar pedido nem estender');
    await new Promise(r => setTimeout(r, 1500));
    if ((await emissoes()).length !== emis) throw new Error('recusada não pode emitir nota');
    await reabrir();
    await bloco().getByText(/Atenção: Cobrança rejected/).waitFor();
    await p.screenshot({ path: `${S}/shots/assinatura-5-falha.png` });
  });

  await passo('mensalidade de valor diferente do combinado não é aplicada (fica a pendência no pedido)', async () => {
    const fim = planoFim();
    const r = await mensalidade(idAss(), mpId(), { valor: 4000 });
    if (r.status !== 200 || r.corpo?.resultado !== 'valor_divergente') throw new Error('resposta inesperada: ' + JSON.stringify(r));
    if (planoFim() !== fim) throw new Error('valor diferente não pode estender o plano');
  });

  await passo('o Mercado Pago pausa a assinatura e depois a reativa: o painel acompanha', async () => {
    await post('/_teste/assinatura', { id: mpId(), status: 'paused' });
    await aviso(mpId(), 'subscription_preapproval');
    await reabrir();
    await bloco().getByText('Assinatura pausada').waitFor();
    await p.screenshot({ path: `${S}/shots/assinatura-6-pausada.png` });
    await post('/_teste/assinatura', { id: mpId(), status: 'authorized' });
    await aviso(mpId(), 'subscription_preapproval');
    await reabrir();
    await bloco().getByText('Assinatura ativa').waitFor();
  });

  await passo('"Atualizar situação": o painel pergunta ao Mercado Pago na hora, sem depender do aviso automático', async () => {
    const antesPedidos = pedidosDaAss(), antesPlanoFim = planoFimDaEmpresa();
    // o aviso nunca chega: só o Mercado Pago de mentira muda
    await post('/_teste/assinatura', { id: mpId(), status: 'paused' });
    await reabrir();
    await bloco().getByText('Assinatura ativa').waitFor();   // o painel ainda não sabe
    await bloco().getByRole('button', { name: 'Atualizar situação' }).click();
    await p.getByText('Situação atualizada: assinatura pausada.').waitFor();
    await bloco().getByText('Assinatura pausada').waitFor();
    if (ass('status') !== 'pausada') throw new Error('deveria estar pausada: ' + ass('status'));
    await post('/_teste/assinatura', { id: mpId(), status: 'authorized' });
    await bloco().getByRole('button', { name: 'Atualizar situação' }).click();
    await p.getByText('Situação atualizada: assinatura ativa.').waitFor();
    await bloco().getByText('Assinatura ativa').waitFor();
    if (ass('status') !== 'ativa') throw new Error('deveria estar ativa: ' + ass('status'));
    // o Mercado Pago ainda mostra "pendente" (resposta atrasada): aqui já passou dessa etapa, nada muda
    await post('/_teste/assinatura', { id: mpId(), status: 'pending' });
    await bloco().getByRole('button', { name: 'Atualizar situação' }).click();
    await p.getByText(/Nada foi alterado/).waitFor();
    if (ass('status') !== 'ativa') throw new Error('pendente atrasado não pode desativar: ' + ass('status'));
    await post('/_teste/assinatura', { id: mpId(), status: 'authorized' });
    await p.screenshot({ path: `${S}/shots/assinatura-6b-atualizar-situacao.png` });
    // não renovou plano nem pediu nota por este caminho: a quantidade de pedidos e o fim do plano não mudaram
    if (pedidosDaAss() !== antesPedidos) throw new Error('atualizar a situação não pode criar nem mudar pedidos');
    if (planoFimDaEmpresa() !== antesPlanoFim) throw new Error('atualizar a situação não pode mexer no plano');
  });
  await passo('cancelar: "Voltar" não cancela; "Confirmar" cancela no Mercado Pago, registra a auditoria e libera criar outra', async () => {
    await bloco().getByRole('button', { name: 'Cancelar renovação' }).click();
    const c = dialogo().getByRole('group', { name: 'Confirmar cancelamento da renovação' });
    await c.getByText(/Cancelar a renovação de R\$\s?5\.000,00 por mês\?/).waitFor();
    await p.screenshot({ path: `${S}/shots/assinatura-7-confirmar.png` });
    await c.getByRole('button', { name: 'Voltar' }).click();
    if ((await assinaturasNoMp())[0].status !== 'authorized') throw new Error('Voltar não podia cancelar');
    await bloco().getByRole('button', { name: 'Cancelar renovação' }).click();
    await dialogo().getByRole('group', { name: 'Confirmar cancelamento da renovação' }).getByRole('button', { name: 'Confirmar cancelamento da renovação' }).click();
    await p.getByText('Renovação cancelada.').last().waitFor();
    if ((await assinaturasNoMp())[0].status !== 'cancelled') throw new Error('o Mercado Pago deveria estar com a assinatura cancelada');
    if (ass('status') !== 'cancelada') throw new Error('deveria estar cancelada no banco');
    await formulario().waitFor();
    await bloco().getByText('Renovações canceladas (1)').waitFor();
  });

  await passo('aviso atrasado de "autorizada" não reabre uma assinatura cancelada (cancelada é definitivo)', async () => {
    const velho = await assinaturasNoMp();
    await post('/_teste/assinatura', { id: velho[0].id, status: 'authorized' });
    await aviso(velho[0].id, 'subscription_preapproval');
    if (ass('status') !== 'cancelada') throw new Error('cancelada não pode voltar');
    await post('/_teste/assinatura', { id: velho[0].id, status: 'cancelled' });
  });

  await passo('assinatura nova depois de cancelar: o Mercado Pago recusa criar o link; a assinatura fica e "Gerar link" funciona depois', async () => {
    await post('/_teste/falha-assinatura', { codigo: 400 });
    const f = formulario();
    await f.getByRole('radio', { name: /Renovação mensal/ }).check();
    await f.getByLabel('E-mail da conta do Mercado Pago de quem vai pagar').fill(EMAIL_PAGADOR);
    await f.getByLabel('Valor mensal em reais').fill('4.500,00');
    await f.getByRole('button', { name: /^Criar renovação mensal de R\$\s?4\.500,00/ }).click();
    await dialogo().getByText(/Renovação criada, mas o link do cartão não saiu/).waitFor();
    await bloco().getByText('Falta gerar o link').waitFor();
    if (ass("status || '|' || valor_centavos || '|' || coalesce(link_assinatura, 'sem')") !== 'aguardando|450000|sem') throw new Error('assinatura nova errada: ' + ass("status || '|' || valor_centavos"));
    await bloco().getByRole('button', { name: 'Gerar link da renovação' }).click();
    await p.getByText('Link gerado.').last().waitFor();
    await bloco().getByLabel('Link da renovação').waitFor();
    const lista = await assinaturasNoMp();
    if (lista.length !== 2 || lista[1].auto_recurring.transaction_amount !== 4500) throw new Error('o Mercado Pago deveria ter a 2ª assinatura de R$ 4.500: ' + JSON.stringify(lista[1]?.auto_recurring));
  });

  await passo('cancelar uma assinatura que ainda aguarda o cartão: cancela no Mercado Pago também', async () => {
    await bloco().getByRole('button', { name: 'Cancelar renovação' }).click();
    await dialogo().getByRole('group', { name: 'Confirmar cancelamento da renovação' }).getByRole('button', { name: 'Confirmar cancelamento da renovação' }).click();
    await bloco().getByText('Renovações canceladas (2)').waitFor();
    const lista = await assinaturasNoMp();
    if (lista[1].status !== 'cancelled') throw new Error('a 2ª assinatura deveria estar cancelada no Mercado Pago');
    await semPerfil('assinaturas canceladas');
  });

  await passo('sem login ou com conta de cliente, a função e as chamadas de assinatura são barradas; nada muda', async () => {
    const chama = (tok, corpo) => fetch(`${API}/functions/v1/assinatura`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: `Bearer ${tok}` }, body: JSON.stringify(corpo) });
    const id = idAss();
    if ((await chama(ANON, { assinatura_id: id, acao: 'link' })).status !== 401) throw new Error('sem login deveria dar 401');
    const cad = await (await fetch(`${API}/auth/v1/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON }, body: JSON.stringify({ email: comum, password: SENHA }) })).json();
    const tok = cad.access_token;
    if (!tok) throw new Error('não consegui criar a conta de cliente do teste');
    if ((await chama(tok, { assinatura_id: id, acao: 'cancelar' })).status !== 403) throw new Error('cliente deveria levar 403 ao cancelar');
    if ((await chama(tok, { assinatura_id: id, acao: 'link' })).status !== 403) throw new Error('cliente deveria levar 403 ao pedir link');
    if ((await chama(tok, { assinatura_id: id, acao: 'atualizar' })).status !== 403) throw new Error('cliente deveria levar 403 ao atualizar a situação');
    if ((await chama(ANON, { assinatura_id: id, acao: 'atualizar' })).status !== 401) throw new Error('sem login deveria dar 401 ao atualizar a situação');
    const rpc = (nome, corpo) => fetch(`${API}/rest/v1/rpc/${nome}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: `Bearer ${tok}` }, body: JSON.stringify(corpo) });
    const emp = psql(`select id from public.empresas where nome = '${empresa}'`);
    if ((await rpc('criar_renovacao', { emp, p_plano: 'empresa', p_meses: 1, p_padrao: 5, p_premium: 5, p_valor_centavos: 100, p_pagador_email: 'x@y.com' })).ok) throw new Error('cliente não deveria criar assinatura');
    if ((await rpc('listar_renovacoes', { p_empresa: emp })).ok) throw new Error('cliente não deveria listar assinaturas');
    if ((await rpc('registrar_cobranca_assinatura', { p_assinatura: id, p_mp_assinatura_id: 'x', p_mp_pagamento_id: '1', p_status: 'approved', p_valor_centavos: 500000, p_metodo: null, p_parcelas: 1 })).ok) throw new Error('cliente não deveria registrar cobrança');
    if ((await rpc('registrar_assinatura_mp', { p_assinatura: id, p_mp_id: 'x', p_status: 'authorized' })).ok) throw new Error('cliente não deveria registrar situação');
    const lista = await fetch(`${API}/rest/v1/assinaturas?select=*`, { headers: { apikey: ANON, Authorization: `Bearer ${tok}` } });
    if (lista.ok && (await lista.json()).length) throw new Error('cliente não pode ler assinaturas');
  });

  await passo('auditoria: criações e cancelamentos registrados, sem e-mail do pagador nem dados do comprador', async () => {
    const q = acao => psql(`select count(*) from public.auditoria_operador where acao = '${acao}' and empresa_nome = '${empresa}'`);
    if (q('gerar_assinatura') !== '2') throw new Error('gerar_assinatura deveria ser 2: ' + q('gerar_assinatura'));
    if (q('cancelar_assinatura') !== '2') throw new Error('cancelar_assinatura deveria ser 2: ' + q('cancelar_assinatura'));
    const vazou2 = psql(`select count(*) from public.auditoria_operador where empresa_nome = '${empresa}' and detalhes::text ~* '${EMAIL_PAGADOR.replace(/\./g, '\\.')}|11222333000181|52998224725|Maria da Silva|Construtora Teste|financeiro@cliente'`);
    if (vazou2 !== '0') throw new Error('a auditoria não podia guardar dados pessoais');
    await p.goto(SITE + '/'); await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
  });

  await passo('o Mercado Pago já cancelou a assinatura por conta própria (ex.: cartão recusado): cancelar no painel não trava e deixa "cancelada" aqui também', async () => {
    await abrir();
    const f = formulario();
    await f.getByRole('radio', { name: /Renovação mensal/ }).check();
    await f.getByLabel('E-mail da conta do Mercado Pago de quem vai pagar').fill(EMAIL_PAGADOR);
    await f.getByRole('button', { name: /^Criar renovação mensal de/ }).click();
    await bloco().getByLabel('Link da renovação').waitFor();
    const mp = idsDaEmpresa().length, ultimo = (await assinaturasNoMp()).at(-1);
    await post('/_teste/assinatura', { id: ultimo.id, status: 'cancelled' });   // cancelada lá, sem aviso aqui
    if (ass('status') !== 'aguardando') throw new Error('o banco ainda não sabe do cancelamento');
    await bloco().getByRole('button', { name: 'Cancelar renovação' }).click();
    await dialogo().getByRole('group', { name: 'Confirmar cancelamento da renovação' }).getByRole('button', { name: 'Confirmar cancelamento da renovação' }).click();
    await p.getByText('Renovação cancelada.').last().waitFor();
    if (ass('status') !== 'cancelada' || idsDaEmpresa().length !== mp) throw new Error('deveria ficar cancelada no banco');
    await formulario().waitFor();
  });

  if (vazou.length) { console.log('✘ o perfil de operação vazou em requisições:', vazou.join(', ')); process.exit(1); }
  await b.close();
})().catch(e => { console.log('✘ erro geral -', e.message); process.exit(1); });
