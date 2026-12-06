// Cronograma do projeto: EAP, dependências término → início, caminho crítico, custo vindo de Áreas de um Mapa,
// desembolso por ano de obra e ligação com o estudo do Modelo de Negócio (aplicar, vincular, desvincular).
const { chromium } = require('playwright');
const U = require('./util.cjs');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1700, height: 1000 }, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('pageerror', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); console.log((await p.locator('body').innerText().catch(() => '')).slice(0, 900)); await p.screenshot({ path: `${S}/shots/erro.png` }); process.exit(1); } };
  const kpi = async rot => (await p.locator('.estudo-kpi').filter({ has: p.locator('small', { hasText: new RegExp('^' + rot) }) }).locator('b, .kpi-sub').allInnerTexts()).join(' | ').replace(/\s/g, ' ');
  const linhas = () => p.locator('table.cg tbody tr');
  const nomes = async () => linhas().evaluateAll(trs => trs.map(tr => tr.querySelector('td.nome input')?.value ?? ''));
  const linhaDe = cod => linhas().filter({ has: p.locator('td.cod', { hasText: new RegExp('^' + cod.replace('.', '\\.') + '$') }) });
  const selecionar = async cod => { await linhaDe(cod).locator('td.cod').click(); };
  const nomear = async (nome, dur) => {
    const sel = p.locator('table.cg tbody tr.sel');
    const n = sel.locator('td.nome input'); await n.fill(nome); await n.press('Enter'); await p.waitForTimeout(250);
    if (dur) { const d = sel.locator('td.in-c input[aria-label="Duração em dias"]'); await d.fill(String(dur)); await d.press('Enter'); await p.waitForTimeout(250); }
  };
  const novaLinha = async (rot, nome, dur) => {
    const antes = await linhas().count();
    await p.getByRole('button', { name: rot, exact: true }).click();
    for (let i = 0; i < 30 && await linhas().count() === antes; i++) await p.waitForTimeout(100);
    await nomear(nome, dur);
  };
  const editar = async cod => { await linhaDe(cod).getByRole('button', { name: /^Editar/ }).click(); await p.getByRole('dialog').waitFor(); };
  const predecessora = async (rotulo, defasagem) => {
    await p.getByRole('button', { name: '+ Predecessora' }).click();
    const sels = p.getByRole('dialog').locator('select[aria-label="Atividade anterior"]');
    const s = sels.last(); await s.selectOption({ label: rotulo });
    if (defasagem) { const d = p.getByRole('dialog').locator('input[aria-label="Defasagem em dias"]').last(); await d.fill(String(defasagem)); }
  };
  const salvarDialogo = async () => { await p.getByRole('dialog').getByRole('button', { name: 'Salvar', exact: true }).click(); await p.getByRole('dialog').waitFor({ state: 'detached' }); await p.waitForTimeout(300); };

  await passo('conta, empresa, cliente, projeto e um Mapa com duas Áreas', async () => {
    await p.goto(SITE + '/entrar');
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');   // a conta só é criada depois de escolher o plano
    await p.getByLabel('E-mail').fill(`cro${Date.now()}@teste.dev`); await p.getByLabel('Senha').fill('senha-teste-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Cronograma'); await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await p.getByRole('button', { name: '+ Novo cliente' }).click(); await p.getByPlaceholder('Nome do cliente').fill('Cliente C'); await p.getByRole('button', { name: 'Criar cliente' }).click();
    await p.getByRole('button', { name: 'Novo projeto' }).click(); await p.getByPlaceholder('Nome do projeto').fill('Planta Nova'); await p.getByRole('button', { name: 'Criar projeto' }).click();
    await p.getByRole('heading', { name: 'Planta Nova' }).waitFor();
    await U.capex(p); await p.getByRole('button', { name: 'Novo Mapa de Preços' }).click();
    await p.getByPlaceholder('Ex.: A1-1000-G-PB-0001').fill('PX-CRO-01'); await p.getByPlaceholder('Ex.: Estimativa classe 3').fill('Mapa do cronograma');
    await p.getByRole('button', { name: 'Criar Mapa' }).click(); await p.locator('.px-cab', { hasText: 'PX-CRO-01' }).waitFor();
    for (let i = 0; i < 2; i++) { await p.getByRole('button', { name: 'Inserir item' }).click(); await p.locator('table.grid tbody tr').nth(i).waitFor(); }
    const cab = (await p.locator('table.grid thead tr.h th').allInnerTexts()).map(x => x.replace(/fx$/, '').trim());
    const td = (h, l) => l.locator('td').nth(cab.indexOf(h));
    const trs = p.locator('table.grid tbody tr');
    const preencher = async (l, area, desc, preco) => {
      const escrever = async (h, v) => { const i = td(h, l).locator('input, textarea'); await i.fill(v); await i.press('Enter'); await p.waitForTimeout(250); };
      await escrever('Área', area); await escrever('Descrição', desc); await escrever('Quantidade', '1');
      for (const [h, v] of [['Tipo de Trabalho', 'M'], ['Natureza', 'N'], ['Moeda', 'BRL']]) { await td(h, l).locator('select').selectOption(v); await p.waitForTimeout(250); }
      await escrever('Preço unit.', preco);
      await l.getByText('OK', { exact: true }).waitFor();
    };
    await preencher(trs.nth(0), 'Obras civis', 'Concreto', '1000');
    await preencher(trs.nth(1), 'Montagem', 'Estrutura metálica', '3000');
  });
  await passo('data de partida do projeto', async () => {
    await U.aba(p, 'Cronograma');
    await p.getByText('Começar com uma EAP inicial').waitFor();
    await p.getByRole('button', { name: 'Começar com uma EAP inicial' }).click();
    await linhaDe('5').waitFor();
    const abas = (await nomes()).join('|');
    if (abas !== 'Engenharia|Suprimentos|Obras civis|Montagem|Comissionamento') throw new Error('EAP inicial: ' + abas);
    const d = p.getByLabel('Data de partida'); await d.fill('2027-03-01'); await d.blur(); await p.getByText('Data de partida salva.').waitFor();
  });
  await passo('monta a EAP: atividades dentro dos pacotes e um marco', async () => {
    await selecionar('1'); await novaLinha('+ Atividade', 'Projeto básico', 60); await novaLinha('+ Atividade', 'Projeto executivo', 90);
    await selecionar('2'); await novaLinha('+ Atividade', 'Fabricação', 200);
    await selecionar('3'); await novaLinha('+ Atividade', 'Fundações', 75); await novaLinha('+ Atividade', 'Estruturas', 120);
    await selecionar('4'); await novaLinha('+ Atividade', 'Montagem eletromecânica', 150);
    await selecionar('5'); await novaLinha('+ Marco', 'Início da operação');
    const n = (await nomes()).join('|');
    if (n !== 'Engenharia|Projeto básico|Projeto executivo|Suprimentos|Fabricação|Obras civis|Fundações|Estruturas|Montagem|Montagem eletromecânica|Comissionamento|Início da operação') throw new Error('ordem: ' + n);
    const cod = (await linhas().evaluateAll(trs => trs.map(tr => tr.querySelector('td.cod')?.textContent))).join(' ');
    if (cod !== '1 1.1 1.2 2 2.1 3 3.1 3.2 4 4.1 5 5.1') throw new Error('códigos: ' + cod);
  });
  await passo('dependências término → início (com bloqueio de ciclo)', async () => {
    await editar('1.2'); await predecessora('1.1 Projeto básico'); await salvarDialogo();
    await editar('2.1'); await predecessora('1.1 Projeto básico'); await salvarDialogo();
    await editar('3.1'); await predecessora('1.2 Projeto executivo'); await salvarDialogo();
    await editar('3.2'); await predecessora('3.1 Fundações'); await salvarDialogo();
    await editar('4.1'); await predecessora('3.2 Estruturas'); await predecessora('2.1 Fabricação'); await salvarDialogo();
    await editar('5.1'); await predecessora('4.1 Montagem eletromecânica'); await salvarDialogo();
    // a primeira atividade é anterior a todas: nada pode virar predecessora dela (fecharia um círculo)
    await editar('1.1');
    if (!(await p.getByRole('button', { name: '+ Predecessora' }).isDisabled())) throw new Error('deveria bloquear o ciclo');
    await p.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
    const pred = (await linhas().evaluateAll(trs => trs.map(tr => tr.querySelector('td.pred')?.textContent))).join('|');
    if (!/3\.2, 2\.1|2\.1, 3\.2/.test(pred)) throw new Error('predecessoras: ' + pred);   // a ordem das duas predecessoras do 4.1 vem do banco e pode variar
  });
  await passo('caminho crítico, datas e folga (calculados)', async () => {
    // 1.1: 0–60, 1.2: 60–150, 3.1: 150–225, 3.2: 225–345, 4.1: 345–495; Fabricação 60–260 (folga 85); total 495 dias
    const k = await kpi('Duração até a partida'); if (!k.includes('16,3 meses') || !k.includes('495 dias')) throw new Error('duração: ' + k);
    const fim = new Date(Date.UTC(2027, 2, 1) + 495 * 86400000).toISOString().slice(0, 10).split('-').reverse().join('/');
    const ini = await kpi('Início da operação'); if (!ini.includes(fim)) throw new Error(`início da operação ${ini} (esperado ${fim})`);
    const crit = await kpi('Caminho crítico'); if (!crit.includes('5 atividades')) throw new Error('crítico: ' + crit);
    const folga = (await linhaDe('2.1').locator('td.fl').innerText()).trim(); if (folga !== '85') throw new Error('folga da fabricação: ' + folga);
    const fl0 = (await linhaDe('3.1').locator('td.fl').innerText()).trim(); if (fl0 !== '0') throw new Error('folga das fundações: ' + fl0);
    const ini31 = (await linhaDe('3.1').locator('td.n').nth(1).innerText()).trim(); if (ini31 !== '29/07/27') throw new Error('início das fundações: ' + ini31);
    await p.locator('.cg-card').screenshot({ path: `${S}/shots/80-cronograma-gantt.png` });
  });
  await passo('custo vindo de Áreas do Mapa fecha 100% do CapEx e gera o desembolso por ano', async () => {
    const area = async (cod, nomeArea, pct) => {
      await editar(cod);
      await p.getByLabel('Custo vem de uma área do Mapa').check();
      await p.getByLabel('Área do Mapa', { exact: true }).selectOption(nomeArea);
      const q = p.getByLabel('Parte da Área (%)'); await q.fill(String(pct));
      await salvarDialogo();
    };
    await area('3.1', 'Obras civis', 60); await area('3.2', 'Obras civis', 40); await area('4.1', 'Montagem', 100);
    await p.getByText('100% do CapEx dos Mapas ✓').waitFor();
    await p.getByText('A obra dura 16,3 meses: o estudo usa 2 anos de obra (o ano 2 é parcial).').waitFor();
    const barras = await p.locator('.cg-blab').allInnerTexts(); if (barras.length !== 2) throw new Error('barras: ' + barras.join('|'));
    await p.getByText(/ligação com o Modelo de Negócio/i).waitFor();
    const lig = await p.locator('.cg-lig').innerText(); if (!/Anos de obra\s*2/.test(lig)) throw new Error('ligação: ' + lig);
    await p.screenshot({ path: `${S}/shots/81-cronograma-desembolso.png`, fullPage: true });
  });
  await passo('mover e mudar de nível', async () => {
    await selecionar('3.2'); await p.getByRole('button', { name: 'Mover para cima' }).click(); await p.waitForTimeout(500);
    let n = (await nomes()).join('|'); if (!n.includes('Obras civis|Estruturas|Fundações|Montagem')) throw new Error('mover para cima: ' + n);
    await p.getByRole('button', { name: 'Mover para baixo' }).click(); await p.waitForTimeout(500);
    n = (await nomes()).join('|'); if (!n.includes('Obras civis|Fundações|Estruturas|Montagem')) throw new Error('mover para baixo: ' + n);
    await selecionar('5.1'); await p.getByRole('button', { name: /Subir nível/ }).click(); await p.waitForTimeout(500);
    const cod = (await linhas().evaluateAll(trs => trs.map(tr => tr.querySelector('td.cod')?.textContent))).join(' ');
    if (!cod.endsWith('5 6')) throw new Error('subir nível: ' + cod);
    await p.getByRole('button', { name: /Descer nível/ }).click(); await p.waitForTimeout(500);
    const cod2 = (await linhas().evaluateAll(trs => trs.map(tr => tr.querySelector('td.cod')?.textContent))).join(' ');
    if (!cod2.endsWith('5 5.1')) throw new Error('descer nível: ' + cod2);
  });
  await passo('recolher e expandir um pacote', async () => {
    const antes = await linhas().count();
    await linhaDe('3').locator('.ico').click(); await p.waitForTimeout(300);
    if (await linhas().count() !== antes - 2) throw new Error('recolher: ' + await linhas().count());
    await linhaDe('3').locator('.ico').click(); await p.waitForTimeout(300);
    if (await linhas().count() !== antes) throw new Error('expandir');
  });
  await passo('estudo do Modelo de Negócio: aplicar o cronograma e manter vinculado', async () => {
    await p.getByRole('tab', { name: 'Modelo de Negócio' }).click();
    await p.getByRole('button', { name: 'Novo estudo' }).click(); await p.getByLabel('Nome da alternativa').fill('Alternativa C');
    await p.getByRole('button', { name: 'Criar estudo' }).click(); await p.locator('.px-cab', { hasText: 'Alternativa C' }).waitFor();
    await U.aba(p, 'Cronograma');
    await p.getByRole('button', { name: 'Aplicar a todos os estudos do projeto' }).click();
    await p.getByRole('button', { name: 'Aplicar', exact: true }).click(); await p.getByText('Aplicado ao estudo.').waitFor();
    await p.locator('.cg-lig tr', { hasText: 'Estudos do projeto' }).getByText('1 vinculado').waitFor();
    await p.getByRole('tab', { name: 'Modelo de Negócio' }).click(); await p.getByRole('button', { name: 'Abrir' }).first().click();
    await p.locator('.px-cab', { hasText: 'Alternativa C' }).waitFor();
    await p.locator('.chip', { hasText: 'Horizonte 22 anos (2 obra + 20 operação)' }).waitFor();
    await p.getByRole('tab', { name: 'CapEx' }).click(); await p.getByText(/Vinculado ao Cronograma do projeto/).waitFor();
    if (!(await p.locator('input[aria-label^="Ano 1 ("]').isDisabled())) throw new Error('desembolso deveria estar travado');
    const v = await p.locator('input[aria-label^="Ano 1 ("]').inputValue(); if (!/^\d+%?$/.test(v.replace(',', '')) ) throw new Error('ano 1: ' + v);
    await p.getByRole('tab', { name: 'Premissas' }).click(); await p.getByText(/vêm do Cronograma do projeto/).waitFor();
  });
  await passo('mudar o cronograma muda o estudo; desvincular devolve a digitação', async () => {
    await p.getByRole('tab', { name: 'CapEx' }).click();
    const antes = await p.locator('input[aria-label^="Ano 1 ("]').inputValue();
    await U.aba(p, 'Cronograma');
    await editar('4.1'); const d = p.getByLabel('Duração em dias da atividade'); await d.fill('300'); await salvarDialogo();   // a montagem fica mais longa: 345–645
    await p.getByText('A obra dura 21,2 meses').waitFor();
    await p.getByRole('tab', { name: 'Modelo de Negócio' }).click(); await p.getByRole('button', { name: 'Abrir' }).first().click();
    await p.locator('.px-cab', { hasText: 'Alternativa C' }).waitFor();
    await p.getByRole('tab', { name: 'CapEx' }).click(); await p.getByText(/Vinculado ao Cronograma/).waitFor();
    const depois = await p.locator('input[aria-label^="Ano 1 ("]').inputValue();
    if (antes === depois) throw new Error('desembolso do ano 1 não mudou: ' + depois);
    await p.getByRole('button', { name: 'Desvincular e digitar à mão' }).click(); await p.waitForTimeout(500);
    if (await p.locator('input[aria-label^="Ano 1 ("]').isDisabled()) throw new Error('deveria liberar a digitação');
    if (await p.locator('input[aria-label^="Ano 1 ("]').inputValue() !== depois) throw new Error('valores deveriam ficar como estavam');
  });
  await passo('excluir uma atividade e um pacote com tudo dentro', async () => {
    await U.aba(p, 'Cronograma');
    await editar('2.1'); await p.getByRole('button', { name: 'Excluir atividade' }).click(); await p.getByRole('button', { name: 'Excluir', exact: true }).click();
    await p.waitForTimeout(400);
    if ((await nomes()).includes('Fabricação')) throw new Error('atividade não saiu');
    const pred = await linhaDe('4.1').locator('td.pred').innerText(); if (pred.includes('2.1')) throw new Error('dependência da excluída deveria sair: ' + pred);
    await editar('3'); await p.getByRole('button', { name: 'Excluir pacote' }).click(); await p.getByRole('button', { name: 'Excluir', exact: true }).click(); await p.waitForTimeout(400);
    const n = (await nomes()).join('|'); if (n.includes('Obras civis') || n.includes('Fundações')) throw new Error('pacote não saiu: ' + n);
  });
  await passo('Visão geral resume o cronograma', async () => {
    await p.getByRole('tab', { name: 'Visão geral' }).click();
    await p.locator('tr', { hasText: 'Cronograma — EAP' }).getByText(/atividades?/).first().waitFor();
    await p.locator('tr', { hasText: 'Cronograma — EAP' }).getByText(/meses até a partida/).waitFor();
  });
  await b.close();
})();
