// Mercado Pago de mentira para os testes: imita só o que o FCapEx usa (criar link de pagamento e consultar pagamento).
// Uso: node e2e/mercadopago-falso.cjs [porta]. Controle dos testes: POST /_teste/pagamento {…} e GET /_teste/preferencias.
const http = require('http');
const PORTA = Number(process.argv[2] || 54399);
const TOKEN = 'TOKEN-DE-TESTE';
const preferencias = [];
const pagamentos = {};
const estornos = [];
const json = (res, status, corpo) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(corpo)); };
const ler = req => new Promise(r => { let s = ''; req.on('data', d => (s += d)); req.on('end', () => { try { r(JSON.parse(s || '{}')); } catch { r({}); } }); });

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/_teste/')) {
    if (req.method === 'POST' && url.pathname === '/_teste/pagamento') { const p = await ler(req); pagamentos[String(p.id)] = p; return json(res, 200, p); }
    if (req.method === 'GET' && url.pathname === '/_teste/preferencias') return json(res, 200, preferencias);
    if (req.method === 'GET' && url.pathname === '/_teste/estornos') return json(res, 200, estornos);
    return json(res, 404, {});
  }
  if (url.pathname.startsWith('/pagar/')) { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<h1>Pagamento de mentira</h1>'); }
  if ((req.headers.authorization || '') !== `Bearer ${TOKEN}`) return json(res, 401, { message: 'invalid token' });
  if (req.method === 'POST' && url.pathname === '/checkout/preferences') {
    const corpo = await ler(req);
    if (!corpo.external_reference || !corpo.items?.length) return json(res, 400, { message: 'preferência inválida' });
    const id = `pref-${preferencias.length + 1}`;
    preferencias.push({ id, ...corpo, chave: req.headers['x-idempotency-key'] || null });
    return json(res, 201, { id, init_point: `http://127.0.0.1:${PORTA}/pagar/${corpo.external_reference}` });
  }
  const d = url.pathname.match(/^\/v1\/payments\/(\d+)\/refunds$/);
  if (req.method === 'POST' && d) {
    if (!pagamentos[d[1]]) return json(res, 404, { message: 'Payment not found' });
    if (pagamentos[d[1]].status !== 'approved') return json(res, 400, { message: 'payment not approved' });
    pagamentos[d[1]].status = 'refunded';
    estornos.push({ pagamento: d[1], chave: req.headers['x-idempotency-key'] || null });
    return json(res, 201, { id: estornos.length, payment_id: Number(d[1]), amount: pagamentos[d[1]].transaction_amount });
  }
  const m = url.pathname.match(/^\/v1\/payments\/(\d+)$/);
  if (req.method === 'GET' && m) return pagamentos[m[1]] ? json(res, 200, pagamentos[m[1]]) : json(res, 404, { message: 'Payment not found' });
  json(res, 404, { message: 'não existe no Mercado Pago de mentira' });
}).listen(PORTA, '0.0.0.0', () => console.log(`Mercado Pago de mentira em http://0.0.0.0:${PORTA}`));
