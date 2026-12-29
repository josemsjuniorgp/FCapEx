// Gera as capturas de tela do manual (docs/manual/img). Não faz parte da suíte padrão: rode com  npm run test:e2e -- manual
// Para cada capítulo há um bloco; quando uma tela mudar, rode de novo e as imagens do manual se atualizam.
const { chromium } = require('playwright');
const U = require('./util.cjs');
const fs = require('fs');
const ExcelJS = require('exceljs');
const path = require('path');
const SITE = 'http://127.0.0.1:5173';
const IMG = path.join(__dirname, '..', 'docs', 'manual', 'img');
fs.mkdirSync(IMG, { recursive: true });
const EMAIL_EXEMPLO = 'maria.silva@exemplo.com.br';
(async () => {
  // idioma brasileiro também na interface do navegador: o campo de data nativo passa a mostrar dd/mm/aaaa
  const b = await chromium.launch({ args: ['--lang=pt-BR'], env: { ...process.env, LANGUAGE: 'pt_BR', LANG: 'pt_BR.UTF-8' } });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  const p = await ctx.newPage(); p.setDefaultTimeout(15000); U.monitorar(p); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('.estudo-kpis').innerText().catch(() => '')).replace(/\s+/g, ' ')); await p.screenshot({ path: '/tmp/manual-erro.png', fullPage: true }).catch(() => {}); process.exit(1); } };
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
    await p.goto(SITE + '/entrar'); await p.getByRole('heading', { name: 'Entrar' }).waitFor();
    await foto(card(), '02-01-entrar.png');
  });
  await passo('criar conta (formulário preenchido)', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');   // a conta só é criada depois de escolher o plano
    await p.getByLabel('E-mail').fill(EMAIL_EXEMPLO); await p.getByLabel('Senha').fill('minhasenha123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await foto(card(), '02-02-criar-conta.png');
  });
  await passo('mensagem de conta criada (confirmação por e-mail, como na produção)', async () => {
    await p.route('**/auth/v1/signup*', r => r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ id: '11111111-1111-1111-1111-111111111111', aud: 'authenticated', role: '', email: EMAIL_EXEMPLO, identities: [{ id: 'x' }], created_at: new Date().toISOString(), app_metadata: {}, user_metadata: {} }) }));
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByRole('heading', { name: 'Confirme seu e-mail', level: 1 }).waitFor();
    await foto(p.locator('main .card').first(), '02-03-conta-criada.png');
    await p.unroute('**/auth/v1/signup*');
  });
  await passo('e-mail de confirmação (modelo do e-mail)', async () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'templates', 'confirmacao.html'), 'utf8').replace('{{ .ConfirmationURL }}', '#');
    const q = await ctx.newPage(); await q.setViewportSize({ width: 640, height: 420 });
    await q.setContent(html); await foto(q.locator('table').nth(1), '02-04-email-confirmacao.png'); await q.close();
  });
  await passo('esqueci minha senha', async () => {
    await p.getByRole('button', { name: 'Já confirmei: entrar' }).click();
    await p.getByRole('button', { name: 'Esqueci minha senha' }).click();
    await p.getByLabel('E-mail').fill(EMAIL_EXEMPLO);
    await p.getByRole('button', { name: 'Enviar link' }).click();
    await p.getByText(/Se houver uma conta com este e-mail/).waitFor();
    await foto(card(), '02-05-esqueci-senha.png');
  });
  const real = `maria.${Date.now()}@exemplo.com.br`;
  await passo('conta de verdade (local, sem confirmação) e tela de cadastro da empresa', async () => {
    await p.goto(SITE + '/entrar');
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');   // a conta só é criada depois de escolher o plano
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
    await p.getByRole('navigation', { name: 'Navegação' }).waitFor(); await U.assentar(p);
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
  await p.goto(SITE + '/entrar'); await p.getByRole('navigation', { name: 'Navegação' }).waitFor();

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
    await irMenu('Padrões da empresa');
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
  await passo('padrões da empresa: CPU', async () => {
    await p.getByRole('tab', { name: 'CPU', exact: true }).click();
    await p.getByRole('button', { name: 'Nova CPU' }).click();
    const nova = p.getByRole('region', { name: 'Nova CPU' });
    await nova.getByLabel('Nome da CPU').fill('Concreto fck 30'); await nova.getByLabel('Unidade da CPU').fill('m³');
    await nova.getByLabel('Descrição do insumo 1').fill('Cimento CP-II'); await nova.getByLabel('Unidade do insumo 1').fill('sc');
    await nova.getByLabel('Coeficiente do insumo 1').fill('7'); await nova.getByLabel('Preço do insumo 1', { exact: true }).fill('40'); await nova.getByLabel('Perda do insumo 1 (%)').fill('5');
    await nova.getByRole('button', { name: '+ insumo' }).click();
    await nova.getByLabel('Descrição do insumo 2').fill('Aço CA-50 importado'); await nova.getByLabel('Unidade do insumo 2').fill('kg');
    await nova.getByLabel('Coeficiente do insumo 2').fill('1'); await nova.getByLabel('Preço do insumo 2', { exact: true }).fill('100'); await nova.getByLabel('Moeda do insumo 2').selectOption('USD');
    await nova.getByRole('button', { name: '+ insumo' }).click();
    await nova.getByLabel('Tipo do insumo 3').selectOption('mao_de_obra');
    await nova.getByLabel('Descrição do insumo 3').fill('Pedreiro'); await nova.getByLabel('Unidade do insumo 3').fill('h');
    await nova.getByLabel('Coeficiente do insumo 3').fill('8'); await nova.getByLabel('Preço do insumo 3', { exact: true }).fill('25');
    await nova.getByRole('button', { name: 'Criar CPU' }).click();
    await p.getByRole('button', { name: 'Duplicar' }).waitFor(); await p.waitForTimeout(400);
    await foto(p.locator('section.cpu-card').first(), '05-08-cpu.png');
    await p.getByRole('tab', { name: 'Parâmetros', exact: true }).click();
  });
  await passo('padrões da empresa: Escalation', async () => {
    await p.getByRole('tab', { name: 'Escalation', exact: true }).click();
    const nova = p.getByRole('region', { name: 'Nova taxa de escalation' });
    await p.getByRole('button', { name: 'Nova taxa' }).click();
    await nova.getByLabel('Nome da taxa').fill('Obras civis'); await nova.getByLabel('Taxa ao ano (%)').fill('5'); await nova.getByLabel('Observação da taxa').fill('INCC projetado');
    await nova.getByRole('button', { name: 'Criar taxa' }).click(); await p.getByRole('button', { name: 'Duplicar' }).first().waitFor();
    await p.getByRole('button', { name: 'Nova taxa' }).click();
    await nova.getByLabel('Nome da taxa').fill('Equipamentos importados'); await nova.getByLabel('Taxa ao ano (%)').fill('8'); await nova.getByLabel('Observação da taxa').fill('Inflação externa + prêmio de risco');
    await nova.getByRole('button', { name: 'Criar taxa' }).click(); await p.getByRole('button', { name: 'Duplicar' }).nth(1).waitFor();
    await p.getByRole('button', { name: 'Nova taxa' }).waitFor(); await p.waitForTimeout(800);
    await foto(p.locator('.bdi-lista'), '05-09-escalation.png');
    await p.getByRole('tab', { name: 'Parâmetros', exact: true }).click();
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
    await p.locator('table.grid tbody tr').nth(8).waitFor(); await U.assentar(p);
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

  await passo('grade: ficha da linha com todos os campos (captura com um campo alterado, sem salvar)', async () => {
    await p.setViewportSize({ width: 1280, height: 2000 });   // a ficha é alta: aparece inteira
    const g = p.locator('table.grid tbody tr').filter({ has: p.getByText('OK', { exact: true }) }).first();
    await g.getByRole('button', { name: /^Abrir a ficha da linha/ }).click();
    const d = p.getByRole('dialog', { name: /^Linha / });
    await d.waitFor();
    const desc = d.locator('label.fld', { hasText: /^\s*Descrição/ }).locator('textarea');
    await desc.fill((await desc.inputValue()) + ' (exemplo de alteração)');
    await d.getByText('1 campo alterado').waitFor(); await p.waitForTimeout(400);
    await foto(d, '08-08-ficha-da-linha.png');
    await d.getByRole('button', { name: 'Cancelar' }).click();
    await d.getByRole('button', { name: 'Descartar' }).click();
    await d.waitFor({ state: 'detached' });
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
    for (const i of [1, 2, 4]) { await escolher(linhas.nth(i).locator('select').nth(7), 'BDI Obras Civis'); await p.waitForTimeout(250); }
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
    await p.getByRole('button', { name: 'Dados do Mapa' }).click();
    await p.getByRole('button', { name: 'Comparar com a atual' }).first().click();
    await p.getByRole('heading', { name: /Comparar revisões/ }).waitFor();
    await p.locator('table.t tbody tr').first().waitFor(); await U.assentar(p);
    const kp = (await p.locator('.kpis.card').innerText()).replace(/\s+/g, ' ');
    if (!/Total Rev 0 R\$ 8\.193\.162,87/.test(kp)) throw new Error('kpis: ' + kp);
    if (!/0 novos · 0 removidos · 2 alterados|1 novo · 0 removidos · 2 alterados/.test(kp)) throw new Error('itens: ' + kp);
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
  // ------------------------------------------------------------ Capítulos 12 a 14 — OpEx, montadores e cronograma
  await p.setViewportSize({ width: 1440, height: 900 });
  const aba = nome => p.getByRole('tab', { name: nome, exact: true }).click();
  const kpiTxt = async rot => (await p.locator('.estudo-kpi').filter({ has: p.locator('small', { hasText: new RegExp('^' + rot) }) }).first().locator('b').innerText()).replace(/\s/g, ' ');
  const campoEnter = async (el, v) => { await el.fill(v); await el.press('Enter'); await p.waitForTimeout(450); };
  // foto de uma região que une vários elementos (por exemplo, um botão e o menu que abre sobre a página)
  const fotoUniao = async (locs, nome, folga = 12) => {
    await semAviso();
    const caixas = []; for (const l of locs) caixas.push(await l.boundingBox());
    const x0 = Math.max(0, Math.min(...caixas.map(c => c.x)) - folga), y0 = Math.max(0, Math.min(...caixas.map(c => c.y)) - folga);
    const x1 = Math.max(...caixas.map(c => c.x + c.width)) + folga, y1 = Math.max(...caixas.map(c => c.y + c.height)) + folga;
    await p.screenshot({ path: path.join(IMG, nome), clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } });
  };
  const corpo = () => p.locator('div.stack.pag-padrao').first();
  // foto com uma janela maior (tabelas largas, janelas altas); depois volta ao tamanho de trabalho
  const comTela = async (w, h, fn) => { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500); try { await fn(); } finally { await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(300); } };
  const linhasGrade = () => p.locator('.estudo-tab tbody tr:not(.estudo-total)');
  const inserirOpex = async vals => {
    const antes = await linhasGrade().count();
    await p.getByRole('button', { name: 'Inserir linha' }).click();
    for (let i = 0; i < 30 && await linhasGrade().count() === antes; i++) await p.waitForTimeout(100);
    const lin = linhasGrade().last(); await lin.click();
    const cab = (await p.locator('.estudo-tab thead tr.h th').allInnerTexts()).map(x => x.trim());
    for (const [h, v] of vals) {
      const td = lin.locator('td').nth(cab.findIndex(x => x.startsWith(h)));
      if (h === 'Fixo / Variável' || h === 'Moeda') { await td.locator('select').selectOption(v); await p.waitForTimeout(250); continue; }
      const i = td.locator('input'); await i.fill(v); await i.press('Enter'); await p.waitForTimeout(300);
    }
  };

  const linhasCrono = () => p.locator('table.cg tbody tr');
  const linhaCrono = cod => linhasCrono().filter({ has: p.locator('td.cod', { hasText: new RegExp('^' + cod.replace('.', '\\.') + '$') }) });
  const selCrono = async cod => { await linhaCrono(cod).locator('td.cod').click(); };
  const novaLinhaCrono = async (rot, nome, dur) => {
    const antes = await linhasCrono().count();
    await p.getByRole('button', { name: rot, exact: true }).click();
    for (let i = 0; i < 30 && await linhasCrono().count() === antes; i++) await p.waitForTimeout(100);
    const sel = p.locator('table.cg tbody tr.sel');
    const n = sel.locator('td.nome input'); await n.fill(nome); await n.press('Enter'); await p.waitForTimeout(250);
    if (dur) { const d = sel.locator('td.in-c input[aria-label="Duração em dias"]'); await d.fill(String(dur)); await d.press('Enter'); await p.waitForTimeout(250); }
  };
  const editarCrono = async cod => { await linhaCrono(cod).getByRole('button', { name: /^Editar/ }).click(); await p.getByRole('dialog').waitFor(); };
  const predCrono = async rotulo => {
    await p.getByRole('button', { name: '+ Predecessora' }).click();
    await p.getByRole('dialog').locator('select[aria-label="Atividade anterior"]').last().selectOption({ label: rotulo });
  };
  const salvarDlg = async () => { await p.getByRole('dialog').getByRole('button', { name: 'Salvar', exact: true }).click(); await p.getByRole('dialog').waitFor({ state: 'detached' }); await p.waitForTimeout(300); };

  // ---- Capítulo 12 — OpEx do projeto
  await passo('opex: aba OpEx vazia e menu "Novo orçamento de OpEx"', async () => {
    await p.getByRole('button', { name: 'Voltar ao CapEx do projeto' }).click();
    await p.getByRole('heading', { name: 'Mapas de Preços (CapEx)' }).waitFor();
    await aba('OpEx');
    await p.getByRole('heading', { name: 'Orçamentos de OpEx do projeto' }).waitFor();
    await p.getByText('Nenhum orçamento de OpEx ainda.').waitFor(); await p.waitForTimeout(400);
    await foto(corpo(), '12-01-aba-opex-vazia.png');
    await p.getByRole('button', { name: 'Novo orçamento de OpEx' }).click();
    await p.getByRole('menuitem', { name: /Em branco/ }).waitFor(); await p.waitForTimeout(300);
    await fotoUniao([p.getByRole('button', { name: 'Novo orçamento de OpEx' }), p.getByRole('menu')], '12-02-menu-novo-orcamento.png');
  });
  await passo('opex: criar o orçamento em branco "OpEx base da planta"', async () => {
    await p.getByRole('menuitem', { name: /Em branco/ }).click();
    await p.getByLabel('Nome do orçamento de OpEx').fill('OpEx base da planta'); await p.waitForTimeout(300);
    await foto(p.getByRole('dialog', { name: 'Novo orçamento de OpEx' }), '12-03-novo-orcamento.png');
    await p.getByRole('button', { name: 'Criar orçamento' }).click();
    await p.getByRole('heading', { name: 'OpEx base da planta' }).waitFor();
  });
  await passo('opex: cinco linhas com grupo, área, fixo/variável e uma em dólar', async () => {
    await inserirOpex([['Descrição', 'Revestimentos do britador (importados)'], ['Grupo de custo', 'Peças de desgaste'], ['Área', 'Britagem e preparação'], ['Fixo / Variável', 'variavel'], ['Unid', 'jogo'], ['Quantidade', '40'], ['Preço', '9000'], ['Moeda', 'USD']]);
    await inserirOpex([['Descrição', 'Materiais de manutenção'], ['Grupo de custo', 'Materiais de manutenção'], ['Área', 'Britagem e preparação'], ['Unid', 'ano'], ['Quantidade', '1'], ['Preço', '900000']]);
    await inserirOpex([['Descrição', 'Contrato de manutenção eletromecânica'], ['Grupo de custo', 'Contratos de manutenção'], ['Área', 'Utilidades e apoio'], ['Unid', 'ano'], ['Quantidade', '1'], ['Preço', '600000']]);
    await inserirOpex([['Descrição', 'Frete rodoviário até o porto'], ['Grupo de custo', 'Frete e logística'], ['Área', 'Expedição e logística'], ['Fixo / Variável', 'variavel'], ['Unid', 't'], ['Quantidade', '1200000'], ['Preço', '4,50']]);
    await inserirOpex([['Descrição', 'Administração do site (SG&A)'], ['Grupo de custo', 'SG&A / overhead'], ['Área', 'Administração'], ['Unid', 'ano'], ['Quantidade', '1'], ['Preço', '1500000']]);
    await p.locator('.estudo-total', { hasText: /Fixo R\$ 3\.000\.000,00 · Variável R\$ 7\.272\.000,00/ }).waitFor();
    await p.waitForTimeout(500);
    await comTela(2100, 900, () => foto(corpo(), '12-04-grade-opex.png'));
  });
  await passo('opex: ficha da linha com todos os campos (captura com um campo alterado, sem salvar)', async () => {
    const tela = p.viewportSize();
    await p.setViewportSize({ width: 1280, height: 1400 });
    const lin = p.locator('.estudo-tab tbody tr:not(.estudo-total)').first();
    await lin.getByRole('button', { name: /^Abrir a ficha da linha/ }).click();
    const d = p.getByRole('dialog', { name: /^Linha / });
    await d.waitFor();
    const q = d.locator('label.fld', { hasText: /^\s*Quantidade/ }).locator('input');
    await q.fill('42');
    await d.getByText('1 campo alterado').waitFor(); await p.waitForTimeout(400);
    await foto(d, '12-09-ficha-da-linha-opex.png');
    await d.getByRole('button', { name: 'Cancelar' }).click();
    await d.getByRole('button', { name: 'Descartar' }).click();
    await d.waitFor({ state: 'detached' });
    await p.setViewportSize(tela);
  });
  await passo('opex: cartão do orçamento na lista', async () => {
    await p.getByRole('button', { name: /Orçamentos de OpEx/ }).first().click();
    const card = p.locator('.px-card', { hasText: 'OpEx base da planta' });
    await card.getByText(/R\$\s10\.272\.000,00 \/ ano/).waitFor();
    await foto(card, '12-05-cartao-opex.png');
  });

  // ---- Capítulo 13 — Os montadores
  await passo('montadores: mão de obra (4 cargos, turnos e encargos)', async () => {
    await p.getByRole('button', { name: 'Novo orçamento de OpEx' }).click(); await p.getByRole('menuitem', { name: /Mão de obra/ }).click();
    await p.getByRole('button', { name: 'Criar orçamento' }).click();
    await p.getByRole('heading', { name: 'Mão de obra da operação' }).waitFor();
    await p.getByText('Nenhum cargo ainda.').first().waitFor();
    const linhaCargo = i => p.locator('table.t').filter({ has: p.getByText('Pos./turno') }).locator('tbody tr').nth(i);
    const cargo = async (i, d) => {
      await p.getByRole('button', { name: '+ Cargo' }).click(); await p.waitForTimeout(450);
      const r = linhaCargo(i);
      await campoEnter(r.getByLabel('Função', { exact: true }), d.funcao);
      await r.locator('select').nth(0).selectOption(d.vinculo); await p.waitForTimeout(450);
      await campoEnter(r.getByLabel('Área', { exact: true }), d.area);
      await r.locator('select').nth(1).selectOption(d.regime); await p.waitForTimeout(450);
      await campoEnter(r.locator('input[aria-label^="Posições"]'), String(d.pos));
      if (d.regime === 'turno') await campoEnter(r.locator('input[aria-label^="Turnos"]'), String(d.turnos));
      await campoEnter(r.locator('input[aria-label^="Salário"]'), String(d.sal));
    };
    await cargo(0, { funcao: 'Operador de britagem', vinculo: 'proprio', area: 'Britagem e preparação', regime: 'turno', pos: 2, turnos: 4, sal: 4500 });
    await cargo(1, { funcao: 'Operador de carregadeira', vinculo: 'terceiro', area: 'Carga e transporte', regime: 'turno', pos: 1, turnos: 4, sal: 3800 });
    await cargo(2, { funcao: 'Supervisor de planta', vinculo: 'proprio', area: 'Administração', regime: 'adm', pos: 1, sal: 12000 });
    await cargo(3, { funcao: 'Mecânico de manutenção', vinculo: 'proprio', area: 'Utilidades e apoio', regime: 'adm', pos: 2, sal: 6500 });
    // efetivo: 10 + 5 + 1 + 2 = 18 pessoas · custo: 1.296.000 + 729.600 + 345.600 + 374.400 = 2.745.600
    if ((await kpiTxt('Efetivo total')) !== '18') throw new Error('efetivo: ' + await kpiTxt('Efetivo total'));
    const custo = await kpiTxt('Custo anual'); if (!/R\$ 2,75 mi/.test(custo)) throw new Error('custo: ' + custo);
    await linhaCargo(0).locator('td').nth(9).getByText('1.296.000').waitFor();
    await linhaCargo(1).locator('td').nth(9).getByText('729.600').waitFor();
    await p.waitForTimeout(500);
    await foto(corpo(), '13-01-mao-de-obra.png');
  });
  await passo('montadores: frota (aviso do diesel, financiamento e margem)', async () => {
    await p.getByRole('button', { name: /Orçamentos de OpEx/ }).first().click();
    await p.getByRole('button', { name: 'Novo orçamento de OpEx' }).click(); await p.getByRole('menuitem', { name: /Frota e equipamentos/ }).click();
    await p.getByRole('button', { name: 'Criar orçamento' }).click();
    await p.getByRole('heading', { name: 'Frota e equipamentos' }).waitFor();
    const linhaEq = i => p.locator('table.t').filter({ has: p.getByText('Horas/ano') }).locator('tbody tr').nth(i);
    const equip = async (i, d) => {
      await p.getByRole('button', { name: '+ Equipamento' }).click(); await p.waitForTimeout(450);
      const r = linhaEq(i);
      await campoEnter(r.getByLabel('Equipamento', { exact: true }), d.nome);
      await campoEnter(r.getByLabel('Área', { exact: true }), d.area);
      await campoEnter(r.locator('input[aria-label^="Quantidade"]'), String(d.qtd));
      await r.locator('select').selectOption(d.modo); await p.waitForTimeout(450);
      await campoEnter(r.locator('input[aria-label^="Valor"]'), String(d.valor));
      await campoEnter(r.locator('input[aria-label^="Horas"]'), String(d.horas));
      await campoEnter(r.locator('input[aria-label^="Diesel"]'), String(d.diesel));
      await campoEnter(r.locator('input[aria-label^="Manutenção"]'), String(d.manut));
    };
    await equip(0, { nome: 'Carregadeira 980', area: 'Carga e transporte', qtd: 2, modo: 'compra', valor: 3102000, horas: 4000, diesel: 30, manut: 40 });
    await equip(1, { nome: 'Empilhadeira 2,5 t', area: 'Expedição e logística', qtd: 1, modo: 'locacao', valor: 12000, horas: 2000, diesel: 6, manut: 10 });
    await p.getByText(/Informe o preço do diesel/).waitFor();
    await foto(p.locator('.banner', { hasText: 'preço do diesel' }), '13-02-frota-aviso-diesel.png');
    await campoEnter(p.getByLabel('Preço do diesel (R$ por litro)'), '5');
    await linhaEq(0).locator('td').nth(8).getByText('2.393.752').waitFor();
    await linhaEq(0).locator('td').nth(9).getByText('1.200.000').waitFor();
    await linhaEq(1).locator('td').nth(8).getByText('205.000').waitFor();
    await linhaEq(1).locator('td').nth(9).getByText('60.000').waitFor();
    const tot = await kpiTxt('Custo anual'); if (!/R\$ 3,86 mi/.test(tot)) throw new Error('frota total: ' + tot);
    if (await p.getByText(/Informe o preço do diesel/).count()) throw new Error('o aviso do diesel deveria sumir');
    await p.waitForTimeout(500);
    await foto(corpo(), '13-03-frota.png');
  });
  await passo('montadores: energia elétrica (cargas, fator de demanda, MWh)', async () => {
    await p.getByRole('button', { name: /Orçamentos de OpEx/ }).first().click();
    await p.getByRole('button', { name: 'Novo orçamento de OpEx' }).click(); await p.getByRole('menuitem', { name: /Energia elétrica/ }).click();
    await p.getByRole('button', { name: 'Criar orçamento' }).click();
    await p.getByRole('heading', { name: 'Energia elétrica' }).first().waitFor();
    const linhaCg = i => p.locator('table.t').filter({ has: p.getByText('Horas/ano') }).locator('tbody tr').nth(i);
    const carga = async (i, d) => {
      await p.getByRole('button', { name: '+ Carga' }).click(); await p.waitForTimeout(450);
      const r = linhaCg(i);
      await campoEnter(r.getByLabel('Equipamento', { exact: true }), d.nome);
      await campoEnter(r.getByLabel('Área', { exact: true }), d.area);
      await campoEnter(r.locator('input[aria-label^="Quantidade"]'), String(d.qtd));
      await r.locator('select').selectOption(d.tipo); await p.waitForTimeout(450);
      await campoEnter(r.locator('input[aria-label^="Potência"]'), String(d.kw));
      if (d.horas) await campoEnter(r.locator('input[aria-label^="Horas"]'), String(d.horas));
    };
    await carga(0, { nome: 'Britador de mandíbulas', area: 'Britagem e preparação', qtd: 1, tipo: 'motor', kw: 250 });
    await carga(1, { nome: 'Correias transportadoras', area: 'Britagem e preparação', qtd: 3, tipo: 'correia', kw: 55 });
    await carga(2, { nome: 'Iluminação e A/C', area: 'Utilidades e apoio', qtd: 1, tipo: 'ilumina', kw: 40, horas: 4000 });
    await p.getByText(/Informe o preço da energia/).waitFor();
    await campoEnter(p.getByLabel('Preço da energia (R$ por MWh)'), '340');
    await campoEnter(p.getByLabel('Produtividade da planta (t/h, opcional)'), '150');
    // demanda 200 + 140,25 + 40 = 380,25 kW · consumo 1.600 + 1.122 + 160 = 2.882 MWh · custo 979.880
    if ((await kpiTxt('Consumo')) !== '2.882 MWh') throw new Error('consumo: ' + await kpiTxt('Consumo'));
    const cus = await kpiTxt('Custo anual'); if (!/R\$ 0,98 mi/.test(cus)) throw new Error('custo: ' + cus);
    await linhaCg(1).locator('td').nth(9).getByText('381.480').waitFor();
    await p.waitForTimeout(500);
    await foto(corpo(), '13-04-energia.png');
  });
  await passo('montadores: lista com os quatro orçamentos (livre e montadores)', async () => {
    await p.getByRole('button', { name: /Orçamentos de OpEx/ }).first().click();
    const cards = p.locator('.px-card');
    await cards.nth(3).waitFor();
    await p.locator('.px-card', { hasText: 'Mão de obra da operação' }).getByText('4 cargos · 18 pessoas').waitFor();
    await p.locator('.px-card', { hasText: 'Frota e equipamentos' }).getByText('2 equipamentos · 3 unidades').waitFor();
    await p.locator('.px-card', { hasText: 'Energia elétrica' }).getByText('3 cargas · 380 kW de demanda').waitFor();
    await p.waitForTimeout(400);
    await foto(corpo(), '13-05-lista-de-orcamentos.png');
  });

  // ---- Capítulo 12 (continuação) — usar os orçamentos num estudo e ver o quadro de custo por tonelada
  await passo('estudo: criar a "Alternativa base" e escolher os orçamentos na aba OpEx', async () => {
    await aba('Modelo de Negócio');
    await p.getByRole('button', { name: 'Novo estudo' }).click();
    await p.getByLabel('Nome da alternativa').fill('Alternativa base');
    await p.getByRole('button', { name: 'Criar estudo' }).click();
    await p.locator('.px-cab', { hasText: 'Alternativa base' }).waitFor();
    await aba('OpEx');
    await p.getByRole('heading', { name: 'Orçamentos de OpEx do projeto' }).waitFor();
    for (const n of ['OpEx base da planta', 'Mão de obra da operação', 'Frota e equipamentos', 'Energia elétrica']) {
      if (!(await p.getByLabel(`Usar ${n}`).isChecked())) throw new Error('deveria vir marcado: ' + n);
    }
    await p.waitForTimeout(500);
    await foto(p.locator('section.card', { has: p.getByRole('heading', { name: 'Orçamentos de OpEx do projeto' }) }), '12-06-estudo-escolher-orcamentos.png');
    const kopex = await kpiTxt('OpEx anual'); if (!/R\$ 20,60 mi|R\$ 20,6 mi/.test(kopex)) console.log('  (KPI OpEx anual do estudo:', kopex + ')');
  });
  await passo('estudo: quadro de custo por tonelada (produção de referência 1.200.000 t/ano)', async () => {
    await aba('Resultados');
    await p.getByRole('heading', { name: /Custo por t/ }).waitFor();
    await campoEnter(p.getByLabel('Produção de referência'), '1200000');
    await p.locator('.estudo-kpi', { hasText: 'Custo industrial' }).getByText('R$ 9,13/t').waitFor();
    await p.locator('.estudo-kpi', { hasText: 'Custo até o destino' }).getByText('R$ 14,88/t').waitFor();
    await p.locator('.estudo-kpi', { hasText: 'Custo fixo' }).getByText('62,5%').waitFor();
    await p.locator('.estudo-kpi', { hasText: 'Custo variável' }).getByText('37,5%').waitFor();
    await p.waitForTimeout(500);
    await foto(p.locator('section.card', { has: p.getByRole('heading', { name: /Custo por t/ }) }), '12-07-quadro-de-custo.png');
    await foto(p.locator('section.card', { has: p.getByRole('heading', { name: 'Por área do processo' }) }), '12-08-quadro-por-area.png');
  });

  // ---- Capítulo 14 — Cronograma
  await passo('cronograma: tela vazia e EAP inicial; data de partida', async () => {
    await irMenu('Projetos'); await p.getByRole('button', { name: 'Abrir projeto' }).first().click();
    await p.getByRole('tab', { name: 'Cronograma', exact: true }).waitFor();
    await aba('Cronograma');
    await p.getByText('Começar com uma EAP inicial').waitFor(); await p.waitForTimeout(400);
    await foto(corpo(), '14-01-cronograma-vazio.png');
    await p.getByRole('button', { name: 'Começar com uma EAP inicial' }).click();
    await linhaCrono('5').waitFor();
    const d = p.getByLabel('Data de partida'); await d.fill('2027-03-01'); await d.blur(); await p.waitForTimeout(900);   // o aviso "Data de partida salva." fica escondido nas fotos
  });
  await passo('cronograma: atividades, marco e dependências término → início', async () => {
    await selCrono('1'); await novaLinhaCrono('+ Atividade', 'Projeto executivo', 60);
    await selCrono('2'); await novaLinhaCrono('+ Atividade', 'Fabricação e entrega dos equipamentos', 270);
    await selCrono('3'); await novaLinhaCrono('+ Atividade', 'Terraplenagem', 60); await novaLinhaCrono('+ Atividade', 'Fundações e estruturas', 150);
    await selCrono('4'); await novaLinhaCrono('+ Atividade', 'Montagem eletromecânica', 150);
    await selCrono('5'); await novaLinhaCrono('+ Atividade', 'Comissionamento e partida', 50); await novaLinhaCrono('+ Marco', 'Início da operação');
    const cod = (await p.locator('table.cg tbody tr').evaluateAll(trs => trs.map(tr => tr.querySelector('td.cod')?.textContent))).join(' ');
    if (cod !== '1 1.1 2 2.1 3 3.1 3.2 4 4.1 5 5.1 5.2') throw new Error('códigos: ' + cod);
    await editarCrono('2.1'); await predCrono('1.1 Projeto executivo'); await salvarDlg();
    await editarCrono('3.1'); await predCrono('1.1 Projeto executivo'); await salvarDlg();
    await editarCrono('3.2'); await predCrono('3.1 Terraplenagem'); await salvarDlg();
    await editarCrono('5.1'); await predCrono('4.1 Montagem eletromecânica'); await salvarDlg();
    await editarCrono('5.2'); await predCrono('5.1 Comissionamento e partida'); await salvarDlg();
    // a montagem espera as duas: a obra civil e a fabricação (a janela de edição mostra qual delas "define o início")
    await editarCrono('4.1'); await predCrono('3.2 Fundações e estruturas'); await predCrono('2.1 Fabricação e entrega dos equipamentos');
    await p.waitForTimeout(500);
    await comTela(1440, 1500, () => foto(p.getByRole('dialog'), '14-03-editar-atividade.png'));
    await salvarDlg();
  });
  await passo('cronograma: caminho crítico, datas e folga', async () => {
    const k = (await p.locator('.estudo-kpi').filter({ has: p.locator('small', { hasText: /^Duração até a partida/ }) }).innerText()).replace(/\s/g, ' ');
    if (!k.includes('17,4 meses') || !k.includes('530 dias')) throw new Error('duração: ' + k);
    const ini = (await p.locator('.estudo-kpi').filter({ has: p.locator('small', { hasText: /^Início da operação/ }) }).innerText()).replace(/\s/g, ' ');
    if (!ini.includes('12/08/2028')) throw new Error('início da operação: ' + ini);
    const crit = (await p.locator('.estudo-kpi').filter({ has: p.locator('small', { hasText: /^Caminho crítico/ }) }).innerText()).replace(/\s/g, ' ');
    if (!crit.includes('4 atividades')) throw new Error('crítico: ' + crit);
    if ((await linhaCrono('3.1').locator('td.fl').innerText()).trim() !== '60') throw new Error('folga da terraplenagem');
    if ((await linhaCrono('2.1').locator('td.fl').innerText()).trim() !== '0') throw new Error('folga da fabricação');
  });
  await passo('cronograma: custo vindo das Áreas do Mapa e desembolso por ano', async () => {
    const custoArea = async (cod, area, pct, nomeFoto) => {
      await editarCrono(cod);
      await p.getByLabel('Custo vem de uma área do Mapa').check();
      await p.getByLabel('Área do Mapa', { exact: true }).selectOption(area);
      await p.getByLabel('Parte da Área (%)').fill(String(pct)); await p.waitForTimeout(400);
      if (nomeFoto) { await p.getByRole('dialog').getByText(/de .* =/).waitFor(); await comTela(1440, 1500, () => foto(p.getByRole('dialog'), nomeFoto)); }
      await salvarDlg();
    };
    await custoArea('2.1', '30', 70, '14-04-custo-da-area.png');
    await custoArea('3.1', '10', 100); await custoArea('3.2', '20', 100); await custoArea('4.1', '30', 30);
    await p.getByText('100% do CapEx dos Mapas ✓').waitFor();
    await p.getByText('A obra dura 17,4 meses: o estudo usa 2 anos de obra (o ano 2 é parcial).').waitFor();
    const barras = await p.locator('.cg-bval').allInnerTexts();
    if (barras.length !== 2 || !/82%/.test(barras[0]) || !/18%/.test(barras[1])) throw new Error('barras: ' + barras.join(' | '));
    await p.waitForTimeout(500);
    await comTela(1900, 1000, async () => {
      await p.locator('.cg-tabwrap, .cg-gantt').evaluateAll(els => els.forEach(e => { e.scrollLeft = 0; }));
      await p.waitForTimeout(300);
      await foto(p.locator('.cg-card'), '14-02-eap-e-gantt.png');
    });
    await foto(p.locator('.cg-kpis'), '14-05-indicadores.png');
    await foto(p.locator('.cg-duas'), '14-06-desembolso-e-ligacao.png');
  });
  await passo('cronograma: aplicar ao estudo e manter vinculado', async () => {
    await p.getByRole('button', { name: 'Aplicar a todos os estudos do projeto' }).click();
    await p.getByRole('button', { name: 'Aplicar', exact: true }).waitFor(); await p.waitForTimeout(300);
    await foto(p.locator('section.card', { has: p.getByRole('heading', { name: 'Ligação com o Modelo de Negócio' }) }), '14-07-aplicar-ao-estudo.png');
    await p.getByRole('button', { name: 'Aplicar', exact: true }).click();
    await p.locator('.cg-lig tr', { hasText: 'Estudos do projeto' }).getByText('1 vinculado').waitFor();
    await aba('Modelo de Negócio'); await p.getByRole('button', { name: 'Abrir' }).first().click();
    await p.locator('.px-cab', { hasText: 'Alternativa base' }).waitFor();
    await p.locator('.chip', { hasText: 'Horizonte 22 anos (2 obra + 20 operação)' }).waitFor();
    await aba('CapEx'); await p.getByText(/Vinculado ao Cronograma do projeto/).waitFor(); await p.waitForTimeout(500);
    await foto(p.getByText(/Vinculado ao Cronograma do projeto/).locator('xpath=ancestor-or-self::*[contains(@class,"card")][1]'), '14-08-estudo-vinculado.png');
  });

  // ================================================================ Lote 5 — decisão de investimento (capítulos 15 a 21)
  const secao = h => p.locator('section.card', { has: p.getByRole('heading', { name: h }) }).first();
  const noTopo = () => p.evaluate(() => window.scrollTo(0, 0));
  const abrirProjeto = async nome => { await irMenu('Projetos'); await p.locator('.proj-card', { hasText: nome }).getByRole('button', { name: 'Abrir projeto' }).click(); await p.getByRole('tab', { name: 'CapEx' }).waitFor(); };
  const kpiOk = async (rot, re) => { let t = ''; for (let i = 0; i < 40; i++) { t = await kpiTxt(rot).catch(() => ''); if (re.test(t)) return; await p.waitForTimeout(250); } throw new Error(`${rot}: ${t}`); };

  // ---- Capítulo 15 — Criar o estudo (premissas da "Alternativa base")
  await passo('estudo (cap. 15): abrir a Alternativa base e preencher as premissas', async () => {
    await abrirProjeto('Planta de Britagem'); await aba('Modelo de Negócio');
    await p.locator('.px-card, tr', { hasText: 'Alternativa base' }).first().waitFor(); await p.waitForTimeout(500);
    await foto(corpo(), '15-01-modelo-de-negocio.png');
    await p.getByRole('button', { name: 'Abrir' }).first().click();
    await p.locator('.px-cab', { hasText: 'Alternativa base' }).waitFor();
    await aba('Premissas'); await p.getByRole('heading', { name: 'Horizonte' }).waitFor();
    const r = p.getByLabel(/Rampa de partida/); await r.fill('70; 90'); await r.blur(); await p.waitForTimeout(800);
    await comTela(1440, 1500, async () => { await noTopo(); await p.waitForTimeout(300); await foto(p.locator('.estudo-premissas'), '15-02-premissas.png'); });
  });

  // ---- Capítulo 16 — CapEx, receitas e OpEx do estudo
  await passo('estudo (cap. 16): CapEx adicional, desembolso, receita e OpEx', async () => {
    await aba('CapEx');
    await campoEnter(p.getByLabel('CapEx adicional'), '1500000');
    const dsc = p.getByLabel('Descrição do adicional'); await dsc.fill('Licenças ambientais e terreno'); await dsc.press('Tab'); await U.assentar(p);
    await kpiOk('CapEx', /R\$ 9,7 mi/);
    await foto(secao('Mapas de Preços do projeto'), '16-01-capex-mapas-e-adicional.png');
    await foto(secao('Cronograma de desembolso'), '16-02-desembolso.png');
    await aba('Receitas');
    await inserirOpex([['Produto', 'Brita graduada'], ['Fixo / Variável', 'variavel'], ['Unid', 't'], ['Quantidade', '1200000'], ['Preço', '20'], ['Dedução', '9,25']]);
    await p.waitForTimeout(700);
    await kpiOk('OpEx anual', /R\$ 17,9 mi/); await kpiOk('VPL', /R\$ 10,7 mi/);
    await comTela(1900, 700, () => foto(p.locator('.estudo-tab').first(), '16-03-receitas.png'));
  });

  // ---- Capítulo 17 — Resultados
  await passo('estudo (cap. 17): indicadores, fluxo de caixa e fluxo ano a ano', async () => {
    await kpiOk('TIR', /23,5%/); await kpiOk('Payback', /ano 6/); await kpiOk('Índice de lucratividade', /1,23/); await kpiOk('Custo do ciclo de vida', /R\$ 374 mi/);
    await aba('Resultados'); await p.getByRole('heading', { name: 'Fluxo ano a ano' }).waitFor(); await U.assentar(p);
    await noTopo();
    await comTela(1440, 1100, async () => { await noTopo(); await p.waitForTimeout(300); await fotoUniao([p.locator('.estudo-chips'), p.locator('.estudo-kpis')], '17-01-indicadores.png'); });
    await foto(secao('Fluxo de caixa do projeto'), '17-02-fluxo-de-caixa.png');
    await comTela(1900, 1200, () => foto(secao('Fluxo ano a ano'), '17-03-fluxo-ano-a-ano.png'));
    await secao('Partida no meio do ano').getByText(/VPL R\$ 8,66 mi/).waitFor();
    await foto(secao('Partida no meio do ano'), '17-04-partida-no-meio-do-ano.png');
    await foto(secao('CapEx por ano-calendário'), '17-05-capex-por-ano-calendario.png');
  });

  // ---- Capítulo 18 — Risco e cenários (tornado e cenários; a comparação vem depois, com a segunda alternativa)
  await passo('estudo (cap. 18): tornado e cenários', async () => {
    await foto(secao('O que mais mexe no VPL'), '18-01-tornado.png');
    await aba('Risco e cenários'); await p.getByRole('heading', { name: 'Cenários' }).waitFor(); await p.waitForTimeout(500);
    await foto(secao('Cenários'), '18-02-cenarios.png');
  });

  // ---- Capítulo 19 — Incentivo fiscal, reinvestimentos e paradas (ligados para a foto e desligados depois: o resto do manual usa o estudo sem eles)
  await passo('estudo (cap. 19): incentivo fiscal sobre o IR', async () => {
    await aba('Premissas');
    await p.getByLabel('Incentivo fiscal sobre o IR', { exact: true }).check(); await p.waitForTimeout(900);
    await p.getByText(/15,25%/).first().waitFor();
    await foto(secao('Incentivo fiscal sobre o IR'), '19-01-incentivo-premissas.png');
    await kpiOk('VPL', /R\$ 13,1 mi/); await kpiOk('TIR', /26,8%/);
    await aba('Resultados'); await secao('Incentivo fiscal sobre o IR').waitFor(); await p.waitForTimeout(500);
    await foto(secao('Incentivo fiscal sobre o IR'), '19-02-incentivo-resultados.png');
    await aba('Premissas'); await p.getByLabel('Incentivo fiscal sobre o IR', { exact: true }).uncheck(); await p.waitForTimeout(800);
    await kpiOk('VPL', /R\$ 10,7 mi/);
  });
  await passo('estudo (cap. 19): reinvestimento pontual e parada recorrente', async () => {
    await aba('CapEx'); await p.getByRole('heading', { name: 'Reinvestimentos ao longo da vida' }).waitFor();
    const rein = secao('Reinvestimentos ao longo da vida');
    await rein.getByRole('button', { name: 'Pontual' }).click();
    await rein.getByLabel('Ano', { exact: true }).fill('12'); await rein.getByLabel('Descrição', { exact: true }).fill('Troca do britador primário'); await rein.getByLabel('Valor (R$)').fill('2000000');
    await rein.getByRole('button', { name: 'Adicionar', exact: true }).click(); await p.waitForTimeout(800);
    await kpiOk('VPL', /R\$ 10,2 mi/);
    await rein.getByRole('button', { name: 'Recorrente' }).click();
    await rein.getByLabel('Descrição', { exact: true }).fill('Parada geral'); await rein.getByLabel('Valor por parada (R$)').fill('600000');
    await rein.getByLabel('Primeiro ano', { exact: true }).fill('3'); await rein.getByLabel('A cada (anos)').fill('3');
    await rein.getByLabel('Primeiro ano conta a partir de').selectOption('operacao'); await rein.getByLabel('Tratamento').selectOption('capex');
    await rein.getByText(/6 paradas/).first().waitFor(); await p.waitForTimeout(400);
    await foto(rein, '19-03-reinvestimentos.png');
    await rein.getByRole('button', { name: 'Adicionar parada recorrente' }).click(); await p.waitForTimeout(800);
    await aba('Resultados'); await p.getByRole('heading', { name: /Paradas de manutenção/ }).waitFor(); await p.waitForTimeout(500);
    await foto(secao('Paradas de manutenção'), '19-04-paradas-resultados.png');
    await aba('CapEx');
    const rein2 = secao('Reinvestimentos ao longo da vida');
    await rein2.locator('tr', { hasText: 'Parada geral' }).getByRole('button', { name: 'Excluir' }).click(); await U.assentar(p);
    await rein2.locator('tr', { hasText: 'Troca do britador primário' }).getByRole('button', { name: 'Excluir' }).click(); await p.waitForTimeout(800);
    await kpiOk('VPL', /R\$ 10,7 mi/);
  });

  // ---- Capítulos 15/16/18 — a segunda alternativa ("terceirizada") e a comparação
  await passo('estudo (cap. 15 e 18): criar a Alternativa terceirizada', async () => {
    await p.getByRole('button', { name: 'Voltar ao Modelo de Negócio do projeto' }).click();
    await p.getByRole('button', { name: 'Novo estudo' }).click();
    await p.getByLabel('Nome da alternativa').fill('Alternativa terceirizada'); await p.waitForTimeout(400);
    await foto(p.getByRole('dialog'), '15-03-novo-estudo.png');
    await p.getByRole('button', { name: 'Criar estudo' }).click();
    await p.locator('.px-cab', { hasText: 'Alternativa terceirizada' }).waitFor();
    await aba('Premissas'); const r = p.getByLabel(/Rampa de partida/); await r.fill('70; 90'); await r.blur(); await p.waitForTimeout(700);
    await aba('CapEx'); await campoEnter(p.getByLabel('CapEx adicional'), '1500000');
    const dsc = p.getByLabel('Descrição do adicional'); await dsc.fill('Licenças ambientais e terreno'); await dsc.press('Tab'); await p.waitForTimeout(500);
    await aba('OpEx');
    await p.getByLabel('Usar Frota e equipamentos').uncheck(); await U.assentar(p);
    await inserirOpex([['Descrição', 'Carregamento terceirizado'], ['Unid', 'ano'], ['Quantidade', '1'], ['Preço', '4200000']]);
    await p.waitForTimeout(500);
    await foto(secao('Orçamentos de OpEx do projeto'), '16-04-opex-sem-frota.png');
    await aba('Receitas');
    await inserirOpex([['Produto', 'Brita graduada'], ['Fixo / Variável', 'variavel'], ['Unid', 't'], ['Quantidade', '1200000'], ['Preço', '20'], ['Dedução', '9,25']]);
    await U.assentar(p);
  });
  await passo('estudo (cap. 18): vincular ao cronograma e comparar as alternativas', async () => {
    await p.getByRole('button', { name: 'Voltar ao Modelo de Negócio do projeto' }).click();
    await aba('Cronograma');
    await p.getByRole('button', { name: 'Aplicar a todos os estudos do projeto' }).click();
    await p.getByRole('button', { name: 'Aplicar', exact: true }).click();
    await p.locator('.cg-lig tr', { hasText: 'Estudos do projeto' }).getByText('2 vinculados').waitFor();
    await aba('Modelo de Negócio'); await p.waitForTimeout(500);
    await foto(corpo(), '15-04-duas-alternativas.png');
    await p.getByRole('button', { name: 'Abrir' }).nth(1).click();
    await p.locator('.px-cab', { hasText: 'Alternativa terceirizada' }).waitFor();
    await kpiOk('VPL', /R\$ 8,7 mi/); await kpiOk('Índice de lucratividade', /1,00/);
    await aba('Risco e cenários'); await p.getByRole('heading', { name: 'Comparar alternativas' }).waitFor();
    await p.getByRole('columnheader', { name: 'Alternativa base' }).waitFor(); await p.waitForTimeout(500);
    await foto(secao('Comparar alternativas'), '18-03-comparar-alternativas.png');
  });

  // ---- Capítulo 20 — Carteira de Investimentos (a Planta + 3 projetos fictícios, todos começando a obra em 01/01/2027)
  const novoProjetoFicticio = async nome => {
    await irMenu('Projetos'); await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill(nome);
    await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.locator('.proj-card', { hasText: nome }).getByRole('button', { name: 'Abrir projeto' }).click(); await p.getByRole('tab', { name: 'CapEx' }).waitFor();
    await p.getByLabel('Data de partida do projeto').fill('2027-01-01');
    await p.getByRole('button', { name: 'Salvar', exact: true }).click(); await p.waitForTimeout(1200);   // o aviso "Projeto salvo." fica escondido (semAviso)
  };
  const estudoFicticio = async (nome, capex, receita) => {
    await aba('Modelo de Negócio'); await p.getByRole('button', { name: 'Novo estudo' }).click(); await p.getByLabel('Nome da alternativa').fill(nome);
    await p.getByRole('button', { name: 'Criar estudo' }).click(); await p.locator('.px-cab', { hasText: nome }).waitFor();
    await aba('CapEx'); await campoEnter(p.getByLabel('CapEx adicional'), String(capex));
    await aba('Receitas'); await inserirOpex([['Produto', 'Venda'], ['Quantidade', '1'], ['Preço', String(receita)]]); await p.waitForTimeout(500);
  };
  await passo('carteira (cap. 20): três projetos fictícios com estudos simples', async () => {
    await novoProjetoFicticio('Pátio de estocagem'); await estudoFicticio('Pátio completo', 6000000, 1900000);
    await novoProjetoFicticio('Peneiramento'); await estudoFicticio('Peneiramento enxuto', 9000000, 2900000);
    await abrirProjeto('Peneiramento'); await estudoFicticio('Peneiramento completo', 16000000, 4900000);
    await novoProjetoFicticio('Despoeiramento'); await estudoFicticio('Despoeiramento básico', 5000000, 600000);
  });
  const linhaRk = nome => p.locator('.ct-rk tbody tr', { hasText: nome });
  const orcamento = async (ano, v) => {
    const i = p.getByLabel(`Orçamento ${ano} (R$ mi)`); await i.fill(v); await i.press('Enter');
    // o campo só mostra o valor formatado (ex.: "12,0") depois que a gravação volta: espera isso, e depois a tela assentar
    const alvo = Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    for (let k = 0; k < 100 && await i.inputValue() !== alvo; k++) await p.waitForTimeout(100);
    if (await i.inputValue() !== alvo) throw new Error(`orçamento ${ano}: o campo ficou em ${await i.inputValue()} em vez de ${alvo}`);
    await U.assentar(p);
  };
  await passo('carteira (cap. 20): ranking por IL com R$ 12 mi em 2027 e R$ 8 mi em 2028', async () => {
    await irMenu('Carteira de Investimentos'); await p.getByRole('heading', { name: 'Carteira de Investimentos' }).waitFor();
    await p.locator('.ct-rk tbody tr:not(.total)').first().waitFor();
    await orcamento(2027, '12'); await orcamento(2028, '8');
    const ord = (await p.locator('.ct-rk tbody tr:not(.total) td:nth-child(2) .note').allInnerTexts()).join('|');
    if (ord !== 'Alternativa base|Alternativa terceirizada|Peneiramento enxuto|Pátio completo|Peneiramento completo|Despoeiramento básico') throw new Error('ordem: ' + ord);
    await linhaRk('Alternativa base').getByText('✓ Financiado').waitFor();
    await linhaRk('Peneiramento enxuto').getByText('✓ Financiado').waitFor();
    await linhaRk('Alternativa terceirizada').getByText('Alternativa', { exact: true }).waitFor();
    await linhaRk('Peneiramento completo').getByText('Alternativa', { exact: true }).waitFor();
    await linhaRk('Pátio completo').getByText('Sem orçamento', { exact: true }).waitFor();
    await linhaRk('Pátio completo').getByText(/estoura 2027 em R\$ 2,5 mi/).waitFor();
    await linhaRk('Despoeiramento básico').getByText('VPL negativo').waitFor();
    await p.getByText('A seleção atual é a melhor').waitFor();
    const inv = await kpiTxt('Investimento da carteira'); if (!/R\$ 18,69 mi|R\$ 18,7 mi/.test(inv)) throw new Error('investimento: ' + inv);
    const vpl = await kpiTxt('VPL da carteira'); if (!/R\$ 17,88 mi|R\$ 17,9 mi/.test(vpl)) throw new Error('VPL: ' + vpl);
    await comTela(1700, 1500, async () => { await noTopo(); await p.waitForTimeout(400); await foto(p.locator('main').first(), '20-01-carteira-orcamento-12-8.png'); });
  });
  await passo('carteira (cap. 20): orçamento de R$ 8 mi + 8 mi — "existe uma combinação melhor"', async () => {
    await orcamento(2027, '8');
    await p.getByText('Existe uma combinação melhor').waitFor();
    const sug = await p.locator('.ct-sug').innerText();
    if (!/Pátio completo/.test(sug) || !/Peneiramento enxuto/.test(sug) || !/Alternativa base/.test(sug)) throw new Error('sugestão: ' + sug.replace(/\n/g, ' | '));
    await comTela(1700, 1500, async () => { await noTopo(); await p.waitForTimeout(400); await foto(p.locator('.ct-sug'), '20-02-combinacao-melhor.png'); });
    await p.getByRole('button', { name: 'Aplicar esta combinação' }).click(); await p.waitForTimeout(800);
    await linhaRk('Peneiramento enxuto').getByText('Entra (forçado)').waitFor();
    await linhaRk('Pátio completo').getByText('Entra (forçado)').waitFor();
    await linhaRk('Alternativa base').getByText('Excluído (decisão)').waitFor();
    const vpl = await kpiTxt('VPL da carteira'); if (!/R\$ 11,86 mi|R\$ 11,9 mi/.test(vpl)) throw new Error('VPL com a combinação: ' + vpl);
    await p.getByText('A seleção atual é a melhor').waitFor();
    await comTela(1700, 1500, async () => { await noTopo(); await p.waitForTimeout(400); await foto(p.locator('.ct-rk').first(), '20-03-ranking-com-decisoes.png'); });
    await p.getByRole('button', { name: 'Voltar ao automático' }).click(); await p.waitForTimeout(800);
    await linhaRk('Alternativa base').getByText('✓ Financiado').waitFor();
  });
  await passo('carteira (cap. 20): taxa única de 12% a.a.', async () => {
    await p.getByLabel('Taxa de comparação').selectOption('unica');
    const t = p.getByLabel('Taxa única (% a.a.)'); await t.fill('12'); await t.press('Enter'); await p.waitForTimeout(700);
    await p.locator('.ct-rk thead th[title="TIR à taxa única de 12,0%"]').waitFor();
    await linhaRk('Alternativa base').getByText('7,9', { exact: true }).first().waitFor();
    await comTela(1700, 1500, async () => { await noTopo(); await p.waitForTimeout(400); await foto(p.locator('.ct-rk').first(), '20-04-taxa-unica.png'); });
    await p.getByLabel('Taxa de comparação').selectOption('cada'); await U.assentar(p);
  });

  // ---- Capítulo 21 — Exportar e apresentar (Excel do estudo e da carteira)
  await passo('exportar (cap. 21): Excel do estudo e da carteira', async () => {
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportar Excel' }).click()]);
    if (!/^Carteira_\d{4}-\d{2}-\d{2}\.xlsx$/.test(dl.suggestedFilename())) throw new Error('arquivo da carteira: ' + dl.suggestedFilename());
    const arq1 = path.join(TRAB, dl.suggestedFilename()); await dl.saveAs(arq1);
    const wb1 = new ExcelJS.Workbook(); await wb1.xlsx.readFile(arq1);
    if (wb1.worksheets.map(w => w.name).join('|') !== 'Ranking|Orçamento por ano|CapEx por ano') throw new Error('abas da carteira: ' + wb1.worksheets.map(w => w.name).join('|'));
    await p.getByRole('button', { name: 'Abrir Alternativa base', exact: true }).click();
    await p.locator('.px-cab', { hasText: 'Alternativa base' }).waitFor();
    await aba('Relatório'); await p.getByRole('heading', { name: 'Relatório de viabilidade' }).waitFor(); await p.waitForTimeout(400);
    await foto(secao('Relatório de viabilidade'), '21-01-relatorio.png');
    const [d2] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportar Excel' }).click()]);
    if (d2.suggestedFilename() !== 'Viabilidade_Alternativa base.xlsx') throw new Error('arquivo do estudo: ' + d2.suggestedFilename());
    const arq2 = path.join(TRAB, d2.suggestedFilename()); await d2.saveAs(arq2);
    const wb2 = new ExcelJS.Workbook(); await wb2.xlsx.readFile(arq2);
    const abas = wb2.worksheets.map(w => w.name).join('|'); console.log('  abas do estudo:', abas);
    if (abas !== 'Resumo|Premissas|CapEx|OpEx|Receitas|Fluxo de caixa|Sensibilidade') throw new Error('abas do estudo: ' + abas);
  });

  // ---- Capítulo 3 (complemento) — Acesso por projeto: precisa de dois projetos, por isso vem depois dos capítulos que os criam
  const convidada = `ana.${Date.now()}@exemplo.com.br`, EX3 = 'ana.lima@exemplo.com.br';
  const limpa3 = () => limpa2().then(() => p.evaluate(([r, ex]) => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) if (n.nodeValue.includes(r)) n.nodeValue = n.nodeValue.split(r).join(ex);
    document.querySelectorAll('input').forEach(i => { if (i.value === r) i.value = ex; });
  }, [convidada, EX3]));
  await passo('acesso por projeto (cap. 3): um segundo projeto para escolher', async () => {
    await irMenu('Projetos');
    await p.getByRole('button', { name: /Siderúrgica Exemplo/ }).first().click();
    await p.getByRole('button', { name: 'Novo projeto' }).click();
    await p.getByPlaceholder('Nome do projeto').fill('Moinho de Bolas');
    await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Moinho de Bolas' }).waitFor();
  });
  await passo('acesso por projeto (cap. 3): convite escolhendo o projeto e o papel', async () => {
    await irMenu('Equipe'); await p.getByText('Projetos que esta pessoa poderá acessar').waitFor();
    await p.getByPlaceholder('e-mail da pessoa').fill(convidada);
    await p.locator('.card.row select').selectOption({ label: 'Somente leitura' });
    await p.getByLabel('Papel em Planta de Britagem').selectOption('orcamentista');
    await limpa3(); await p.waitForTimeout(300);
    await foto(p.locator('div.card', { has: p.getByText('Projetos que esta pessoa poderá acessar', { exact: true }) }).first(), '03-04-acesso-no-convite.png');
    await p.getByRole('button', { name: 'Convidar' }).click();
    await p.getByText('convite pendente').nth(1).waitFor(); await U.assentar(p);
    await limpa3(); await foto(p.locator('div.card', { has: p.locator('table.t') }).last(), '03-05-equipe-com-acesso.png');
  });
  await passo('acesso por projeto (cap. 3): Gerenciar acesso', async () => {
    await p.locator('tr', { hasText: EX3 }).getByRole('button', { name: 'Gerenciar acesso' }).click();
    await p.getByRole('dialog').waitFor(); await p.waitForTimeout(400);
    await limpa3(); await foto(p.getByRole('dialog'), '03-06-gerenciar-acesso.png');
  });

  await p.setViewportSize({ width: 1280, height: 800 });
  await b.close();
  console.log('Imagens em', IMG);
})();
