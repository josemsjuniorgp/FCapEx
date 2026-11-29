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
module.exports = { nav, projeto, aba, capex };
