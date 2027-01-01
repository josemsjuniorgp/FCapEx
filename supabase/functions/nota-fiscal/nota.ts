// Regras puras da nota fiscal (NFS-e) pelo eNotas Emissor (API de Vendas): configuração, corpo da venda, leitura da resposta e token.
// Sem Deno nem rede: o Vitest testa.
// O item da lista de serviços e o código de tributação do município/nacional ficam no PRODUTO (cadastro no eNotas ou ENOTAS_PRODUTO_EXTRA). Usadas pela função nota-fiscal (emitir, consultar e cancelar).
// API: https://app.enotas.com.br/api (REST, JSON, Authorization: Basic <API Key>). Referência: https://app.enotas.com.br/swagger (precisa de login).
//   POST /vendas                      cria ou atualiza a venda (cliente e produto vão juntos; o idExterno impede duplicar) -> { vendaId }
//   GET  /vendas/{vendaId}            situação da venda e da nota (nfe)
//   POST /vendas/{vendaId}/cancelar   cancela a venda e a nota fiscal
// O eNotas Emissor NÃO tem ambiente de teste: toda nota enviada é real. Por isso a função só envia com ENOTAS_AMBIENTE = producao.

export interface EnderecoComprador { cep: string; logradouro: string; numero: string; complemento?: string | null; bairro: string; cidade: string; uf: string }
export interface Comprador { nome: string; documento: string; email: string; endereco: EnderecoComprador }
export interface PedidoParaNota { id_externo: string; descricao: string; valor_centavos: number; comprador: Comprador }

export interface ConfigNota {
  apiBase: string; chave: string; ambiente: 'producao';
  produtoExtra: Record<string, unknown>;   // campos a mais do produto (serviço): codigoTributacaoMunicipal, codigoTributacaoNacional, aliquotaIss…
  aliquotaIss: number | null;      // opcional: se vazio, vale a do cadastro da empresa no eNotas
  prefixoDescricao: string; extra: Record<string, unknown>;
}

const LIMITE_DESCRICAO = 400;
const PREFIXO_PADRAO = 'Licenciamento de uso do software FCapEx';
// O produto da venda do eNotas Emissor só aceita nome, idExterno, valorTotal, diasGarantia e tags (exemplo do POST /vendas, 01/01/2027): NÃO mandar "tipoNFe"
// (o eNotas recusou o pedido com 500 "StringConverter cannot convert from System.Int64"). Que a nota é de serviço vem do cadastro do produto/empresa no eNotas.
export const ID_PRODUTO = 'fcapex-licenca';   // o produto (serviço) da venda no eNotas: um só, reaproveitado em todas as notas

/** Lê os segredos ENOTAS_*. Devolve o que falta (nomes) ou a configuração pronta. */
export function lerConfig(get: (nome: string) => string | undefined): { ok: true; config: ConfigNota } | { ok: false; faltam: string[] } {
  const v = (n: string) => (get(n) ?? '').trim();
  const faltam: string[] = [];
  if (!v('ENOTAS_API_KEY')) faltam.push('ENOTAS_API_KEY');
  if (!v('ENOTAS_AMBIENTE').toLowerCase().startsWith('prod')) faltam.push('ENOTAS_AMBIENTE (precisa ser "producao": o eNotas não tem teste, toda nota enviada é real)');
  let aliquota: number | null = null;
  if (v('ENOTAS_ISS_ALIQUOTA') !== '') {
    aliquota = Number(v('ENOTAS_ISS_ALIQUOTA').replace(',', '.'));
    if (!Number.isFinite(aliquota) || aliquota < 0 || aliquota > 100) faltam.push('ENOTAS_ISS_ALIQUOTA (de 0 a 100)');
  }
  let extra: Record<string, unknown> = {};
  if (v('ENOTAS_SERVICO_EXTRA')) {
    try {
      const j = JSON.parse(v('ENOTAS_SERVICO_EXTRA'));
      if (j && typeof j === 'object' && !Array.isArray(j)) extra = j as Record<string, unknown>; else faltam.push('ENOTAS_SERVICO_EXTRA (precisa ser um objeto JSON)');
    } catch { faltam.push('ENOTAS_SERVICO_EXTRA (JSON inválido)'); }
  }
  let produtoExtra: Record<string, unknown> = {};
  if (v('ENOTAS_PRODUTO_EXTRA')) {
    try {
      const j = JSON.parse(v('ENOTAS_PRODUTO_EXTRA'));
      if (j && typeof j === 'object' && !Array.isArray(j)) produtoExtra = j as Record<string, unknown>; else faltam.push('ENOTAS_PRODUTO_EXTRA (precisa ser um objeto JSON)');
    } catch { faltam.push('ENOTAS_PRODUTO_EXTRA (JSON inválido)'); }
  }
  if (faltam.length) return { ok: false, faltam };
  return {
    ok: true,
    config: {
      apiBase: (v('ENOTAS_API_BASE') || 'https://app.enotas.com.br/api').replace(/\/+$/, ''),
      chave: v('ENOTAS_API_KEY'), ambiente: 'producao', produtoExtra, aliquotaIss: aliquota,
      prefixoDescricao: v('ENOTAS_DESCRICAO_PREFIXO') || PREFIXO_PADRAO, extra,
    },
  };
}

/** Códigos IBGE dos estados (o eNotas pede o do estado do comprador). */
export const IBGE_UF: Record<string, number> = {
  RO: 11, AC: 12, AM: 13, RR: 14, PA: 15, AP: 16, TO: 17, MA: 21, PI: 22, CE: 23, RN: 24, PB: 25, PE: 26, AL: 27, SE: 28, BA: 29,
  MG: 31, ES: 32, RJ: 33, SP: 35, PR: 41, SC: 42, RS: 43, MS: 50, MT: 51, GO: 52, DF: 53,
};

/** dd/mm/aaaa no horário de Brasília (o formato de data que a venda do eNotas espera). */
export function dataBr(agora: Date): string {
  const p = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(agora);
  const g = (t: string) => p.find(x => x.type === t)?.value ?? '';
  return `${g('day')}/${g('month')}/${g('year')}`;
}

/** Corpo do POST /vendas: cliente e produto vão dentro da venda. O valor vai em reais; a nota sai na hora (quandoEmitirNFe = 0). */
export function montarVenda(p: PedidoParaNota, c: ConfigNota, agora = new Date()): Record<string, unknown> {
  const doc = p.comprador.documento.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  const e = p.comprador.endereco;
  const uf = e.uf.trim().toUpperCase();
  const reais = Math.round(p.valor_centavos) / 100;
  const hoje = dataBr(agora);
  return {
    idExterno: p.id_externo,
    cliente: {
      cpfCnpj: doc,
      nome: p.comprador.nome,
      email: p.comprador.email,
      endereco: {
        pais: 'Brasil', uf, ...(IBGE_UF[uf] ? { codigoIbgeUf: IBGE_UF[uf] } : {}), cidade: e.cidade, logradouro: e.logradouro, numero: e.numero,
        ...(e.complemento ? { complemento: e.complemento } : {}), bairro: e.bairro, cep: e.cep,
      },
    },
    data: hoje,
    vencimento: hoje,
    produto: { nome: c.prefixoDescricao.slice(0, 120), idExterno: ID_PRODUTO, valorTotal: reais, ...c.produtoExtra },
    valorTotal: reais,
    quandoEmitirNFe: 0,          // 0 = na venda
    enviarNFeCliente: true,      // o eNotas manda o PDF para o e-mail do comprador
    meioPagamento: 0,            // 0 = não informado
    discriminacao: `${c.prefixoDescricao} — ${p.descricao}`.slice(0, LIMITE_DESCRICAO),
    ...(c.aliquotaIss !== null ? { aliquotaIss: c.aliquotaIss } : {}),
    ...c.extra,
  };
}

// ---- leitura da resposta de GET /vendas/{id}
export type SituacaoLida = 'emitindo' | 'autorizada' | 'negada' | 'cancelada';
export interface NotaLida { status: SituacaoLida; numero: string | null; codigo: string | null; pdf: string | null; xml: string | null; motivo: string | null; situacaoBruta: number | null }

/**
 * Significado dos números de nfe.situacao do eNotas Emissor. O swagger NÃO lista os valores: preencha aqui depois do primeiro teste real
 * (cada número visto numa nota emitida, negada ou cancelada). Enquanto estiver vazio, a leitura usa só o que é certo:
 *   nota com número da prefeitura = autorizada; sem número e com motivo preenchido = negada; o resto continua "emitindo".
 */
export const SITUACOES_NFE: Record<number, SituacaoLida> = {};

const texto = (v: unknown): string | null => { const s = String(v ?? '').trim(); return s ? s : null; };
const primeiro = (o: Record<string, unknown> | null, chaves: string[]): string | null => {
  if (!o) return null;
  for (const k of chaves) { const t = texto(o[k]); if (t) return t; }
  return null;
};
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null);

/** Link guardado para o PDF/XML: só http(s), e sempre https. Qualquer outra coisa (javascript:, data:…) vira nada. */
export function linkSeguro(v: unknown): string | null {
  const s = String(v ?? '').trim();
  if (!/^https?:\/\/[^\s]+$/i.test(s) || s.length > 500) return null;
  return s.replace(/^http:\/\//i, 'https://');
}

/** Procura, entre os campos do objeto, um link seguro cujo NOME combine com o padrão (ex.: /pdf|danfe/i). O swagger não diz em que campo o eNotas devolve o PDF
 *  (no primeiro teste real a nota saiu autorizada com número, código e XML, mas sem o PDF): por isso, além dos nomes conhecidos, vale qualquer campo "…pdf…". */
function linkPorNome(o: Record<string, unknown> | null, padrao: RegExp): string | null {
  if (!o) return null;
  for (const [k, v] of Object.entries(o)) {
    if (padrao.test(k) && typeof v === 'string') { const l = linkSeguro(v); if (l) return l; }
  }
  return null;
}

export function lerVenda(j: unknown, tabela: Record<number, SituacaoLida> = SITUACOES_NFE): NotaLida {
  const venda = obj(j);
  const nfe = obj(venda?.nfe);
  const pref = obj(nfe?.prefeitura);
  const numero = primeiro(pref, ['numero', 'numeroNfse', 'numeroNota', 'numeroNFe']) ?? primeiro(nfe, ['numero']);
  const codigo = primeiro(pref, ['codigoVerificacao', 'codigo']);
  const pdf = linkSeguro(primeiro(pref, ['linkPdf', 'linkDanfe', 'pdf']) ?? primeiro(nfe, ['linkPdf', 'pdf']))
    ?? linkPorNome(pref, /pdf|danfe/i) ?? linkPorNome(nfe, /pdf|danfe/i);
  const xml = linkSeguro(primeiro(pref, ['linkXml', 'xml']) ?? primeiro(nfe, ['linkXml', 'xml']))
    ?? linkPorNome(pref, /xml/i) ?? linkPorNome(nfe, /xml/i);
  const motivo = texto(nfe?.motivoSituacao);
  const bruta = typeof nfe?.situacao === 'number' ? nfe.situacao : null;
  const daTabela = bruta !== null ? tabela[bruta] : undefined;
  let status: SituacaoLida;
  if (daTabela) status = daTabela;
  else if (numero) status = 'autorizada';
  else if (motivo) status = 'negada';
  else status = 'emitindo';
  return { status, numero, codigo, pdf, xml, motivo: motivo ? motivoCurto(motivo, 500) : null, situacaoBruta: bruta };
}

/** Comparação de texto em tempo constante. */
export function iguaisSemPressa(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return d === 0;
}

/** Texto curto e sem quebra de linha para guardar o motivo de uma recusa. */
export function motivoCurto(v: unknown, limite = 300): string {
  return String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, limite);
}
