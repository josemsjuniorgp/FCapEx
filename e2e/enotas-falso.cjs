// eNotas (Nota Gateway) de mentira para os testes: imita só o que o FCapEx usa (emitir e cancelar nota fiscal de serviço).
// Uso: node e2e/enotas-falso.cjs [porta]. Controle dos testes: GET /_teste/emissoes, GET /_teste/cancelamentos e POST /_teste/modo {emitir:'ok'|'erro'}.
// Quem avisa o FCapEx da resposta final (webhook) é o próprio roteiro de teste, como o eNotas faria.
const http = require('http');
const PORTA = Number(process.argv[2] || 54398);
const CHAVE = 'CHAVE-DE-TESTE-ENOTAS';
const EMPRESA = 'empresa-de-teste';
const emissoes = [];
const cancelamentos = [];
let modo = { emitir: 'ok' };
const json = (res, status, corpo) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(corpo)); };
const ler = req => new Promise(r => { let s = ''; req.on('data', d => (s += d)); req.on('end', () => { try { r(JSON.parse(s || '{}')); } catch { r({}); } }); });

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/_teste/')) {
    if (req.method === 'GET' && url.pathname === '/_teste/emissoes') return json(res, 200, emissoes);
    if (req.method === 'GET' && url.pathname === '/_teste/cancelamentos') return json(res, 200, cancelamentos);
    if (req.method === 'POST' && url.pathname === '/_teste/modo') { modo = { ...modo, ...(await ler(req)) }; return json(res, 200, modo); }
    if (req.method === 'POST' && url.pathname === '/_teste/zerar') { emissoes.length = 0; cancelamentos.length = 0; modo = { emitir: 'ok' }; return json(res, 200, {}); }
    return json(res, 404, {});
  }
  if ((req.headers.authorization || '') !== `Basic ${CHAVE}`) return json(res, 401, { message: 'Falha ao autenticar' });
  const base = `/v1/empresas/${EMPRESA}/nfes`;
  if (req.method === 'POST' && url.pathname === base) {
    const c = await ler(req);
    if (modo.emitir === 'erro') return json(res, 500, { message: 'Erro interno do Gateway' });
    if (!c.idExterno || !c.cliente?.cpfCnpj || !c.cliente?.endereco?.cep || !c.servico?.descricao || !(c.valorTotal > 0)) return json(res, 400, { message: 'corpo da nota inválido' });
    if (emissoes.some(e => e.idExterno === c.idExterno)) return json(res, 400, { message: 'idExterno já utilizado' });
    const nfeId = `nfe-${emissoes.length + 1}`;
    emissoes.push({ nfeId, idExterno: c.idExterno, corpo: c });
    return json(res, 200, { nfeId });
  }
  const d = url.pathname.match(new RegExp(`^${base}/porIdExterno/([^/]+)$`));
  if (req.method === 'DELETE' && d) {
    if (!emissoes.some(e => e.idExterno === d[1])) return json(res, 404, { message: 'nota não encontrada' });
    cancelamentos.push({ idExterno: d[1] });
    return json(res, 200, {});
  }
  json(res, 404, { message: 'não existe no eNotas de mentira' });
}).listen(PORTA, '0.0.0.0', () => console.log(`eNotas de mentira em http://0.0.0.0:${PORTA}`));
