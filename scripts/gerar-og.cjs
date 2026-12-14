// Gera public/og-fcapex.jpg (imagem de compartilhamento, 1200x630) a partir de docs/marca/og-fcapex.html.
// Uso: node scripts/gerar-og.cjs   (precisa de Playwright com Chromium)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
  await p.goto('file://' + path.resolve(__dirname, '../docs/marca/og-fcapex.html'));
  await p.waitForLoadState('load');
  await p.waitForFunction(() => [...document.images].every(i => i.complete));
  await p.screenshot({ path: path.resolve(__dirname, '../public/og-fcapex.jpg'), type: 'jpeg', quality: 88, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  await b.close();
})();
