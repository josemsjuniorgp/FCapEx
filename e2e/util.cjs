// Atalhos de navegação dos roteiros: o projeto tem abas (CapEx, BDI, Parâmetros, Maturidade…).
const nav = p => p.getByRole('navigation', { name: 'Navegação' });
/** Garante que está dentro do primeiro projeto (abre pela lista de Projetos se preciso). */
async function projeto(p) {
  if (!/\/projeto\//.test(p.url())) {
    await nav(p).getByRole('link', { name: 'Projetos', exact: true }).click();
    await p.getByRole('button', { name: 'Abrir projeto' }).first().click();
    await p.getByRole('tab', { name: 'CapEx' }).waitFor();
  }
}
/** Abre uma aba do projeto (CapEx, OpEx, BDI, Parâmetros, Maturidade, Modelo de Negócio…). */
async function aba(p, nome) {
  await projeto(p);
  await p.getByRole('tab', { name: nome, exact: true }).click();
}
/** Abre a aba CapEx (Mapas de Preços do projeto). */
async function capex(p) {
  await aba(p, 'CapEx');
  await p.getByRole('heading', { name: 'Mapas de Preços (CapEx)' }).waitFor();
}

/**
 * Espera estável no lugar de "esperar N ms": aguarda não haver requisição em andamento (gravações no banco) e a tela redesenhar.
 * Precisa de monitorar(p) uma vez, logo depois de criar a página (para contar as requisições desde o começo).
 */
const emAndamento = new WeakMap();
const ABANDONADA_MS = 5000;   // requisição aberta há mais que isso (o navegador a abandonou ao trocar de página, por exemplo) não conta
function monitorar(p) {
  if (emAndamento.has(p)) return;
  const abertas = new Map(); emAndamento.set(p, abertas);   // requisição -> quando começou
  p.on('request', r => abertas.set(r, Date.now()));
  p.on('requestfinished', r => abertas.delete(r));
  p.on('requestfailed', r => abertas.delete(r));
}
async function assentar(p, quietoMs = 250, limiteMs = 15000) {
  const abertas = emAndamento.get(p);
  if (!abertas) throw new Error('assentar: chame monitorar(p) logo depois de criar a página');
  const frames = () => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const fim = Date.now() + limiteMs;
  let quietoDesde = null;
  while (Date.now() < fim) {
    // só conta o que é do app: ignora conexões longas (websocket não passa por aqui) e a página de teste de impressão/blob
    const agora = Date.now();
    const pendentes = [...abertas].filter(([r, desde]) => !/^(blob|data):/.test(r.url()) && agora - desde < ABANDONADA_MS);
    if (pendentes.length === 0) {
      quietoDesde ??= Date.now();
      if (Date.now() - quietoDesde >= quietoMs) { await frames(); return; }
    } else quietoDesde = null;
    await p.waitForTimeout(50);
  }
  throw new Error('assentar: a página não ficou parada em ' + limiteMs + ' ms (requisições pendentes: ' + [...abertas.keys()].map(r => r.url().slice(0, 80)).join(', ') + ')');
}
module.exports = { nav, projeto, aba, capex, monitorar, assentar };
