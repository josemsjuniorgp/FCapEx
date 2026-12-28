// Nota fiscal (NFS-e) pelo eNotas (fase D5): depois de cada pagamento aprovado a nota é pedida sozinha; o aviso do eNotas (webhook) traz o resultado.
// Usa o Mercado Pago de mentira (porta 54399) e o eNotas de mentira (e2e/enotas-falso.cjs, porta 54398), ligados pelo rodar.sh.
// Cobre: dados do comprador (CPF/CNPJ conferido), emissão automática (uma vez só), aviso com e sem token, número e links da nota,
// aviso repetido/fora de ordem, cancelar nota, devolver junto, pedido sem dados, falha do eNotas e nova tentativa, barreiras de acesso e auditoria.
// REGRA DO PRODUTO: nada nas telas nem nas requisições pode revelar o perfil de operação.
const { chromium } = require('playwright');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173', API = 'http://127.0.0.1:54321', MPFALSO = 'http://127.0.0.1:54399', ENFALSO = 'http://127.0.0.1:54398', SENHA = 'senha-teste-123';
const SEGREDO = 'segredo-de-teste-do-webhook', TOKEN_NOTA = 'token-de-teste-do-webhook-de-notas';
const ANON = process.env.ANON_KEY || execFileSync('sh', ['-c', "grep VITE_SUPABASE_ANON_KEY .env | cut -d= -f2"], { encoding: 'utf8' }).trim();

async function aviso(dataId) {
  const ts = String(Date.now()), requestId = `req-${ts}-${Math.random().toString(36).slice(2)}`;
  const headers = { 'Content-Type': 'application/json', 'x-request-id': requestId, apikey: ANON,
    'x-signature': `ts=${ts},v1=${crypto.createHmac('sha256', SEGREDO).update(`id:${dataId};request-id:${requestId};ts:${ts};`).digest('hex')}` };
  const r = await fetch(`${API}/functions/v1/cobranca-webhook?data.id=${dataId}&type=payment`, { method: 'POST', headers, body: JSON.stringify({ type: 'payment', data: { id: dataId } }) });
  return { status: r.status, corpo: await r.json().catch(() => null) };
}
const pagamentoNoMp = p => fetch(`${MPFALSO}/_teste/pagamento`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currency_id: 'BRL', ...p }) });
// o que o eNotas faria: avisar o FCapEx de que a nota chegou a um estado final
async function avisoNota(corpo, token = TOKEN_NOTA) {
  const headers = { 'Content-Type': 'application/json', apikey: ANON }; if (token) headers['x-token'] = token;
  const r = await fetch(`${API}/functions/v1/nota-webhook`, { method: 'POST', headers, body: JSON.stringify(corpo) });
  return { status: r.status, corpo: await r.json().catch(() => null) };
}
const emissoes = async () => (await (await fetch(`${ENFALSO}/_teste/emissoes`)).json());
const cancelamentos = async () => (await (await fetch(`${ENFALSO}/_teste/cancelamentos`)).json());
const modoEnotas = m => fetch(`${ENFALSO}/_teste/modo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(m) });

(async () => {
  await fetch(`${ENFALSO}/_teste/zerar`, { method: 'POST' });
  const b = await chromium.launch();
  let p;
  const vazou = [];
  const semPerfil = async onde => { if (/mestre/i.test((await p.content()).replace(/Trimestres?/gi, ''))) throw new Error(`o perfil de operação apareceu na página (${onde})`); };
  const nova = async () => {
    p = await (await b.newContext({ viewport: { width: 1500, height: 1300 }, deviceScaleFactor: 1 })).newPage(); p.setDefaultTimeout(15000);
    p.on('pageerror', e => console.log('pageerror', e.message));
    p.on('request', r => { if (/mestre/i.test(r.url()) || /mestre/i.test(r.postData() || '')) vazou.push(r.url()); });
    return p;
  };
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 1500)); await p.screenshot({ path: `${S}/shots/notafiscal-falha.png` }).catch(() => {}); process.exit(1); } };
  const psql = q => execFileSync('docker', ['exec', 'supabase_db_FCapEx', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], { encoding: 'utf8' }).trim();
  const esperar = async (fn, ms = 25000) => { const fim = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > fim) throw new Error('demorou demais'); await new Promise(r => setTimeout(r, 400)); } };
  const t = Date.now(), ID = t * 10, operadora = `notafiscal${t}@teste.dev`, adm = `admnota${t}@teste.dev`, comum = `comumnota${t}@teste.dev`;
  const empresa = `Com Nota ${t}`;
  const card = () => p.locator('article[data-empresa]', { hasText: empresa });
  const dialogo = () => p.getByRole('dialog', { name: `Cobrança · ${empresa}` });
  const acharCard = async () => {
    await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
    await p.getByRole('searchbox', { name: 'Buscar empresa' }).fill(empresa);
    await p.getByText('1 empresa com este filtro').waitFor();
    await card().waitFor();
  };
  const abrir = async () => { await acharCard(); await card().getByRole('button', { name: 'Cobrança', exact: true }).click(); await dialogo().waitFor(); };
  const reabrir = async () => { await dialogo().getByRole('button', { name: 'Fechar' }).click(); await abrir(); };
  const EMAIL_PAGADOR = `pagador${t}@cliente.com.br`;
  // com uma renovação em andamento o formulário some: para a próxima cobrança do roteiro, a anterior é cancelada direto no banco e o diálogo reaberto
  const garantirForm = async () => {
    if (await dialogo().getByRole('form', { name: 'Nova cobrança' }).count()) return;
    psql(`update public.assinaturas set status = 'cancelada', cancelada_em = now() where empresa_nome = '${empresa}' and status <> 'cancelada'`);
    if (await dialogo().count()) await dialogo().getByRole('button', { name: 'Fechar' }).click();
    await abrir();
    await dialogo().getByRole('form', { name: 'Nova cobrança' }).waitFor();
  };
  const ultimoPedido = () => psql(`select id from public.pedidos where empresa_nome = '${empresa}' order by criado_em desc limit 1`);
  const nota = (campo, ped) => psql(`select ${campo} from public.notas_fiscais where pedido_id = '${ped}'`);
  const preencher = async (nome, doc) => {
    await garantirForm();
    const d = dialogo();
    await d.getByLabel('E-mail da conta do Mercado Pago de quem vai pagar').fill(EMAIL_PAGADOR);
    const f = d.getByRole('form', { name: 'Nova cobrança' });
    if (!(await f.locator('details').first().evaluate(e => e.open))) await f.locator('summary').first().click();
    await d.getByLabel('Nome ou razão social (nova cobrança)', { exact: true }).fill(nome);
    await d.getByLabel('CPF ou CNPJ (nova cobrança)', { exact: true }).fill(doc);
    await d.getByLabel('E-mail para receber a nota (nova cobrança)', { exact: true }).fill('financeiro@cliente.com.br');
    await d.getByLabel('CEP (nova cobrança)', { exact: true }).fill('30130160');
    await d.getByLabel('Rua (nova cobrança)', { exact: true }).fill('Rua Sergipe');
    await d.getByLabel('Número (nova cobrança)', { exact: true }).fill('1014');
    await d.getByLabel('Bairro (nova cobrança)', { exact: true }).fill('Funcionários');
    await d.getByLabel('Cidade (nova cobrança)', { exact: true }).fill('Belo Horizonte');
    await d.getByLabel('Estado (nova cobrança)', { exact: true }).selectOption('MG');
  };
  const gerar = async () => {
    await garantirForm();
    const d = dialogo();
    await d.getByLabel(/^Renovação: somar ao plano atual/).uncheck().catch(() => {});
    await d.getByLabel('E-mail da conta do Mercado Pago de quem vai pagar').fill(EMAIL_PAGADOR);
    await d.getByRole('button', { name: 'Gerar links do plano e da renovação' }).click();
    await p.getByText('Links gerados. Copie a mensagem e envie ao cliente.').last().waitFor();
    return ultimoPedido();
  };
  const pagar = async (ped, n) => {
    await pagamentoNoMp({ id: ID + n, status: 'approved', transaction_amount: 50000, external_reference: ped, payment_type_id: 'credit_card', installments: 1 });
    const a = await aviso(ID + n);
    if (a.corpo?.resultado !== 'aplicado') throw new Error('resposta inesperada: ' + JSON.stringify(a));
  };
  const grupoNota = () => dialogo().getByRole('group', { name: 'Nota fiscal' }).first();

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
  await passo('CPF/CNPJ inválido trava a geração e mostra o motivo; com os dados certos o link sai e os dados ficam gravados limpos', async () => {
    await abrir();
    await preencher('Construtora Teste Ltda', '11.222.333/0001-82');
    await dialogo().getByText('CPF ou CNPJ inválido. Confira os números.').waitFor();
    if (!(await dialogo().getByRole('button', { name: 'Gerar links do plano e da renovação' }).isDisabled())) throw new Error('com CNPJ inválido o botão deveria ficar desligado');
    await p.screenshot({ path: `${S}/shots/notafiscal-1-cnpj-invalido.png` });
    await dialogo().getByLabel('CPF ou CNPJ (nova cobrança)', { exact: true }).fill('11.222.333/0001-81');
    ped1 = await gerar();
    const c = psql(`select comprador ->> 'documento' || '|' || (comprador -> 'endereco' ->> 'cep') || '|' || (comprador -> 'endereco' ->> 'uf') from public.pedidos where id = '${ped1}'`);
    if (c !== '11222333000181|30130160|MG') throw new Error('dados gravados errados: ' + c);
    if (await dialogo().getByRole('group', { name: 'Nota fiscal' }).count()) throw new Error('cobrança em aberto ainda não tem bloco de nota');
  });

  await passo('cliente paga: a nota é pedida sozinha ao eNotas, uma vez só, com o corpo certo; o painel mostra "aguardando a prefeitura"', async () => {
    await pagar(ped1, 1);
    await esperar(async () => nota('status', ped1) === 'emitindo');
    const e = await emissoes();
    if (e.length !== 1) throw new Error('deveria haver 1 emissão, há ' + e.length);
    const c = e[0].corpo;
    if (c.idExterno !== `fcapex-${ped1}` || c.ambienteEmissao !== 'Producao' || c.valorTotal !== 50000 || c.tipo !== 'NFS-e') throw new Error('corpo da nota errado: ' + JSON.stringify(c).slice(0, 300));
    if (c.cliente.cpfCnpj !== '11222333000181' || c.cliente.tipoPessoa !== 'J' || c.cliente.endereco.cidade !== 'Belo Horizonte') throw new Error('cliente errado: ' + JSON.stringify(c.cliente));
    if (c.servico.aliquotaIss !== 2 || c.servico.itemListaServicoLC116 !== '1.05' || c.servico.cnae !== '6204000' || !c.servico.descricao.includes('FCapEx')) throw new Error('serviço errado: ' + JSON.stringify(c.servico));
    await reabrir();
    await grupoNota().getByText('Nota fiscal: aguardando a prefeitura').waitFor();
    if (await grupoNota().getByRole('button', { name: 'Emitir nota fiscal' }).count()) throw new Error('nota em andamento não oferece emitir de novo');
    await p.screenshot({ path: `${S}/shots/notafiscal-2-aguardando.png` });
  });

  await passo('o aviso repetido do Mercado Pago não emite uma segunda nota', async () => {
    const a = await aviso(ID + 1);
    if (a.corpo?.resultado !== 'ja_aplicado') throw new Error('deveria ser ja_aplicado: ' + JSON.stringify(a));
    await new Promise(r => setTimeout(r, 2500));
    if ((await emissoes()).length !== 1) throw new Error('não podia emitir de novo');
  });

  await passo('aviso do eNotas sem token ou com token errado é recusado (401); de outra origem é ignorado; nada muda', async () => {
    const base = { tipo: 'NFS-e', empresaId: 'empresa-de-teste', nfeId: 'nfe-1', nfeIdExterno: `fcapex-${ped1}`, nfeStatus: 'Autorizada', nfeNumero: '123', nfeCodigoVerificacao: 'ABC123', nfeLinkPdf: 'http://api.notagateway.com.br/file/x/pdf', nfeLinkXml: 'http://api.notagateway.com.br/file/x/xml' };
    if ((await avisoNota(base, null)).status !== 401) throw new Error('sem token deveria dar 401');
    if ((await avisoNota(base, 'token-errado')).status !== 401) throw new Error('token errado deveria dar 401');
    const outro = await avisoNota({ ...base, nfeIdExterno: 'outro-sistema-123' });
    if (outro.status !== 200 || !outro.corpo?.ignorado) throw new Error('nota de outra origem deveria ser ignorada: ' + JSON.stringify(outro));
    const outraEmpresa = await avisoNota({ ...base, empresaId: 'outra-empresa' });
    if (outraEmpresa.status !== 200 || !outraEmpresa.corpo?.ignorado) throw new Error('aviso de outra empresa do eNotas deveria ser ignorado');
    if (nota('status', ped1) !== 'emitindo') throw new Error('a nota não podia mudar: ' + nota('status', ped1));
  });

  await passo('aviso "Autorizada": o painel mostra o número e os links (em https); repetir ou chegar atrasado não bagunça', async () => {
    const base = { tipo: 'NFS-e', empresaId: 'empresa-de-teste', nfeId: 'nfe-1', nfeIdExterno: `fcapex-${ped1}`, nfeStatus: 'Autorizada', nfeNumero: '123', nfeCodigoVerificacao: 'ABC123', nfeLinkPdf: 'http://api.notagateway.com.br/file/x/pdf', nfeLinkXml: 'javascript:alert(1)' };
    const a = await avisoNota(base);
    if (a.status !== 200 || a.corpo?.resultado !== 'registrada') throw new Error('aviso deveria ser registrado: ' + JSON.stringify(a));
    if (nota(`numero || '|' || link_pdf || '|' || coalesce(link_xml, 'sem')`, ped1) !== '123|https://api.notagateway.com.br/file/x/pdf|sem') throw new Error('dados da nota errados (o link perigoso deveria ser descartado)');
    const rep = await avisoNota(base);
    if (rep.status !== 200) throw new Error('aviso repetido deveria dar 200');
    const atras = await avisoNota({ ...base, nfeStatus: 'EmProcessoDeAutorizacao' });
    if (atras.status !== 200 || !atras.corpo?.ignorado) throw new Error('estado intermediário deveria ser ignorado');
    await grupoNota().getByRole('button', { name: 'Atualizar' }).click();
    await grupoNota().getByText('Nota fiscal nº 123 emitida').waitFor();
    const pdf = grupoNota().getByRole('link', { name: 'Abrir PDF da nota' });
    if ((await pdf.getAttribute('href')) !== 'https://api.notagateway.com.br/file/x/pdf' || (await pdf.getAttribute('rel')) !== 'noopener noreferrer') throw new Error('link do PDF errado');
    if (await grupoNota().getByRole('link', { name: 'Baixar XML' }).count()) throw new Error('o link perigoso do XML não podia aparecer');
    await p.screenshot({ path: `${S}/shots/notafiscal-3-emitida.png` });
    await semPerfil('nota emitida');
  });

  await passo('cancelar a nota: confirmação, o eNotas recebe o pedido (uma vez), "cancelando…" e depois "cancelada" pelo aviso', async () => {
    await grupoNota().getByRole('button', { name: 'Cancelar nota' }).click();
    const c = dialogo().getByRole('group', { name: 'Confirmar cancelamento da nota' });
    await c.getByText('Cancelar a nota fiscal nº 123?').waitFor();
    await c.getByRole('button', { name: 'Voltar' }).click();
    if ((await cancelamentos()).length !== 0) throw new Error('Voltar não podia cancelar');
    await grupoNota().getByRole('button', { name: 'Cancelar nota' }).click();
    await dialogo().getByRole('group', { name: 'Confirmar cancelamento da nota' }).getByRole('button', { name: 'Confirmar cancelamento' }).click();
    await grupoNota().getByText(/cancelando…/).waitFor();
    const c1 = await cancelamentos();
    if (c1.length !== 1 || c1[0].idExterno !== `fcapex-${ped1}`) throw new Error('cancelamento no eNotas errado: ' + JSON.stringify(c1));
    await avisoNota({ tipo: 'NFS-e', empresaId: 'empresa-de-teste', nfeIdExterno: `fcapex-${ped1}`, nfeStatus: 'Cancelada' });
    await grupoNota().getByRole('button', { name: 'Atualizar' }).count();
    await reabrir();
    await grupoNota().getByText('Nota fiscal nº 123 cancelada').waitFor();
    if (await grupoNota().getByRole('button', { name: 'Cancelar nota' }).count()) throw new Error('nota cancelada não oferece cancelar de novo');
    if (nota('status', ped1) !== 'cancelada') throw new Error('nota deveria estar cancelada');
  });

  let ped2;
  await passo('segunda cobrança (CPF) paga e autorizada; devolver o pagamento cancela a nota junto (caixa marcada)', async () => {
    await preencher('Maria da Silva', '529.982.247-25');
    ped2 = await gerar();
    await pagar(ped2, 2);
    await esperar(async () => nota('status', ped2) === 'emitindo');
    const e = await emissoes();
    if (e.length !== 2 || e[1].corpo.cliente.tipoPessoa !== 'F' || e[1].corpo.cliente.cpfCnpj !== '52998224725') throw new Error('segunda emissão errada: ' + JSON.stringify(e[1]?.corpo?.cliente));
    await avisoNota({ tipo: 'NFS-e', empresaId: 'empresa-de-teste', nfeIdExterno: `fcapex-${ped2}`, nfeStatus: 'Autorizada', nfeNumero: '124', nfeLinkPdf: 'https://api.notagateway.com.br/file/y/pdf' });
    await reabrir();
    const art = dialogo().getByRole('article', { name: /^Cobrança / }).first();
    await art.getByText('Nota fiscal nº 124 emitida').waitFor();
    await art.getByRole('button', { name: 'Devolver pagamento' }).click();
    const c = dialogo().getByRole('group', { name: 'Confirmar devolução' });
    const caixa = c.getByLabel(/Cancelar também a nota fiscal nº 124/);
    if (!(await caixa.isChecked())) throw new Error('a caixa de cancelar a nota deveria vir marcada');
    await p.screenshot({ path: `${S}/shots/notafiscal-4-devolver.png` });
    await c.getByRole('button', { name: 'Confirmar devolução' }).click();
    await p.getByText('Pagamento devolvido.').waitFor();
    const c2 = await cancelamentos();
    if (c2.length !== 2 || c2[1].idExterno !== `fcapex-${ped2}`) throw new Error('a nota deveria ter sido cancelada junto: ' + JSON.stringify(c2));
    if (psql(`select status from public.pedidos where id = '${ped2}'`) !== 'estornado' || nota('status', ped2) !== 'cancelando') throw new Error('pedido estornado e nota cancelando esperados');
    await avisoNota({ tipo: 'NFS-e', empresaId: 'empresa-de-teste', nfeIdExterno: `fcapex-${ped2}`, nfeStatus: 'Cancelada' });
    await esperar(async () => nota('status', ped2) === 'cancelada');
  });

  let ped3;
  await passo('cobrança paga SEM dados do comprador não emite nada; o painel pede os dados; com dados certos o botão emite', async () => {
    // formulário em branco (os dados anteriores já foram gravados e limpos)
    ped3 = await gerar();
    const antes = (await emissoes()).length;
    await pagar(ped3, 3);
    await new Promise(r => setTimeout(r, 2500));
    if ((await emissoes()).length !== antes) throw new Error('sem dados do comprador não podia emitir');
    if (psql(`select count(*) from public.notas_fiscais where pedido_id = '${ped3}'`) !== '0') throw new Error('sem dados não deveria existir nota');
    await reabrir();
    const art = dialogo().getByRole('article', { name: /^Cobrança / }).first();
    await art.getByText('Nota fiscal: faltam os dados do comprador').waitFor();
    if (await art.getByRole('button', { name: 'Emitir nota fiscal' }).count()) throw new Error('sem dados não oferece emitir');
    await art.getByRole('button', { name: 'Informar dados para a nota' }).click();
    const f = dialogo().getByRole('form', { name: 'Dados para a nota' });
    await f.getByLabel('Nome ou razão social (nota)', { exact: true }).fill('Empresa Sem Dados SA');
    await f.getByLabel('CPF ou CNPJ (nota)', { exact: true }).fill('123');
    await f.getByRole('button', { name: 'Salvar dados' }).click();
    await dialogo().getByText('CPF ou CNPJ inválido. Confira os números.').waitFor();
    await f.getByLabel('CPF ou CNPJ (nota)', { exact: true }).fill('12.ABC.345/01DE-35');
    await f.getByLabel('E-mail para receber a nota (nota)', { exact: true }).fill('fiscal@semdados.com.br');
    await f.getByLabel('CEP (nota)', { exact: true }).fill('01310-100');
    await f.getByLabel('Rua (nota)', { exact: true }).fill('Avenida Paulista');
    await f.getByLabel('Número (nota)', { exact: true }).fill('1000');
    await f.getByLabel('Bairro (nota)', { exact: true }).fill('Bela Vista');
    await f.getByLabel('Cidade (nota)', { exact: true }).fill('São Paulo');
    await f.getByLabel('Estado (nota)', { exact: true }).selectOption('SP');
    await f.getByRole('button', { name: 'Salvar dados' }).click();
    await p.getByText('Dados da nota salvos.').waitFor();
    await dialogo().getByRole('article', { name: /^Cobrança / }).first().getByRole('button', { name: 'Emitir nota fiscal' }).click();
    await p.getByText('Nota enviada. A prefeitura responde em instantes').waitFor();
    const e = await emissoes();
    if (e.length !== antes + 1 || e[e.length - 1].corpo.cliente.cpfCnpj !== '12ABC34501DE35' || e[e.length - 1].corpo.cliente.tipoPessoa !== 'J') throw new Error('emissão com CNPJ alfanumérico errada: ' + JSON.stringify(e[e.length - 1]?.corpo?.cliente));
    if (nota('status', ped3) !== 'emitindo') throw new Error('nota deveria estar emitindo');
  });

  await passo('a prefeitura nega a nota: o motivo aparece e dá para tentar de novo', async () => {
    await avisoNota({ tipo: 'NFS-e', empresaId: 'empresa-de-teste', nfeIdExterno: `fcapex-${ped3}`, nfeStatus: 'Negada', nfeMotivoStatus: 'Inscrição municipal do prestador inválida' });
    await reabrir();
    const art = dialogo().getByRole('article', { name: /^Cobrança / }).first();
    await art.getByText('Nota fiscal negada').waitFor();
    await art.getByText('Inscrição municipal do prestador inválida').waitFor();
    await art.getByRole('button', { name: 'Tentar de novo' }).waitFor();
    await p.screenshot({ path: `${S}/shots/notafiscal-5-negada.png` });
  });

  let ped4;
  await passo('o eNotas fora do ar: o pagamento segue valendo, a nota fica "não enviada" com o motivo, e "Tentar de novo" emite quando volta', async () => {
    await modoEnotas({ emitir: 'erro' });
    await preencher('Cliente Quarto Ltda', '11.222.333/0001-81');
    ped4 = await gerar();
    await pagar(ped4, 4);
    await esperar(async () => nota('status', ped4) === 'erro');
    if (psql(`select status from public.pedidos where id = '${ped4}'`) !== 'pago') throw new Error('o pagamento não podia ser afetado');
    if (!/500/.test(nota('motivo', ped4))) throw new Error('motivo deveria citar o erro 500: ' + nota('motivo', ped4));
    await reabrir();
    const art = dialogo().getByRole('article', { name: /^Cobrança / }).first();
    await art.getByText('Nota fiscal não enviada').waitFor();
    await modoEnotas({ emitir: 'ok' });
    const antes = (await emissoes()).length;
    await art.getByRole('button', { name: 'Tentar de novo' }).click();
    await p.getByText('Nota enviada. A prefeitura responde em instantes').waitFor();
    if ((await emissoes()).length !== antes + 1 || nota('status || \'|\' || tentativas', ped4) !== 'emitindo|2') throw new Error('nova tentativa errada: ' + nota('status || \'|\' || tentativas', ped4));
    await semPerfil('nova tentativa');
  });

  await passo('sem login ou com conta de cliente, emitir/cancelar nota e mexer nos dados são barrados; nada muda', async () => {
    const chama = (tok, corpo) => fetch(`${API}/functions/v1/nota-fiscal`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: `Bearer ${tok}` }, body: JSON.stringify(corpo) });
    if ((await chama(ANON, { pedido_id: ped4, acao: 'emitir' })).status !== 401) throw new Error('sem login deveria dar 401');
    const cad = await (await fetch(`${API}/auth/v1/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON }, body: JSON.stringify({ email: comum, password: SENHA }) })).json();
    const tok = cad.access_token;
    if (!tok) throw new Error('não consegui criar a conta de cliente do teste');
    if ((await chama(tok, { pedido_id: ped4, acao: 'emitir' })).status !== 403) throw new Error('cliente deveria levar 403 ao emitir');
    if ((await chama(tok, { pedido_id: ped4, acao: 'cancelar' })).status !== 403) throw new Error('cliente deveria levar 403 ao cancelar');
    const rpc = (nome, corpo) => fetch(`${API}/rest/v1/rpc/${nome}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: `Bearer ${tok}` }, body: JSON.stringify(corpo) });
    if ((await rpc('definir_comprador_pedido', { p_pedido: ped4, p_comprador: {} })).ok) throw new Error('cliente não deveria definir comprador');
    if ((await rpc('registrar_nota', { p_pedido: ped4, p_status: 'cancelada' })).ok) throw new Error('cliente não deveria registrar nota');
    if ((await rpc('preparar_nota', { p_pedido: ped4, p_ambiente: 'producao' })).ok) throw new Error('cliente não deveria preparar nota');
    const lista = await fetch(`${API}/rest/v1/notas_fiscais?select=*`, { headers: { apikey: ANON, Authorization: `Bearer ${tok}` } });
    if (lista.ok && (await lista.json()).length) throw new Error('cliente não pode ler notas_fiscais');
    if (nota('status', ped4) !== 'emitindo') throw new Error('a nota não podia mudar');
  });

  await passo('auditoria: emissões e cancelamentos do operador registrados, sem CPF/CNPJ nem nome do comprador', async () => {
    const q = acao => psql(`select count(*) from public.auditoria_operador where acao = '${acao}' and empresa_nome = '${empresa}'`);
    if (q('emitir_nota') !== '2') throw new Error('emitir_nota deveria ser 2 (manuais): ' + q('emitir_nota'));
    if (q('cancelar_nota') !== '2') throw new Error('cancelar_nota deveria ser 2: ' + q('cancelar_nota'));
    if (Number(q('dados_nota')) < 4) throw new Error('dados_nota deveria ter ao menos 4 registros: ' + q('dados_nota'));
    const vazou2 = psql(`select count(*) from public.auditoria_operador where empresa_nome = '${empresa}' and detalhes::text ~* '11222333000181|52998224725|12ABC34501DE35|Maria da Silva|Construtora Teste|financeiro@cliente'`);
    if (vazou2 !== '0') throw new Error('a auditoria não podia guardar dados do comprador');
    await p.goto(SITE + '/'); await p.getByRole('heading', { name: 'Painel de empresas' }).waitFor();
  });

  if (vazou.length) { console.log('✘ o perfil de operação vazou em requisições:', vazou.join(', ')); process.exit(1); }
  await b.close();
})().catch(e => { console.log('✘ erro geral -', e.message); process.exit(1); });
