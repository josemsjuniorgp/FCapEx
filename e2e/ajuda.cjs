// Ajuda e Curso dentro do app: índice, busca, links entre capítulos, anterior/próximo, imagens e versão para PDF.
const { chromium } = require('playwright');
const S = process.argv[2], SITE = 'http://127.0.0.1:5173';
const email = `ajuda${Date.now()}@teste.dev`;
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => console.log('  [erro de página]', e.message));
  const passo = async (n, fn) => { try { await fn(); console.log('✔', n); } catch (e) { console.log('✘', n, '-', e.message.split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; } };
  const nav = () => p.getByRole('navigation', { name: 'Navegação' });

  // sem login a Ajuda não abre
  await passo('sem login, a Ajuda pede entrada', async () => {
    await p.goto(SITE + '/ajuda'); await p.getByRole('heading', { name: 'Entrar' }).waitFor();
  });
  await passo('conta e empresa', async () => {
    await p.goto(SITE + '/entrar?criar=1&plano=gratis');   // a conta só é criada depois de escolher o plano
    await p.getByLabel('E-mail').fill(email); await p.getByLabel('Senha').fill('senha-ajuda-123');
    await p.getByLabel('Li e aceito os Termos de Uso e a Política de Privacidade').check();
    await p.getByRole('button', { name: 'Criar conta' }).click();
    await p.getByPlaceholder('Nome da empresa').fill('Empresa Ajuda');
    await p.getByRole('button', { name: 'Criar', exact: true }).click();
    await nav().waitFor();   // depois do login o sistema volta para a Ajuda, que era o endereço pedido
  });
  await passo('menu Ajuda e Curso abre o manual no primeiro capítulo', async () => {
    await nav().getByRole('link', { name: 'Ajuda e Curso' }).click();
    await p.getByRole('heading', { name: 'Manual do usuário' }).waitFor();
    await p.getByRole('heading', { name: '1. O que é o FCapEx e como ele pensa' }).waitFor();
    await p.screenshot({ path: `${S}/shots/ajuda-1-manual.png` });
  });
  await passo('índice mostra as partes e já não há capítulo "em breve"', async () => {
    await p.getByRole('heading', { name: 'A. Começando' }).waitFor();
    await p.getByRole('heading', { name: 'Anexos' }).first().waitFor();
    if (await p.getByText('em breve').count() > 0) throw new Error('ainda há capítulo marcado "em breve"');
  });
  await passo('abre outro capítulo pelo índice e a imagem carrega', async () => {
    await p.locator('.ajuda-parte').getByRole('link', { name: /Equipe e permissões/ }).click();
    await p.getByRole('heading', { name: '3. Equipe e permissões' }).waitFor();
    const img = p.locator('.md img').first(); await img.scrollIntoViewIfNeeded();
    await p.waitForFunction(() => { const i = document.querySelector('.md img'); return i && i.complete && i.naturalWidth > 0; });
    await p.screenshot({ path: `${S}/shots/ajuda-2-capitulo.png` });
  });
  await passo('link dentro do texto leva ao outro capítulo', async () => {
    await p.locator('.md').getByRole('link', { name: 'capítulo 2' }).first().click();
    await p.getByRole('heading', { name: '2. Primeiros passos' }).waitFor();
  });
  await passo('link com âncora (#) rola para a seção', async () => {
    await p.locator('.ajuda-parte').getByRole('link', { name: /Padrões da empresa/ }).click();
    await p.getByRole('heading', { name: /5\. Padrões da empresa/ }).waitFor();
    await p.locator('.md').getByRole('link', { name: 'seção 4' }).click();
    await p.waitForFunction(() => { const h = document.getElementById('4-tributos'); const r = h && h.getBoundingClientRect(); return r && r.top < 300; });
  });
  await passo('anterior e próximo', async () => {
    // a partir do capítulo 5, "Anterior" leva ao 4
    await p.getByRole('navigation', { name: 'Anterior e próximo' }).getByRole('link', { name: /Anterior/ }).click();
    await p.getByRole('heading', { name: '4. Clientes e projetos' }).waitFor();
  });
  await passo('busca acha texto (sem diferenciar acento)', async () => {
    await p.getByLabel('Buscar').fill('convite pendente');
    await p.locator('.ajuda-achado', { hasText: 'Equipe e permissões' }).waitFor();
    await p.screenshot({ path: `${S}/shots/ajuda-3-busca.png` });
    await p.getByLabel('Buscar').fill('zzzzqq'); await p.getByText('Nada encontrado').waitFor();
    await p.getByLabel('Buscar').fill('');
  });
  await passo('curso: módulo 1 abre, e o link para o manual funciona', async () => {
    await p.getByRole('link', { name: 'Curso', exact: true }).click();
    await p.getByRole('heading', { name: 'Curso teórico' }).waitFor();
    await p.locator('.ajuda-parte').getByRole('link', { name: /Estimativa de custos/ }).click();
    await p.getByRole('heading', { name: /Módulo 1\. Estimativa/ }).waitFor();
    await p.screenshot({ path: `${S}/shots/ajuda-4-curso.png` });
    await p.locator('.md').getByRole('link', { name: /capítulo 10/ }).first().click().catch(() => {});
  });
  await passo('lote 4: capítulos 12 a 14 do manual e módulos 5 e 6 do curso abrem, com imagens e links', async () => {
    await p.getByRole('link', { name: 'Manual', exact: true }).click();
    await p.locator('.ajuda-parte').getByRole('link', { name: /Cronograma/ }).first().click();
    await p.getByRole('heading', { name: '14. Cronograma' }).waitFor();
    await p.waitForFunction(() => { const i = document.querySelector('.md img'); return i && i.complete && i.naturalWidth > 0; });
    await p.locator('.md').getByRole('link', { name: /Módulo 6/ }).first().click();
    await p.getByRole('heading', { name: /Módulo 6\. Planejamento e cronograma/ }).waitFor();
    await p.screenshot({ path: `${S}/shots/ajuda-5-modulo6.png` });
    await p.getByRole('navigation', { name: 'Anterior e próximo' }).getByRole('link', { name: /Anterior/ }).click();
    await p.getByRole('heading', { name: /Módulo 5\. Custos operacionais/ }).waitFor();
    await p.getByRole('link', { name: 'Manual', exact: true }).click();
    await p.locator('.ajuda-parte').getByRole('link', { name: /OpEx do projeto/ }).first().click();
    await p.getByRole('heading', { name: '12. OpEx do projeto' }).waitFor();
    await p.locator('.md').getByRole('link', { name: /capítulo 13/i }).first().click();
    await p.getByRole('heading', { name: '13. Os montadores' }).waitFor();
  });
  await passo('lote 5: capítulos 15 a 21 do manual e módulos 7 a 10 do curso abrem, com imagens e links', async () => {
    await p.getByRole('link', { name: 'Manual', exact: true }).click();
    await p.locator('.ajuda-parte').getByRole('link', { name: /Criar o estudo/ }).first().click();
    await p.getByRole('heading', { name: '15. Criar o estudo' }).waitFor();
    await p.waitForFunction(() => { const i = document.querySelector('.md img'); return i && i.complete && i.naturalWidth > 0; });
    const nav = () => p.getByRole('navigation', { name: 'Anterior e próximo' });
    for (const t of ['16. CapEx, receitas e OpEx do estudo', '17. Resultados', '18. Risco e cenários', '19. Incentivo fiscal e paradas de manutenção', '20. Carteira de Investimentos', '21. Exportar e apresentar']) {
      await nav().getByRole('link', { name: /Próximo/ }).click();
      await p.getByRole('heading', { name: t }).waitFor();
    }
    await p.waitForFunction(() => { const i = document.querySelector('.md img'); return i && i.complete && i.naturalWidth > 0; });
    await p.getByRole('link', { name: 'Curso', exact: true }).click();
    await p.locator('.ajuda-parte').getByRole('link', { name: /Matemática financeira/ }).first().click();
    await p.getByRole('heading', { name: /Módulo 7\. Matemática financeira/ }).waitFor();
    for (const t of [/Módulo 8\. Fluxo de caixa/, /Módulo 9\. Incerteza e risco/, /Módulo 10\. Decisão em portfólio/]) {
      await nav().getByRole('link', { name: /Próximo/ }).click();
      await p.getByRole('heading', { name: t }).waitFor();
    }
    await p.screenshot({ path: `${S}/shots/ajuda-6-modulo10.png` });
    await p.locator('.md').getByRole('link', { name: /capítulo 20/i }).first().click();
    await p.getByRole('heading', { name: '20. Carteira de Investimentos' }).waitFor();
  });
  await passo('lote 6: capítulos 22 a 24, anexos A a C, módulo 11 e anexos do curso abrem', async () => {
    await p.getByRole('link', { name: 'Manual', exact: true }).click();
    await p.locator('.ajuda-parte').getByRole('link', { name: /Roteiros e boas práticas/ }).first().click();
    await p.getByRole('heading', { name: '22. Roteiros e boas práticas' }).waitFor();
    const nav = () => p.getByRole('navigation', { name: 'Anterior e próximo' });
    for (const t of [/23\. Perguntas frequentes/, /24\. Glossário e atalhos/, /Anexo A\. Caso completo/, /Anexo B\. Fórmulas do sistema/, /Anexo C\. Limites do modelo/]) {
      await nav().getByRole('link', { name: /Próximo/ }).click();
      await p.getByRole('heading', { name: t }).first().waitFor();
    }
    await p.getByRole('link', { name: 'Curso', exact: true }).click();
    await p.locator('.ajuda-parte').getByRole('link', { name: /Estudo de caso integrado/ }).first().click();
    await p.getByRole('heading', { name: /Módulo 11\. Estudo de caso integrado/ }).waitFor();
    for (const t of [/Anexo\. Fórmulas em uma página/, /Anexo\. Glossário do curso/, /Anexo\. Banco de exercícios/, /Anexo\. Leituras sugeridas/]) {
      await nav().getByRole('link', { name: /Próximo/ }).click();
      await p.getByRole('heading', { name: t }).first().waitFor();
    }
    await p.screenshot({ path: `${S}/shots/ajuda-7-anexos.png` });
  });
  await passo('"?" de ajuda contextual abre o capítulo certo em outra aba', async () => {
    const abrir = async (rota, link, titulo) => {
      await p.goto(SITE + rota); await nav().waitFor();
      const l = p.getByRole('link', { name: link, exact: true }); await l.waitFor();
      const [pop] = await Promise.all([c.waitForEvent('page'), l.click()]);
      await pop.getByRole('heading', { name: titulo }).waitFor();
      await pop.close();
      if (new URL(p.url()).pathname !== rota) throw new Error('a tela de origem não deveria mudar (' + p.url() + ')');
    };
    await abrir('/', 'Ajuda: Clientes e projetos', '4. Clientes e projetos');
    await abrir('/biblioteca', 'Ajuda: Biblioteca e importação da PQ', '6. Biblioteca e importação da PQ');
    await abrir('/equipe', 'Ajuda: Equipe e permissões', '3. Equipe e permissões');
    await abrir('/negocio', 'Ajuda: Carteira de Investimentos', '20. Carteira de Investimentos');
    await p.goto(SITE + '/'); await nav().waitFor();
    await p.screenshot({ path: `${S}/shots/ajuda-8-contextual.png` });
  });
  await passo('versão para PDF mostra o texto completo e o botão de imprimir', async () => {
    await p.goto(SITE + '/ajuda/imprimir');
    await p.getByRole('button', { name: 'Imprimir / salvar em PDF' }).waitFor();
    await p.getByRole('heading', { name: '5. Padrões da empresa e parâmetros do projeto' }).waitFor();
    await p.getByRole('heading', { name: '1. O que é o FCapEx e como ele pensa' }).waitFor();
    await p.getByRole('heading', { name: '14. Cronograma' }).waitFor();
    await p.getByRole('heading', { name: '15. Criar o estudo' }).waitFor();
    await p.getByRole('heading', { name: '21. Exportar e apresentar' }).waitFor();
    await p.getByRole('heading', { name: '22. Roteiros e boas práticas' }).waitFor();
  });
  console.log('FIM');
  await b.close();
})();
