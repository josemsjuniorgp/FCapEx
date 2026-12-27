// Regras puras da nota fiscal (NFS-e) pelo eNotas / Nota Gateway: configuração, corpo da emissão, situação, identificador e token.
// Sem Deno nem rede: o Vitest testa. Usadas pelas funções nota-fiscal (emitir e cancelar) e nota-webhook (aviso do eNotas).
// Documentação do fornecedor: https://docs.notagateway.com.br (emissão: POST /v1/empresas/{empresaId}/nfes).

export interface EnderecoComprador { cep: string; logradouro: string; numero: string; complemento?: string | null; bairro: string; cidade: string; uf: string }
export interface Comprador { nome: string; documento: string; email: string; endereco: EnderecoComprador }
export interface PedidoParaNota { id_externo: string; descricao: string; valor_centavos: number; comprador: Comprador }

export interface ConfigNota {
  apiBase: string; chave: string; empresaId: string; ambiente: 'homologacao' | 'producao';
  aliquotaIss: number; itemListaServicoLC116: string | null; codigoServicoMunicipio: string | null; cnae: string | null;
  prefixoDescricao: string; extra: Record<string, unknown>;
}

const LIMITE_DESCRICAO = 400;
const PREFIXO_PADRAO = 'Licenciamento de uso do software FCapEx';

/** Lê os segredos ENOTAS_*. Devolve o que falta (nomes dos segredos) ou a configuração pronta. O ambiente começa em teste (homologação): produção só se pedida. */
export function lerConfig(get: (nome: string) => string | undefined): { ok: true; config: ConfigNota } | { ok: false; faltam: string[] } {
  const v = (n: string) => (get(n) ?? '').trim();
  const faltam: string[] = [];
  if (!v('ENOTAS_API_KEY')) faltam.push('ENOTAS_API_KEY');
  if (!v('ENOTAS_EMPRESA_ID')) faltam.push('ENOTAS_EMPRESA_ID');
  const aliquota = Number(v('ENOTAS_ISS_ALIQUOTA').replace(',', '.'));
  if (v('ENOTAS_ISS_ALIQUOTA') === '' || !Number.isFinite(aliquota) || aliquota < 0 || aliquota > 100) faltam.push('ENOTAS_ISS_ALIQUOTA');
  if (!v('ENOTAS_ITEM_LC116') && !v('ENOTAS_CODIGO_SERVICO')) faltam.push('ENOTAS_ITEM_LC116 ou ENOTAS_CODIGO_SERVICO');
  let extra: Record<string, unknown> = {};
  if (v('ENOTAS_SERVICO_EXTRA')) {
    try {
      const j = JSON.parse(v('ENOTAS_SERVICO_EXTRA'));
      if (j && typeof j === 'object' && !Array.isArray(j)) extra = j as Record<string, unknown>; else faltam.push('ENOTAS_SERVICO_EXTRA (precisa ser um objeto JSON)');
    } catch { faltam.push('ENOTAS_SERVICO_EXTRA (JSON inválido)'); }
  }
  if (faltam.length) return { ok: false, faltam };
  return {
    ok: true,
    config: {
      apiBase: (v('ENOTAS_API_BASE') || 'https://api.notagateway.com.br').replace(/\/+$/, ''),
      chave: v('ENOTAS_API_KEY'), empresaId: v('ENOTAS_EMPRESA_ID'),
      ambiente: v('ENOTAS_AMBIENTE').toLowerCase().startsWith('prod') ? 'producao' : 'homologacao',
      aliquotaIss: aliquota, itemListaServicoLC116: v('ENOTAS_ITEM_LC116') || null, codigoServicoMunicipio: v('ENOTAS_CODIGO_SERVICO') || null,
      cnae: v('ENOTAS_CNAE') || null, prefixoDescricao: v('ENOTAS_DESCRICAO_PREFIXO') || PREFIXO_PADRAO, extra,
    },
  };
}

/** Corpo do POST /v1/empresas/{id}/nfes. O valor vai em reais; o idExterno impede emitir duas vezes a mesma cobrança. */
export function montarNota(p: PedidoParaNota, c: ConfigNota): Record<string, unknown> {
  const doc = p.comprador.documento.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  const e = p.comprador.endereco;
  const servico: Record<string, unknown> = {
    descricao: `${c.prefixoDescricao} — ${p.descricao}`.slice(0, LIMITE_DESCRICAO),
    aliquotaIss: c.aliquotaIss,
    issRetidoFonte: false,
  };
  if (c.itemListaServicoLC116) servico.itemListaServicoLC116 = c.itemListaServicoLC116;
  if (c.codigoServicoMunicipio) servico.codigoServicoMunicipio = c.codigoServicoMunicipio;
  if (c.cnae) servico.cnae = c.cnae;
  Object.assign(servico, c.extra);
  return {
    tipo: 'NFS-e',
    idExterno: p.id_externo,
    ambienteEmissao: c.ambiente === 'producao' ? 'Producao' : 'Homologacao',
    enviarPorEmail: true,
    cliente: {
      tipoPessoa: doc.length === 14 ? 'J' : 'F',
      nome: p.comprador.nome,
      email: p.comprador.email,
      cpfCnpj: doc,
      endereco: {
        pais: 'Brasil', uf: e.uf, cidade: e.cidade, logradouro: e.logradouro, numero: e.numero,
        ...(e.complemento ? { complemento: e.complemento } : {}), bairro: e.bairro, cep: e.cep,
      },
    },
    servico,
    valorTotal: Math.round(p.valor_centavos) / 100,
  };
}

/** Comparação de texto em tempo constante (para o token do webhook). */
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
