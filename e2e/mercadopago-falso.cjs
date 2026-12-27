// Mercado Pago de mentira para os testes: imita só o que o FCapEx usa (criar link de pagamento, consultar pagamento, devolver e as Assinaturas).
// Uso: node e2e/mercadopago-falso.cjs [porta]. Controle dos testes: POST /_teste/pagamento {…}, GET /_teste/preferencias, GET /_teste/estornos,
// POST /_teste/assinatura {id, …campos} (muda a assinatura, ex.: status authorized = o cliente pôs o cartão), POST /_teste/cobranca {id, …} (cobrança mensal),
// GET /_teste/assinaturas e POST /_teste/falha-assinatura {codigo} (a próxima criação de assinatura responde com esse erro).
const http = require('http');
const PORTA = Number(process.argv[2] || 54399);
const TOKEN = 'TOKEN-DE-TESTE';
const preferencias = [];
const pagamentos = {};
const estornos = [];
const assinaturas = {};
const cobrancas = {};
let falhaAssinatura = null;
const SEMENTE = Date.now().toString(36);
const json = (res, status, corpo) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(corpo)); };
const ler = req => new Promise(r => { let s = ''; req.on('data', d => (s += d)); req.on('end', () => { try { r(JSON.parse(s || '{}')); } catch { r({}); } }); });

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/_teste/')) {
    if (req.method === 'POST' && url.pathname === '/_teste/pagamento') { const p = await ler(req); pagamentos[String(p.id)] = p; return json(res, 200, p); }
    if (req.method === 'GET' && url.pathname === '/_teste/preferencias') return json(res, 200, preferencias);
    if (req.method === 'GET' && url.pathname === '/_teste/estornos') return json(res, 200, estornos);
    if (req.method === 'GET' && url.pathname === '/_teste/assinaturas') return json(res, 200, Object.values(assinaturas));
    if (req.method === 'POST' && url.pathname === '/_teste/assinatura') { const a = await ler(req); if (!assinaturas[a.id]) return json(res, 404, {}); Object.assign(assinaturas[a.id], a); return json(res, 200, assinaturas[a.id]); }
    if (req.method === 'POST' && url.pathname === '/_teste/cobranca') { const c = await ler(req); cobrancas[String(c.id)] = c; return json(res, 200, c); }
    if (req.method === 'POST' && url.pathname === '/_teste/falha-assinatura') { const c = await ler(req); falhaAssinatura = c.codigo || null; return json(res, 200, {}); }
    return json(res, 404, {});
  }
  if (url.pathname.startsWith('/pagar/') || url.pathname.startsWith('/assinar/')) { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<h1>Pagamento de mentira</h1>'); }
  if ((req.headers.authorization || '') !== `Bearer ${TOKEN}`) return json(res, 401, { message: 'invalid token' });
  if (req.method === 'POST' && url.pathname === '/checkout/preferences') {
    const corpo = await ler(req);
    if (!corpo.external_reference || !corpo.items?.length) return json(res, 400, { message: 'preferência inválida' });
    const id = `pref-${preferencias.length + 1}`;
    preferencias.push({ id, ...corpo, chave: req.headers['x-idempotency-key'] || null });
    return json(res, 201, { id, init_point: `http://127.0.0.1:${PORTA}/pagar/${corpo.external_reference}` });
  }
  if (req.method === 'POST' && url.pathname === '/preapproval') {
    const corpo = await ler(req);
    if (falhaAssinatura) { const c = falhaAssinatura; falhaAssinatura = null; return json(res, c, { message: 'Invalid request (de mentira)' }); }
    if (!corpo.external_reference || !corpo.payer_email || !corpo.auto_recurring?.transaction_amount || corpo.status !== 'pending' || !corpo.back_url || !corpo.reason)
      return json(res, 400, { message: 'assinatura inválida' });
    if (String(corpo.reason).length > 60) return json(res, 400, { message: 'reason muito longo' });
    if (corpo.card_token_id) return json(res, 400, { message: "You can't create a preapproval with payment_method in status pending" });
    const id = `assfalsa${SEMENTE}${Object.keys(assinaturas).length + 1}`;   // único por execução: o banco local guarda as de execuções anteriores
    assinaturas[id] = { id, ...corpo, status: 'pending', chave: req.headers['x-idempotency-key'] || null, init_point: `http://127.0.0.1:${PORTA}/assinar/${id}` };
    return json(res, 201, assinaturas[id]);
  }
  const sa = url.pathname.match(/^\/preapproval\/([0-9A-Za-z]+)$/);
  if (sa && req.method === 'GET') return assinaturas[sa[1]] ? json(res, 200, assinaturas[sa[1]]) : json(res, 404, { message: 'Preapproval not found' });
  if (sa && req.method === 'PUT') {
    const a = assinaturas[sa[1]]; const corpo = await ler(req);
    if (!a) return json(res, 404, { message: 'Preapproval not found' });
    if (a.status === 'cancelled') return json(res, 400, { message: 'You can not modify a cancelled preapproval' });
    if (!['authorized', 'paused', 'cancelled'].includes(corpo.status)) return json(res, 400, { message: 'status inválido' });
    if (corpo.status === 'authorized' && a.status === 'pending') return json(res, 400, { message: 'You cannot authorize a preapproval, only the payer can' });
    a.status = corpo.status; return json(res, 200, a);
  }
  const ca = url.pathname.match(/^\/authorized_payments\/(\d+)$/);
  if (ca && req.method === 'GET') return cobrancas[ca[1]] ? json(res, 200, cobrancas[ca[1]]) : json(res, 404, { message: 'Authorized payment not found' });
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
