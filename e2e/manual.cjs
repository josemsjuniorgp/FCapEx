// Gera as capturas de tela do manual (docs/manual/img). Não faz parte da suíte padrão: rode com  npm run test:e2e -- manual
// Para cada capítulo há um bloco; quando uma tela mudar, rode de novo e as imagens do manual se atualizam.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const SITE = 'http://127.0.0.1:5173';
const IMG = path.join(__dirname, '..', 'docs', 'manual', 'img');
fs.mkdirSync(IMG, { recursive: true });
const EMAIL_EXEMPLO = 'maria.silva@exemplo.com.br';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
  const p = await ctx.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); process.exit(1); } };
  // troca o e-mail real (com carimbo de tempo) pelo e-mail de exemplo nos textos da página, para as imagens ficarem limpas
  const limpa = real => p.evaluate(([r, ex]) => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) if (n.nodeValue.includes(r)) n.nodeValue = n.nodeValue.split(r).join(ex);
    document.querySelectorAll('[title]').forEach(e => { if (e.title.includes(r)) e.title = e.title.split(r).join(ex); });
  }, [real, EMAIL_EXEMPLO]);
  // os avisos flutuantes (toast) somem do ar por conta própria; nas fotos eles só atrapalham
  const semAviso = () => p.addStyleTag({ content: '.toast{display:none !important}' }).catch(() => {});
  const foto = async (el, nome) => { await semAviso(); await el.screenshot({ path: path.join(IMG, nome) }); };
  const card = () => p.locator('form.card, section.card').first();

  // ------------------------------------------------------------ Capítulo 2 — Primeiros passos
  await passo('tela de entrada', async () => {
    await p.goto(SITE); await p.getByRole('heading', { name: 'Entrar' }).waitFor();
    await foto(card(), '02-01-entrar.png');
  });
  await passo('criar conta (formulário preenchido)', async () => {
    await p.getByRole('button', { name: 'Não tem conta? Criar conta' }).click();
    await p.getByLabel('E-mail').fill(EMAIL_EXEMPLO); await p.getByLabel('Senha').fill('minhasenha123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await foto(card(), '02-02-criar-conta.png');
  });
  await passo('mensagem de conta criada (confirmação por e-mail, como na produção)', async () => {
    await p.route('**/auth/v1/signup*', r => r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ id: '11111111-1111-1111-1111-111111111111', aud: 'authenticated', role: '', email: EMAIL_EXEMPLO, created_at: new Date().toISOString(), app_metadata: {}, user_metadata: {} }) }));
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByText(/Conta criada\. Confirme pelo link/).waitFor();
    await foto(card(), '02-03-conta-criada.png');
    await p.unroute('**/auth/v1/signup*');
  });
  await passo('e-mail de confirmação (modelo do e-mail)', async () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'templates', 'confirmacao.html'), 'utf8').replace('{{ .ConfirmationURL }}', '#');
    const q = await ctx.newPage(); await q.setViewportSize({ width: 640, height: 420 });
    await q.setContent(html); await foto(q.locator('table').nth(1), '02-04-email-confirmacao.png'); await q.close();
  });
  await passo('esqueci minha senha', async () => {
    await p.getByRole('button', { name: 'Voltar para entrar' }).click();
    await p.getByRole('button', { name: 'Esqueci minha senha' }).click();
    await p.getByLabel('E-mail').fill(EMAIL_EXEMPLO);
    await p.getByRole('button', { name: 'Enviar link' }).click();
    await p.getByText(/Se houver uma conta com este e-mail/).waitFor();
    await foto(card(), '02-05-esqueci-senha.png');
  });
  const real = `maria.${Date.now()}@exemplo.com.br`;
  await passo('conta de verdade (local, sem confirmação) e tela de cadastro da empresa', async () => {
    await p.goto(SITE);
    await p.getByRole('button', { name: 'Não tem conta? Criar conta' }).click();
    await p.getByLabel('E-mail').fill(real); await p.getByLabel('Senha').fill('minhasenha123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').waitFor();
    await p.getByPlaceholder('Nome da empresa').fill('Construtora Exemplo');
    await limpa(real);
    await foto(card(), '02-06-criar-empresa.png');
  });
  await passo('tela inicial e menu lateral', async () => {
    await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('navigation', { name: 'Navegação' }).waitFor(); await p.waitForTimeout(600);
    await limpa(real);
    await semAviso(); await p.screenshot({ path: path.join(IMG, '02-07-tela-inicial.png') });
    await foto(p.getByRole('navigation', { name: 'Navegação' }), '02-08-menu-lateral.png');
  });
  await passo('Termos de Uso (página pública)', async () => {
    await p.goto(SITE + '/termos'); await p.getByRole('heading', { name: 'Termos de Uso', level: 1 }).waitFor();
    await semAviso(); await p.screenshot({ path: path.join(IMG, '02-09-termos.png'), clip: { x: 0, y: 0, width: 1280, height: 640 } });
  });

  // a partir daqui a página volta para dentro do sistema, já logada, como Administradora
  const main = () => p.locator('main.main');
  const irMenu = nome => p.getByRole('navigation', { name: 'Navegação' }).getByRole('link', { name: nome, exact: true }).click();
  await p.goto(SITE); await p.getByRole('navigation', { name: 'Navegação' }).waitFor();

  // ------------------------------------------------------------ Capítulo 3 — Equipe e permissões
  const convidado = `joao.${Date.now()}@exemplo.com.br`, EX2 = 'joao.souza@exemplo.com.br';
  const limpa2 = () => limpa(real).then(() => p.evaluate(([r, ex]) => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) if (n.nodeValue.includes(r)) n.nodeValue = n.nodeValue.split(r).join(ex);
    document.querySelectorAll('input').forEach(i => { if (i.value === r) i.value = ex; });
  }, [convidado, EX2]));
  await passo('equipe: tela e formulário de convite', async () => {
    await irMenu('Equipe'); await p.getByRole('heading', { name: /Equipe/ }).waitFor(); await p.waitForTimeout(400);
    await limpa2(); await foto(main().locator('div.stack').first(), '03-01-equipe.png');
  });
  await passo('equipe: lista de papéis', async () => {
    await p.getByPlaceholder('e-mail da pessoa').fill(convidado);
    await p.locator('.card.row select').selectOption({ label: 'Orçamentista' });
    await limpa2(); await foto(p.locator('.card.row').first(), '03-02-convidar.png');
  });
  await passo('equipe: convite pendente', async () => {
    await p.getByRole('button', { name: 'Convidar' }).click();
    await p.getByText('convite pendente').waitFor(); await p.waitForTimeout(500);
    await limpa2(); await foto(main().locator('div.stack').first(), '03-03-convite-pendente.png');
  });

  // ------------------------------------------------------------ Capítulo 4 — Clientes e projetos
  await passo('projetos: criar cliente', async () => {
    await irMenu('Projetos');
    await p.getByRole('button', { name: '+ Novo cliente' }).click();
    await p.getByPlaceholder('Nome do cliente').fill('Siderúrgica Exemplo');
    await limpa(real); await foto(p.locator('.cli-rodape'), '04-01-novo-cliente.png');
    await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('heading', { name: 'Siderúrgica Exemplo' }).waitFor();
  });
  await passo('projetos: formulário de novo projeto', async () => {
    await p.getByRole('button', { name: 'Novo projeto' }).click();
    await p.getByPlaceholder('Nome do projeto').fill('Planta de Britagem');
    await p.getByLabel('Fase do projeto').fill('FEL 2');
    await p.getByLabel('Classe AACE').selectOption('4');
    await foto(p.locator('.card.row').first(), '04-02-novo-projeto.png');
    await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Planta de Britagem' }).waitFor();
  });
  await passo('projeto: visão geral', async () => {
    await p.getByRole('button', { name: 'Abrir projeto' }).first().click();
    await p.getByRole('tab', { name: 'Visão geral' }).waitFor(); await p.waitForTimeout(900); await limpa(real); await semAviso(); await p.screenshot({ path: path.join(IMG, '04-03-visao-geral.png') });
    await foto(p.locator('nav.estudo-abas'), '04-04-abas.png');
  });
  await passo('projeto: nome e data de partida', async () => {
    await foto(p.locator('section.visao-nome'), '04-05-nome-partida.png');
  });
  await passo('projeto: aba Maturidade (fase e classe)', async () => {
    await p.getByRole('tab', { name: 'Maturidade', exact: true }).click();
    await p.getByRole('heading', { name: 'Fase e classe do projeto' }).waitFor(); await p.waitForTimeout(400);
    await foto(p.locator('section.estudo-bloco').filter({ has: p.getByRole('heading', { name: 'Fase e classe do projeto' }) }), '04-06-fase-classe.png');
  });
  await passo('projetos: cartão do projeto na lista', async () => {
    await irMenu('Projetos'); await p.getByRole('button', { name: 'Abrir projeto' }).first().waitFor(); await p.waitForTimeout(400);
    await foto(p.locator('article.proj-card').first(), '04-07-cartao-projeto.png');
  });

  // ------------------------------------------------------------ Capítulo 5 — Padrões da empresa e parâmetros do projeto
  await passo('padrões da empresa: parâmetros (moedas, tributos, fretes)', async () => {
    await p.getByRole('button', { name: 'Padrões da empresa' }).click();
    await p.getByRole('heading', { name: 'Padrões da empresa' }).waitFor(); await p.waitForTimeout(500);
    await semAviso(); await p.screenshot({ path: path.join(IMG, '05-01-padroes.png') });
    await foto(p.locator('section.card').filter({ has: p.getByRole('heading', { name: 'Moedas e câmbio' }) }), '05-02-moedas.png');
    await foto(p.locator('section.card').filter({ has: p.getByRole('heading', { name: 'Tributos', exact: true }) }), '05-03-tributos.png');
    await foto(p.locator('section.card').filter({ has: p.getByRole('heading', { name: 'Fretes nacionais' }) }), '05-04-fretes.png');
  });
  await passo('padrões da empresa: BDI', async () => {
    await p.getByRole('tab', { name: 'BDI' }).click();
    await p.getByRole('button', { name: 'Novo BDI' }).click();
    await p.getByLabel('Nome do BDI').fill('BDI Obras Civis');
    const v = { 'Administração central (%)': '3,00', 'Seguros (%)': '0,80', 'Garantias (%)': '0,50', 'Riscos (%)': '1,00', 'Despesas financeiras (%)': '1,20', 'Lucro (%)': '7,40' };
    for (const [k, x] of Object.entries(v)) await p.getByLabel(k, { exact: true }).fill(x);
    await p.waitForTimeout(300); await foto(p.locator('section.bdi-card').first(), '05-05-bdi.png');
    await p.getByRole('button', { name: 'Criar BDI' }).click(); await p.getByRole('button', { name: 'Novo BDI' }).waitFor(); await p.getByLabel('Nome do BDI').first().waitFor();
  });
  await passo('parâmetros do projeto e copiar de outro projeto', async () => {
    await irMenu('Projetos'); await p.getByRole('button', { name: 'Abrir projeto' }).first().click();
    await p.getByRole('tab', { name: 'Visão geral' }).waitFor();
    await p.getByRole('tab', { name: 'Parâmetros', exact: true }).click();
    await p.getByRole('heading', { name: 'Parâmetros de cálculo' }).waitFor();
    await p.getByRole('button', { name: 'Copiar de outro projeto…' }).waitFor(); await p.waitForTimeout(500);
    await semAviso(); await p.screenshot({ path: path.join(IMG, '05-06-parametros-projeto.png') });
    await p.getByRole('button', { name: 'Copiar de outro projeto…' }).click();
    await p.getByLabel('Origem da cópia').waitFor(); await p.waitForTimeout(300);
    await semAviso(); await p.screenshot({ path: path.join(IMG, '05-07-copiar.png') });
  });

  // ------------------------------------------------------------ Capítulos 6 e 7 — Biblioteca, importação da PQ e criação do Mapa
  const PQ = JSON.parse(fs.readFileSync(path.join(__dirname, 'dados', 'pq-britagem.json'), 'utf8')).arquivo;
  const TRAB = process.argv[2];
  await passo('biblioteca: vazia, pasta criada e arquivo enviado', async () => {
    await p.keyboard.press('Escape');
    await irMenu('Biblioteca'); await p.getByRole('heading', { name: 'Biblioteca de referência' }).waitFor(); await p.waitForTimeout(400);
    await foto(main().locator('div.stack').first(), '06-01-biblioteca-vazia.png');
    await p.getByPlaceholder('Nova pasta').fill('Quantidades');
    await p.getByRole('button', { name: 'Criar pasta' }).click();
    await p.getByRole('button', { name: /Quantidades/ }).first().click();
    await p.locator('input[type=file]').setInputFiles(path.join(TRAB, PQ));
    await p.getByText(PQ, { exact: true }).waitFor();
    await p.locator('td.num', { hasText: /^7$/ }).waitFor(); await p.waitForTimeout(500);
    await foto(main().locator('div.stack').first(), '06-02-biblioteca-com-arquivo.png');
  });
  await passo('mapa: abrir o projeto e a aba CapEx', async () => {
    await irMenu('Projetos'); await p.getByRole('button', { name: 'Abrir projeto' }).first().click();
    await p.getByRole('tab', { name: 'CapEx' }).click();
    await p.getByRole('heading', { name: 'Mapas de Preços (CapEx)' }).waitFor(); await p.waitForTimeout(400);
    const bb = await main().boundingBox(); await semAviso();
    await p.screenshot({ path: path.join(IMG, '07-01-capex-vazio.png'), clip: { x: bb.x, y: 0, width: bb.width, height: bb.y + 240 } });
  });
  await passo('mapa: janela Novo Mapa de Preços', async () => {
    await p.getByRole('button', { name: 'Novo Mapa de Preços' }).click();
    await p.getByPlaceholder('Ex.: A1-1000-G-PB-0001').fill('A1-1000-C-BR-0001');
    await p.getByPlaceholder('Ex.: Estimativa classe 3').fill('Planta de Britagem: estimativa classe 4');
    await p.waitForTimeout(300);
    await foto(p.getByRole('dialog', { name: 'Novo Mapa de Preços' }), '07-02-novo-mapa.png');
    await p.getByText('Montar no sistema').click(); await p.waitForTimeout(300);
    await foto(p.getByRole('dialog', { name: 'Novo Mapa de Preços' }), '07-03-montar-colunas.png');
    await p.getByText('Mapa Padrão').first().click();
    await p.getByRole('button', { name: 'Criar Mapa' }).click();
    await p.locator('.px-cab', { hasText: 'A1-1000-C-BR-0001' }).waitFor(); await p.waitForTimeout(500);
    await foto(main(), '07-04-mapa-vazio.png');
  });
  await passo('importar PQ: escolher o arquivo e conferir as colunas', async () => {
    await p.getByRole('button', { name: 'Importar PQ' }).click();
    await p.getByRole('button', { name: new RegExp(PQ.replace('.', '\\.')) }).waitFor(); await p.waitForTimeout(300);
    await foto(p.getByRole('dialog', { name: 'Importar PQ' }), '06-03-importar-escolher.png');
    await p.getByRole('button', { name: new RegExp(PQ.replace('.', '\\.')) }).click();
    await p.getByText('Cabeçalho na linha 2').waitFor(); await p.waitForTimeout(500);
    await foto(p.getByRole('dialog', { name: 'Importar PQ' }), '06-04-importar-colunas.png');
  });
  await passo('importar PQ: importar e ver a grade', async () => {
    await p.getByRole('button', { name: /^Importar 9 linhas$/ }).click();
    await p.locator('table.grid tbody tr').nth(8).waitFor(); await p.waitForTimeout(600);
    await semAviso(); await p.screenshot({ path: path.join(IMG, '06-05-grade-importada.png') });
  });
  await passo('mapa: dados do Mapa, cartão na aba CapEx e renomear', async () => {
    await p.getByRole('button', { name: 'Dados do Mapa' }).click();
    await p.getByRole('heading', { name: 'Dados do Mapa' }).waitFor(); await p.waitForTimeout(400);
    await foto(p.locator('.panel-head', { hasText: 'Dados do Mapa' }).locator('xpath=..'), '07-05-dados-do-mapa.png');
    await p.getByRole('button', { name: 'Voltar ao CapEx do projeto' }).click();
    await p.getByRole('heading', { name: 'Mapas de Preços (CapEx)' }).waitFor();
    await p.locator('article.px-card').first().getByText('6 incompletas').waitFor(); await p.waitForTimeout(400);
    await foto(p.locator('article.px-card').first(), '07-06-cartao-do-mapa.png');
    await p.locator('article.px-card').first().getByRole('button', { name: 'Renomear' }).click();
    await p.locator('.renomear').waitFor(); await p.waitForTimeout(300);
    await foto(p.locator('article.px-card').first(), '07-07-renomear.png');
    await p.locator('.renomear').getByRole('button', { name: 'Cancelar' }).click();
  });

  // ------------------------------------------------------------ Capítulo 8 — A grade de trabalho
  await passo('grade: abrir o Mapa e preencher as seis linhas (tipo, natureza, moeda, preço)', async () => {
    await p.locator('article.px-card').first().getByRole('button', { name: 'Editar' }).click();
    await p.locator('table.grid tbody tr').nth(8).waitFor();
    const linhas = p.locator('table.grid tbody tr');
    // (linha da grade, tipo, natureza, moeda, preço unitário): as linhas 0, 3 e 6 são títulos
    const dados = [[1, 'C', 'N', 'BRL', '18,50'], [2, 'C', 'N', 'BRL', '32,00'], [4, 'C', 'N', 'BRL', '1150,00'],
      [5, 'F', 'N', 'BRL', '9,80'], [7, 'F', 'I', 'USD', '850000,00'], [8, 'F', 'N', 'BRL', '4200,00']];
    for (const [i, tipo, orig, moeda, preco] of dados) {
      const l = linhas.nth(i);
      await l.locator('select').nth(0).selectOption(tipo);
      await l.locator('select').nth(1).selectOption(orig);
      await l.locator('select').nth(2).selectOption(moeda);
      const campo = l.locator('td.in-c .cur input'); await campo.fill(preco); await campo.press('Enter');
      await l.getByText('OK', { exact: true }).waitFor();
    }
    // total geral de cada linha (sem BDI e sem frete): base ÷ (1 − tributos)
    const cab = (await p.locator('table.grid thead tr.h th').allInnerTexts()).map(x => x.replace(/fx$/, '').trim());
    const col = cab.indexOf('Total geral (R$)');
    const gers = [];
    for (const [i] of dados) gers.push((await linhas.nth(i).locator('td').nth(col).textContent()).trim());
    const esperado = ['103.556,85', '119.416,91', '832.157,43', '626.336,09', '4.870.523,42', '1.110.743,80'];
    if (JSON.stringify(gers) !== JSON.stringify(esperado)) throw new Error('totais por linha: ' + gers.join(' | '));
    const bruto = await p.locator('.kpi', { hasText: 'Total Geral Bruto (R$)' }).innerText();
    const liquido = await p.locator('.kpi', { hasText: 'Total Geral Líquido (R$)' }).innerText();
    if (!/7,66 mi/.test(bruto) || !/6,90 mi/.test(liquido)) throw new Error('KPIs: ' + bruto + ' / ' + liquido);
    await p.waitForTimeout(500);
  });
  await passo('grade: capturas das três regiões (esquerda, meio, direita)', async () => {
    const g = p.locator('.gridwrap');
    const rolar = x => g.evaluate((e, v) => { e.scrollLeft = v === -1 ? e.scrollWidth : v; }, x);
    await rolar(0); await p.waitForTimeout(300); await foto(g, '08-01-grade-esquerda.png');
    const largura = await g.evaluate(e => e.scrollWidth - e.clientWidth);
    await rolar(Math.round(largura * 0.45)); await p.waitForTimeout(300); await foto(g, '08-02-grade-meio.png');
    await rolar(-1); await p.waitForTimeout(300); await foto(g, '08-03-grade-direita.png');
    await rolar(0);
  });
  await passo('grade: filtro por coluna (Item PQ começa com 1.2) e indicadores FILTRADO', async () => {
    await p.setViewportSize({ width: 1280, height: 1050 });   // a janela do filtro é alta: precisa caber inteira na tela
    await p.getByRole('button', { name: 'Filtrar Item PQ' }).click();
    const j = p.getByRole('dialog', { name: 'Filtro de Item PQ' });
    await j.getByLabel('Condição').selectOption('comeca');
    await j.getByLabel('Texto da condição').fill('1.2');
    const jb = await j.boundingBox(); await semAviso();
    await p.screenshot({ path: path.join(IMG, '08-04-filtro.png'), clip: { x: jb.x - 6, y: jb.y - 6, width: jb.width + 12, height: jb.height + 12 } });
    await j.getByRole('button', { name: 'OK', exact: true }).click();
    await p.getByRole('region', { name: 'Filtros ativos' }).waitFor();
    await p.getByRole('region', { name: 'Indicadores das linhas filtradas' }).waitFor(); await p.waitForTimeout(400);
    const filtrado = await p.getByRole('region', { name: 'Indicadores das linhas filtradas' }).innerText();
    if (!/Itens 2 de 6/.test(filtrado.replace(/\n/g, ' ')) || !/1,46 mi/.test(filtrado) || !/19,0% do projeto/.test(filtrado)) throw new Error('indicadores filtrados: ' + filtrado.replace(/\n/g, ' '));
    const topo = await p.locator('.tools').boundingBox(), ultima = await p.locator('table.grid tbody tr').nth(2).boundingBox();
    const bb = await main().boundingBox(); await semAviso();
    const kp = await p.locator('.kpis').first().boundingBox();
    await p.screenshot({ path: path.join(IMG, '08-05-grade-filtrada.png'), clip: { x: bb.x, y: kp.y - 4, width: bb.width, height: ultima.y + ultima.height - kp.y + 12 } });
    void topo;
    await p.getByRole('button', { name: 'Limpar todos os filtros' }).click();
    await p.getByRole('region', { name: 'Filtros ativos' }).waitFor({ state: 'detached' });
    await p.setViewportSize({ width: 1280, height: 800 });
  });
  await passo('grade: painel Gerenciar colunas e barra de ferramentas', async () => {
    await foto(p.locator('.tools'), '08-06-barra-de-ferramentas.png');
    await p.setViewportSize({ width: 1280, height: 1500 });   // o painel é alto: mostra todos os grupos de colunas
    await p.getByRole('button', { name: 'Gerenciar colunas' }).click();
    await p.getByRole('heading', { name: 'Gerenciar colunas' }).waitFor(); await p.waitForTimeout(400);
    const painel = p.locator('aside.side-panel.on'), pb = await painel.boundingBox();
    const ate = await painel.locator('.group-box').filter({ hasText: 'Cotação' }).first().boundingBox();   // corta num grupo inteiro (o painel é longo)
    await semAviso();
    await p.screenshot({ path: path.join(IMG, '08-07-gerenciar-colunas.png'), clip: { x: pb.x, y: pb.y, width: pb.width, height: ate.y + ate.height - pb.y + 10 } });
    await p.getByRole('button', { name: 'Gerenciar colunas' }).click();
    await p.setViewportSize({ width: 1280, height: 800 });
  });

  // ------------------------------------------------------------ Capítulo 9 — Do preço unitário ao total geral
  await passo('parâmetros do projeto: três fretes e o BDI Obras Civis', async () => {
    await p.getByRole('button', { name: 'Voltar ao CapEx do projeto' }).click();
    await p.getByRole('heading', { name: 'Mapas de Preços (CapEx)' }).waitFor();
    await p.getByRole('tab', { name: 'Parâmetros', exact: true }).click();
    await p.getByRole('heading', { name: 'Fretes nacionais' }).waitFor();
    const nac = p.locator('section.card', { has: p.getByRole('heading', { name: 'Fretes nacionais' }) });
    await nac.getByPlaceholder('ex.: Rodoviário SP → MG').fill('Rodoviário (3% do líquido)');
    await nac.locator('.group-box select').nth(1).selectOption('percentual');
    await nac.getByPlaceholder('3,00').fill('3');
    await nac.getByRole('button', { name: 'Adicionar frete' }).click();
    await nac.getByRole('cell', { name: 'Rodoviário (3% do líquido)' }).waitFor();
    await nac.getByPlaceholder('ex.: Rodoviário SP → MG').fill('Santos → obra');
    await nac.getByPlaceholder('1.500,00').fill('18500');
    await nac.getByRole('button', { name: 'Adicionar frete' }).click();
    await nac.getByRole('cell', { name: 'Santos → obra' }).waitFor();
    const int = p.locator('section.card', { has: p.getByRole('heading', { name: 'Fretes internacionais' }) });
    await int.getByPlaceholder('ex.: Marítimo Xangai → Santos').fill('Marítimo China → Santos');
    await int.getByPlaceholder('ex.: China').fill('China');
    await int.getByPlaceholder('1.500,00').fill('45000');
    await int.locator('.group-box select').last().selectOption('USD');
    await int.getByRole('button', { name: 'Adicionar frete' }).click();
    await int.getByRole('cell', { name: 'Marítimo China → Santos' }).waitFor(); await p.waitForTimeout(300);
    await foto(nac, '09-01-fretes-do-projeto.png');
    await p.getByRole('tab', { name: 'BDI', exact: true }).click();
    await p.getByRole('button', { name: 'Novo BDI' }).click();
    await p.getByLabel('Nome do BDI').fill('BDI Obras Civis');
    const v = { 'Administração central (%)': '3,00', 'Seguros (%)': '0,80', 'Garantias (%)': '0,50', 'Riscos (%)': '1,00', 'Despesas financeiras (%)': '1,20', 'Lucro (%)': '7,40' };
    for (const [k, x] of Object.entries(v)) await p.getByLabel(k, { exact: true }).fill(x);
    await p.getByRole('button', { name: 'Criar BDI' }).click();
    await p.getByRole('button', { name: 'Novo BDI' }).waitFor(); await p.getByLabel('Nome do BDI').first().waitFor();
  });
  await passo('grade: aplicar BDI, fretes e provisão e conferir os totais', async () => {
    await p.getByRole('tab', { name: 'CapEx' }).click();
    await p.locator('article.px-card').first().getByRole('button', { name: 'Editar' }).click();
    await p.locator('table.grid tbody tr').nth(8).waitFor();
    const linhas = p.locator('table.grid tbody tr');
    const escolher = async (sel, prefixo) => {   // escolhe a opção cujo texto começa com o prefixo
      const valor = await sel.locator('option', { hasText: prefixo }).first().getAttribute('value');
      await sel.selectOption(valor);
    };
    const cab = async () => (await p.locator('table.grid thead tr.h th').allInnerTexts()).map(x => x.replace(/fx$/, '').trim());
    // selects de cada linha: 0 tipo, 1 natureza, 2 moeda, 3 frete nacional, 4 frete internacional, 5 origem do preço, 6 BDI
    for (const i of [1, 2, 4]) { await escolher(linhas.nth(i).locator('select').nth(6), 'BDI Obras Civis'); await p.waitForTimeout(250); }
    await escolher(linhas.nth(5).locator('select').nth(3), 'Rodoviário');
    await escolher(linhas.nth(9 - 1).locator('select').nth(3), 'Rodoviário'); await p.waitForTimeout(250);   // correia (linha 8 da grade)
    await escolher(linhas.nth(7).locator('select').nth(3), 'Santos'); await p.waitForTimeout(250);
    await escolher(linhas.nth(7).locator('select').nth(4), 'Marítimo'); await p.waitForTimeout(250);
    const h = await cab();
    const prov = linhas.nth(4).locator('td').nth(h.indexOf('Provisão eng.')).locator('input');
    await prov.fill('5'); await prov.press('Enter'); await p.waitForTimeout(400);
    const col = h.indexOf('Total geral (R$)');
    const ler = async i => (await linhas.nth(i).locator('td').nth(col).textContent()).trim();
    const obtido = []; for (const i of [1, 2, 4, 5, 7, 8]) obtido.push(await ler(i));
    const esperado = ['118.520,10', '136.671,82', '1.000.018,33', '645.126,17', '5.148.760,33', '1.144.066,12'];
    if (JSON.stringify(obtido) !== JSON.stringify(esperado)) throw new Error('totais por linha: ' + obtido.join(' | '));
    const bruto = await p.locator('.kpi', { hasText: 'Total Geral Bruto (R$)' }).innerText();
    if (!/8,19 mi/.test(bruto)) throw new Error('bruto: ' + bruto);
    const subtotais = []; for (const i of [0, 3, 6]) subtotais.push(await ler(i));
    if (JSON.stringify(subtotais) !== JSON.stringify(['255.191,92', '1.645.144,50', '6.292.826,45'])) throw new Error('subtotais: ' + subtotais.join(' | '));
  });
  await passo('grade: capturas das regiões de preço e totais', async () => {
    const g = p.locator('.gridwrap');
    const larg = await g.evaluate(e => e.scrollWidth - e.clientWidth);
    const rolar = x => g.evaluate((e, v) => { e.scrollLeft = v; }, x);
    await rolar(Math.round(larg * 0.62)); await p.waitForTimeout(300); await foto(g, '09-02-grade-preco-e-bdi.png');
    await rolar(larg); await p.waitForTimeout(300); await foto(g, '09-03-grade-totais.png');
    await rolar(0);
  });
  await passo('grade: tributo ligado e desligado por linha (coluna ISS)', async () => {
    await p.getByRole('button', { name: 'Gerenciar colunas' }).click();
    await p.getByRole('heading', { name: 'Gerenciar colunas' }).waitFor();
    await p.locator('aside.side-panel.on').getByLabel('ISS (R$)').first().check();
    await p.getByRole('button', { name: 'Gerenciar colunas' }).click();
    const g = p.locator('.gridwrap');
    const linhas = p.locator('table.grid tbody tr');
    const caixa = linhas.nth(1).getByLabel('ISS ligado nesta linha');
    await caixa.waitFor();
    await caixa.uncheck(); await p.waitForTimeout(500);
    const larg = await g.evaluate(e => e.scrollWidth - e.clientWidth);
    await g.evaluate((e, v) => { e.scrollLeft = v; }, larg); await p.waitForTimeout(300);
    const cabs = (await p.locator('table.grid thead tr.h th').allInnerTexts()).map(x => x.replace(/fx$/, '').trim());
    const ger = (await linhas.nth(1).locator('td').nth(cabs.indexOf('Total geral (R$)')).textContent()).trim();
    if (ger !== '111.990,07') throw new Error('sem ISS: ' + ger);   // 101.630,98 ÷ (1 − 9,25%)
    await foto(g, '09-04-tributo-por-linha.png');
    await caixa.check(); await p.waitForTimeout(400);
    await p.getByRole('button', { name: 'Gerenciar colunas' }).click();
    await p.locator('aside.side-panel.on').getByLabel('ISS (R$)').first().uncheck();
    await p.getByRole('button', { name: 'Gerenciar colunas' }).click();
  });

  // ------------------------------------------------------------ Capítulo 10 — Maturidade e classe AACE
  const linhasG = () => p.locator('table.grid tbody tr');
  const origemDe = async (i, k) => { await linhasG().nth(i).locator('select[aria-label="Origem do preço"]').selectOption(k); await p.waitForTimeout(350); };
  const kpiMat = () => p.locator('.kpi.maturidade').first();
  await passo('maturidade: indicador do Mapa sem nenhuma origem informada', async () => {
    const t = (await kpiMat().innerText()).replace(/\s+/g, ' ');
    if (!/0%\s*firme/.test(t) || !/Dentro da meta/.test(t)) throw new Error('sem origem: ' + t);
    await foto(p.locator('.kpis').first(), '10-01-indicador-sem-origem.png');
  });
  await passo('maturidade: origem do preço informada linha a linha', async () => {
    const g = p.locator('.gridwrap');
    const larg = await g.evaluate(e => e.scrollWidth - e.clientWidth);
    await g.evaluate((e, v) => { e.scrollLeft = v; }, Math.round(larg * 0.66)); await p.waitForTimeout(250);
    // linhas da grade: 1 escavação, 2 aterro, 4 concreto, 5 aço, 7 britador, 8 correia
    for (const [i, k] of [[1, 'cpu'], [2, 'cpu'], [4, 'cpu'], [5, 'orcamentaria'], [7, 'orcamentaria'], [8, 'firme']]) await origemDe(i, k);
    await foto(g, '10-02-coluna-origem.png');
    await g.evaluate(e => { e.scrollLeft = 0; });
    const t = (await kpiMat().innerText()).replace(/\s+/g, ' ');
    if (!/14%\s*firme/.test(t) || !/Dentro da meta/.test(t)) throw new Error('origens: ' + t);
    await foto(p.locator('.kpis').first(), '10-03-indicador-dentro.png');
  });
  await passo('maturidade: aba Maturidade do projeto com o detalhe do Mapa', async () => {
    await kpiMat().click();
    await p.getByRole('heading', { name: 'Maturidade dos Mapas deste projeto' }).waitFor();
    await p.locator('section.mat-card').waitFor(); await p.waitForTimeout(500);
    const big = (await p.locator('.mat-big').innerText()).replace(/\s+/g, ' ');
    if (!/^14,0%/.test(big)) throw new Error('detalhe: ' + big);
    await foto(p.locator('section.mat-card'), '10-04-cartao-maturidade.png');
    await foto(p.locator('.mat-lado'), '10-05-lista-e-referencia.png');
  });
  await passo('maturidade: o mesmo Mapa com o britador em cotação firme (acima da meta)', async () => {
    await p.getByRole('link', { name: 'Abrir Mapa' }).click();
    await p.locator('table.grid tbody tr').nth(8).waitFor();
    const g = p.locator('.gridwrap');
    const larg = await g.evaluate(e => e.scrollWidth - e.clientWidth);
    await g.evaluate((e, v) => { e.scrollLeft = v; }, Math.round(larg * 0.55)); await p.waitForTimeout(250);
    await origemDe(7, 'firme');
    await g.evaluate(e => { e.scrollLeft = 0; });
    const t = (await kpiMat().innerText()).replace(/\s+/g, ' ');
    if (!/77%\s*firme/.test(t) || !/Acima da meta/.test(t)) throw new Error('acima: ' + t);
    await foto(p.locator('.kpis').first(), '10-06-indicador-acima.png');
    await kpiMat().click(); await p.locator('section.mat-card').waitFor(); await p.waitForTimeout(400);
    await foto(p.locator('section.mat-card'), '10-07-cartao-acima.png');
    // volta ao estado do capítulo: britador em cotação orçamentária
    await p.getByRole('link', { name: 'Abrir Mapa' }).click();
    await p.locator('table.grid tbody tr').nth(8).waitFor();
    await g.evaluate((e, v) => { e.scrollLeft = v; }, Math.round(larg * 0.55)); await p.waitForTimeout(250);
    await origemDe(7, 'orcamentaria');
    await g.evaluate(e => { e.scrollLeft = 0; });
  });

  // ------------------------------------------------------------ Capítulo 11 — Revisões, comparação e saídas
  await passo('revisões: confirmar e emitir a Rev 0', async () => {
    const totalAntes = (await p.locator('.kpi', { hasText: 'Total Geral Bruto (R$)' }).innerText()).replace(/\s+/g, ' ');
    if (!/8,19 mi/.test(totalAntes)) throw new Error('total antes: ' + totalAntes);
    await p.getByRole('button', { name: 'Emitir nova revisão' }).click();
    const conf = p.locator('.confirm', { hasText: 'Emitir a Rev 0' });
    await conf.waitFor();
    const msg = (await conf.innerText()).replace(/\s+/g, ' ');
    if (!/6 itens, total R\$ 8\.193\.162,87/.test(msg)) throw new Error('mensagem: ' + msg);
    await foto(conf, '11-01-confirmar-emissao.png');
    await conf.getByRole('button', { name: 'Emitir Rev 0' }).click();
    await p.locator('.chip.rev', { hasText: 'Rev 1' }).waitFor();
    await foto(p.locator('.px-cab'), '11-02-cabecalho-rev1.png');
  });
  await passo('revisões: painel Dados do Mapa lista a Rev 0 emitida', async () => {
    await p.getByRole('button', { name: 'Dados do Mapa' }).click();
    await p.getByRole('heading', { name: 'Dados do Mapa' }).waitFor(); await p.waitForTimeout(400);
    const caixa = p.locator('.group-box', { hasText: 'Revisões' });
    const txt = (await caixa.innerText()).replace(/\s+/g, ' ');
    if (!/Rev 0/.test(txt) || !/Rev 1/.test(txt) || !/em edição/.test(txt)) throw new Error('painel: ' + txt);
    await foto(caixa, '11-03-lista-de-revisoes.png');
    await p.getByRole('button', { name: 'Dados do Mapa' }).click();
  });
  await passo('revisões: três mudanças na Rev 1 (quantidade, preço e item novo)', async () => {
    const linhas = p.locator('table.grid tbody tr');
    const cab = (await p.locator('table.grid thead tr.h th').allInnerTexts()).map(x => x.replace(/fx$/, '').trim());
    const escrever = async (i, col, v) => { const inp = linhas.nth(i).locator('td').nth(cab.indexOf(col)).locator('input'); await inp.fill(v); await inp.press('Enter'); await p.waitForTimeout(450); };
    await escrever(1, 'Quantidade', '5200');
    await escrever(5, 'Preço unit.', '10,40');
    const nLinhas = await linhas.count();
    await p.getByRole('button', { name: 'Inserir item' }).click();
    for (let k = 0; k < 40 && await linhas.count() === nLinhas; k++) await p.waitForTimeout(150);
    if (await linhas.count() !== nLinhas + 1) throw new Error('item não inserido');
  });
  await passo('revisões: página Comparar revisões (Rev 0 × Rev 1)', async () => {
    await p.getByRole('button', { name: 'Comparar Mapas' }).click();
    await p.getByRole('heading', { name: /Comparar revisões/ }).waitFor();
    await p.locator('table.t tbody tr').first().waitFor(); await p.waitForTimeout(600);
    const kp = (await p.locator('.kpis.card').innerText()).replace(/\s+/g, ' ');
    if (!/Total Rev 0 R\$ 8\.193\.162,87/.test(kp)) throw new Error('kpis: ' + kp);
    if (!/0 novos · 0 removidos · 2 alterados|1 novos · 0 removidos · 2 alterados/.test(kp)) throw new Error('itens: ' + kp);
    await semAviso(); await p.screenshot({ path: path.join(IMG, '11-04-comparar.png'), fullPage: false });
  });
  await passo('revisões: voltar ao Mapa (o histórico de desfazer é zerado) e restaurar as mudanças à mão', async () => {
    await p.getByRole('link', { name: /Voltar ao Mapa/ }).click();
    await p.locator('table.grid tbody tr').nth(8).waitFor();
    const d = p.getByRole('button', { name: 'Desfazer', exact: true });
    if (!(await d.isDisabled())) throw new Error('o desfazer deveria estar desligado ao reabrir o Mapa');
    await foto(p.locator('.tools'), '11-07-barra-desfazer.png');
    const linhas = p.locator('table.grid tbody tr');
    const cab = (await p.locator('table.grid thead tr.h th').allInnerTexts()).map(x => x.replace(/fx$/, '').trim());
    const escrever = async (i, col, v) => { const inp = linhas.nth(i).locator('td').nth(cab.indexOf(col)).locator('input'); await inp.fill(v); await inp.press('Enter'); await p.waitForTimeout(450); };
    await escrever(1, 'Quantidade', '4800');
    await escrever(5, 'Preço unit.', '9,80');
    const ultima = linhas.last();
    await ultima.getByRole('button', { name: 'Excluir' }).click();
    await ultima.getByRole('button', { name: 'Excluir' }).click();
    for (let k = 0; k < 40 && await linhas.count() !== 10; k++) await p.waitForTimeout(150);
    const bruto = await p.locator('.kpi', { hasText: 'Total Geral Bruto (R$)' }).innerText();
    if (!/8,19 mi/.test(bruto)) throw new Error('bruto após restaurar: ' + bruto);
  });
  await passo('saídas: janela Excluir PQ', async () => {
    await p.getByRole('button', { name: 'Excluir PQ' }).click();
    await p.getByRole('heading', { name: 'Excluir PQ' }).waitFor(); await p.waitForTimeout(300);
    await p.getByLabel('Excluir PQ-Britagem_Rev0').check().catch(async () => { await p.locator('table.excluir-pq input[type=checkbox]').first().check(); });
    await p.waitForTimeout(250);
    await foto(p.locator('.dialogo, [role=dialog]').first(), '11-08-excluir-pq.png');
    await p.getByRole('button', { name: 'Cancelar' }).click();
  });
  await passo('saídas: exportar Excel', async () => {
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportar Excel' }).click()]);
    const nome = dl.suggestedFilename();
    if (nome !== 'A1-1000-C-BR-0001_Rev1.xlsx') throw new Error('nome do arquivo: ' + nome);
    fs.copyFileSync(await dl.path(), path.join(TRAB, nome));
    console.log('  arquivo:', nome);
  });
  await b.close();
  console.log('Imagens em', IMG);
})();
