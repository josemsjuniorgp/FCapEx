// Verifica os links e as imagens dos documentos (docs/manual e docs/curso).
// Uso: node scripts/docs-links.cjs        → lista o que falta (capítulos ainda não escritos aparecem como "pendente")
//      node scripts/docs-links.cjs --estrito → sai com erro se algo faltar (para usar quando o manual estiver completo)
const fs = require('fs'), path = require('path');
const raiz = path.join(__dirname, '..', 'docs');
const estrito = process.argv.includes('--estrito');
const arquivos = ['manual', 'curso'].flatMap(d => fs.readdirSync(path.join(raiz, d)).filter(f => f.endsWith('.md')).map(f => path.join(raiz, d, f)));
const faltam = new Map(); let ok = 0;
for (const f of arquivos) {
  const txt = fs.readFileSync(f, 'utf8');
  for (const m of txt.matchAll(/!?\[[^\]]*\]\(([^)\s]+)\)/g)) {
    const alvo = m[1];
    if (/^(https?:|mailto:|#)/.test(alvo)) continue;
    const arq = path.resolve(path.dirname(f), alvo.split('#')[0]);
    if (fs.existsSync(arq)) ok++;
    else { const k = path.relative(raiz, arq); (faltam.get(k) ?? faltam.set(k, new Set()).get(k)).add(path.relative(raiz, f)); }
  }
}
console.log(`${ok} links/imagens conferidos.`);
if (faltam.size) {
  console.log(`${faltam.size} alvo(s) pendente(s):`);
  for (const [k, de] of [...faltam].sort()) console.log(`  ${k}   ← ${[...de].join(', ')}`);
  if (estrito) process.exit(1);
} else console.log('Nenhum link quebrado.');
