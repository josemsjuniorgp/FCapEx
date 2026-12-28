// eNotas Emissor (API de Vendas) de mentira para os testes: imita só o que o FCapEx usa (criar venda, consultar venda, cancelar venda e nota).
// Uso: node e2e/enotas-falso.cjs [porta].
// Controle dos testes: GET /_teste/emissoes, GET /_teste/cancelamentos; POST /_teste/modo {emitir:'ok'|'erro'}; POST /_teste/zerar;
//   POST /_teste/nota {idExterno, estado:'pendente'|'autorizada'|'negada', numero?, motivo?, situacao?} muda a nota da venda, como a prefeitura faria.
// O Emissor não avisa por webhook: o FCapEx consulta GET /vendas/{id} (botão Atualizar).
const http = require('http');
const PORTA = Number(process.argv[2] || 54398);
const CHAVE = 'CHAVE-DE-TESTE-ENOTAS';
const emissoes = [];
const cancelamentos = [];
const vendas = new Map();   // vendaId -> { idExterno, corpo, nfe }
let modo = { emitir: 'ok' };
const json = (res, status, corpo) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(corpo)); };
const ler = req => new Promise(r => { let s = ''; req.on('data', d => (s += d)); req.on('end', () => { try { r(JSON.parse(s || '{}')); } catch { r({}); } }); });
const pendente = () => ({ situacao: 0, id: null, rps: { dataCompetencia: '2027-01-05' }, prefeitura: null, motivoSituacao: null });

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/_teste/')) {
    if (req.method === 'GET' && url.pathname === '/_teste/emissoes') return json(res, 200, emissoes);
    if (req.method === 'GET' && url.pathname === '/_teste/cancelamentos') return json(res, 200, cancelamentos);
    if (req.method === 'POST' && url.pathname === '/_teste/modo') { modo = { ...modo, ...(await ler(req)) }; return json(res, 200, modo); }
    if (req.method === 'POST' && url.pathname === '/_teste/zerar') { emissoes.length = 0; cancelamentos.length = 0; vendas.clear(); modo = { emitir: 'ok' }; return json(res, 200, {}); }
    if (req.method === 'POST' && url.pathname === '/_teste/nota') {
      const c = await ler(req);
      const v = [...vendas.values()].find(x => x.idExterno === c.idExterno);
      if (!v) return json(res, 404, { message: 'venda não encontrada' });
      if (c.estado === 'autorizada') v.nfe = { situacao: c.situacao ?? 2, id: `nfe-${v.id}`, rps: { dataCompetencia: '2027-01-05' }, prefeitura: { numero: c.numero ?? '123', codigoVerificacao: 'ABC123', linkPdf: c.linkPdf ?? 'http://app.enotas.com.br/arquivos/x.pdf', linkXml: c.linkXml ?? null }, motivoSituacao: null };
      else if (c.estado === 'negada') v.nfe = { situacao: c.situacao ?? 4, id: `nfe-${v.id}`, rps: { dataCompetencia: '2027-01-05' }, prefeitura: null, motivoSituacao: c.motivo ?? 'recusada' };
      else v.nfe = { ...pendente(), situacao: c.situacao ?? 0 };
      return json(res, 200, v.nfe);
    }
    return json(res, 404, {});
  }
  if ((req.headers.authorization || '') !== `Basic ${CHAVE}`) return json(res, 401, { message: 'Não autorizado' });
  if (req.method === 'POST' && url.pathname === '/api/vendas') {
    const c = await ler(req);
    if (modo.emitir === 'erro') return json(res, 500, { message: 'Erro interno do eNotas' });
    if (!c.idExterno || !c.cliente?.cpfCnpj || !c.cliente?.endereco?.cep || !c.data || !c.produto?.nome || !c.produto?.idExterno || !(c.valorTotal > 0) || c.quandoEmitirNFe !== 0) return json(res, 400, { message: 'corpo da venda inválido' });
    let v = [...vendas.values()].find(x => x.idExterno === c.idExterno);
    if (v) { v.corpo = c; return json(res, 200, { vendaId: v.id }); }   // "criar ou atualizar": o mesmo idExterno não duplica
    const id = `venda-${vendas.size + 1}`;
    v = { id, idExterno: c.idExterno, corpo: c, nfe: pendente() };
    vendas.set(id, v);
    emissoes.push({ vendaId: id, idExterno: c.idExterno, corpo: c });
    return json(res, 200, { vendaId: id });
  }
  const g = url.pathname.match(/^\/api\/vendas\/([^/]+)$/);
  if (req.method === 'GET' && g) {
    const v = vendas.get(g[1]);
    if (!v) return json(res, 404, { message: 'venda não encontrada' });
    return json(res, 200, { id: v.id, data: v.corpo.data, situacao: 3, valorTotal: v.corpo.valorTotal, nfe: v.nfe });
  }
  const d = url.pathname.match(/^\/api\/vendas\/([^/]+)\/cancelar$/);
  if (req.method === 'POST' && d) {
    const v = vendas.get(d[1]);
    if (!v) return json(res, 404, { message: 'venda não encontrada' });
    cancelamentos.push({ vendaId: v.id, idExterno: v.idExterno });
    return json(res, 200, {});
  }
  json(res, 404, { message: 'não existe no eNotas de mentira' });
}).listen(PORTA, '0.0.0.0', () => console.log(`eNotas de mentira em http://0.0.0.0:${PORTA}`));
