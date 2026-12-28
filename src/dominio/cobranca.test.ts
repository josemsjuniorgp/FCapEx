import { describe, expect, it } from 'vitest';
import { PRECO_EMPRESA_PADRAO_MES, PRECO_EMPRESA_PREMIUM_MES, PRECO_INDIVIDUAL, MESES_PAGOS_NO_ANO, valorDaCobranca } from './precos';
// as regras do webhook e do link moram nas funções de servidor, mas não dependem de Deno: dá para testar aqui
import { assinaturaValida, emCentavos, hmacHex, idDoManifesto, lerAssinatura, registroDoPagamento } from '../../supabase/functions/cobranca-webhook/mercadopago';
import { decidirEstorno } from '../../supabase/functions/cobranca-estorno/estorno';
import { montarPreferencia } from '../../supabase/functions/cobranca-link/preferencia';
import migracao50 from '../../supabase/migrations/20261222000050_cobranca_autoatendimento.sql?raw';
import migracao55 from '../../supabase/migrations/20261228000055_preco_individual_1990.sql?raw';
import funcaoLink from '../../supabase/functions/cobranca-link/index.ts?raw';

const PEDIDO = '3f2b8a4e-1c5d-4e6f-8a9b-0c1d2e3f4a5b';
const SEGREDO = 'segredo-do-webhook';

async function cabecalho(dataId: string, requestId: string, ts = '1700000000', segredo = SEGREDO) {
  return `ts=${ts},v1=${await hmacHex(segredo, `id:${idDoManifesto(dataId)};request-id:${requestId};ts:${ts};`)}`;
}

describe('assinatura do webhook do Mercado Pago', () => {
  it('aceita a assinatura correta', async () => {
    expect(await assinaturaValida({ segredo: SEGREDO, cabecalho: await cabecalho('123456', 'req-1'), requestId: 'req-1', dataId: '123456' })).toBe(true);
  });
  it('recusa segredo errado, id trocado, request-id trocado e ts adulterado', async () => {
    const h = await cabecalho('123456', 'req-1');
    expect(await assinaturaValida({ segredo: 'outro', cabecalho: h, requestId: 'req-1', dataId: '123456' })).toBe(false);
    expect(await assinaturaValida({ segredo: SEGREDO, cabecalho: h, requestId: 'req-1', dataId: '999' })).toBe(false);
    expect(await assinaturaValida({ segredo: SEGREDO, cabecalho: h, requestId: 'req-2', dataId: '123456' })).toBe(false);
    expect(await assinaturaValida({ segredo: SEGREDO, cabecalho: h.replace('ts=1700000000', 'ts=1700000001'), requestId: 'req-1', dataId: '123456' })).toBe(false);
  });
  it('recusa cabeçalho ausente, malformado ou sem segredo', async () => {
    expect(await assinaturaValida({ segredo: SEGREDO, cabecalho: null, requestId: 'r', dataId: '1' })).toBe(false);
    expect(await assinaturaValida({ segredo: SEGREDO, cabecalho: 'lixo', requestId: 'r', dataId: '1' })).toBe(false);
    expect(await assinaturaValida({ segredo: '', cabecalho: await cabecalho('1', 'r', '1', SEGREDO), requestId: 'r', dataId: '1' })).toBe(false);
  });
  it('lê ts e v1 do cabeçalho', () => {
    expect(lerAssinatura('ts=10, v1=ABC')).toEqual({ ts: '10', v1: 'abc' });
    expect(lerAssinatura('ts=10')).toBeNull();
  });
  it('id alfanumérico entra em minúsculas no manifesto', () => { expect(idDoManifesto('ABC123')).toBe('abc123'); });
});

describe('pagamento do Mercado Pago → registro', () => {
  const base = { id: 98765, status: 'approved', transaction_amount: 1490, currency_id: 'BRL', external_reference: PEDIDO, payment_type_id: 'credit_card', installments: 3 };
  it('converte para centavos sem erro de ponto flutuante', () => {
    expect(emCentavos(1490)).toBe(149000);
    expect(emCentavos(19.9)).toBe(1990);
    expect(emCentavos(0.29)).toBe(29);
  });
  it('mapeia os campos', () => {
    expect(registroDoPagamento(base)).toEqual({ pedido: PEDIDO, mp_id: '98765', status: 'approved', valor_centavos: 149000, metodo: 'credit_card', parcelas: 3 });
  });
  it('sem referência válida, sem id ou sem status: não é nosso', () => {
    expect(registroDoPagamento({ ...base, external_reference: null })).toBeNull();
    expect(registroDoPagamento({ ...base, external_reference: 'abc' })).toBeNull();
    expect(registroDoPagamento({ ...base, id: undefined })).toBeNull();
    expect(registroDoPagamento({ ...base, status: undefined })).toBeNull();
  });
  it('só reais', () => { expect(registroDoPagamento({ ...base, currency_id: 'USD' })).toBeNull(); });
  it('parcelas inválidas viram 1', () => { expect(registroDoPagamento({ ...base, installments: 0 })?.parcelas).toBe(1); expect(registroDoPagamento({ ...base, installments: undefined })?.parcelas).toBe(1); });
});

describe('preferência do Checkout Pro', () => {
  const p = { id: PEDIDO, descricao: 'FCapEx Empresa · 12 meses · 6 padrão + 5 premium', valor_centavos: 4200000, parcelas_max: 12, expira_em: '2027-01-21T12:00:00.000Z' };
  const pref = montarPreferencia(p, { urlBase: 'https://x.supabase.co', site: 'https://www.fcapex.com.br/', agora: new Date('2026-12-22T12:00:00Z') });
  it('o pedido é a referência e o valor sai em reais', () => {
    expect(pref.external_reference).toBe(PEDIDO);
    expect(pref.items[0].unit_price).toBe(42000);
    expect(pref.items[0].currency_id).toBe('BRL');
  });
  it('depois do pagamento volta para a página Plano', () => { expect(pref.back_urls.success).toBe('https://www.fcapex.com.br/plano'); });
  it('avisa o webhook do FCapEx', () => { expect(pref.notification_url).toBe('https://x.supabase.co/functions/v1/cobranca-webhook'); });
  it('parcelamento limitado ao que o pedido permite', () => {
    expect(pref.payment_methods.installments).toBe(12);
    expect(montarPreferencia({ ...p, parcelas_max: 1 }, { urlBase: 'u', site: 's' }).payment_methods.installments).toBe(1);
    expect(montarPreferencia({ ...p, parcelas_max: 99 }, { urlBase: 'u', site: 's' }).payment_methods.installments).toBe(12);
  });
  it('o link expira com o pedido', () => { expect(pref.expiration_date_to).toBe('2027-01-21T12:00:00.000Z'); expect(pref.expires).toBe(true); });
});

describe('preço do autoatendimento: o banco e o navegador usam os mesmos números', () => {
  const sql = migracao50;
  it('o preço do Individual no banco (migração 55, a mais recente) é o de precos.ts', () => {
    expect(migracao55).toContain(`else ${PRECO_INDIVIDUAL}::bigint end`);
    expect(migracao55).toContain(`::bigint * ${PRECO_EMPRESA_PADRAO_MES} +`);
  });
  it('os valores da função preco_cobranca são os de precos.ts', () => {
    expect(sql).toContain(`::bigint * ${PRECO_EMPRESA_PADRAO_MES} +`);
    expect(sql).toContain(`::bigint * ${PRECO_EMPRESA_PREMIUM_MES})`);
    expect(sql).toContain(`when 'anual' then ${MESES_PAGOS_NO_ANO} else 1 end`);
  });
  it('um exemplo conferido no teste do banco (6 padrão + 5 premium, anual = R$ 53.500)', () => {
    expect(valorDaCobranca({ plano: 'empresa', ciclo: 'anual', padrao: 6, premium: 5 })).toBe(5350000);
    expect(valorDaCobranca({ plano: 'empresa', ciclo: 'mensal', padrao: 6, premium: 5 })).toBe(535000);
  });
  it('a função de link pergunta ao banco quem pode gerar (não só o operador)', () => {
    const f = funcaoLink;
    expect(f).toContain('pode_gerar_link');
    expect(f).not.toContain('rpc/eh_operador');
  });
});

describe('decisão de devolução', () => {
  const ap = [{ mp_pagamento_id: '111', status: 'approved' }];
  it('pago e aprovado no Mercado Pago: devolve', () => {
    expect(decidirEstorno('pago', ap, null)).toEqual({ acao: 'devolver', pagamento: '111' });
    expect(decidirEstorno('pago', ap, 'approved')).toEqual({ acao: 'devolver', pagamento: '111' });
  });
  it('já devolvido no Mercado Pago: só registra no banco (não devolve duas vezes)', () => {
    expect(decidirEstorno('pago', ap, 'refunded')).toEqual({ acao: 'so_registrar', pagamento: '111' });
    expect(decidirEstorno('estornado', [{ mp_pagamento_id: '111', status: 'refunded' }], 'refunded')).toEqual({ acao: 'so_registrar', pagamento: '111' });
  });
  it('recusa o que não foi pago, sem pagamento aprovado, com vários pagamentos ou em outra situação', () => {
    for (const st of ['aberto', 'cancelado']) expect(decidirEstorno(st, ap, null)).toMatchObject({ acao: 'recusar', status: 409 });
    expect(decidirEstorno('pago', [{ mp_pagamento_id: '1', status: 'pending' }], null)).toMatchObject({ acao: 'recusar' });
    expect(decidirEstorno('pago', [], null)).toMatchObject({ acao: 'recusar' });
    expect(decidirEstorno('pago', [{ mp_pagamento_id: '1', status: 'approved' }, { mp_pagamento_id: '2', status: 'approved' }], null)).toMatchObject({ acao: 'recusar', erro: expect.stringContaining('mais de um') });
    expect(decidirEstorno('pago', ap, 'charged_back')).toMatchObject({ acao: 'recusar', erro: expect.stringContaining('charged_back') });
  });
});
