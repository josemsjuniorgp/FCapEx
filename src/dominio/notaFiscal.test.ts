import { describe, expect, it } from 'vitest';
import {
  compradorDoPedido, compradorEmBranco, compradorParaEnvio, compradorVazio, documentoValido, erroDoComprador, formatarCep, formatarDocumento, linkAbreviel,
  podeCancelarNota, podeEmitirNota, situacaoDaNota, type CompradorForm, type NotaDoPedido,
} from './notaFiscal';
// as regras do eNotas moram nas funções de servidor, mas não dependem de Deno: dá para testar aqui
import { dataBr, IBGE_UF, ID_PRODUTO, lerConfig, lerVenda, linkSeguro as linkEmissao, montarVenda, iguaisSemPressa as iguaisEmissao, motivoCurto as motivoEmissao, type ConfigNota } from '../../supabase/functions/nota-fiscal/nota';
import { iguaisSemPressa, linkSeguro, motivoCurto, pedidoDoIdExterno, situacaoDoAviso } from '../../supabase/functions/nota-webhook/aviso';
import migracao52 from '../../supabase/migrations/20261222000052_nota_fiscal.sql?raw';
import funcaoEmissao from '../../supabase/functions/nota-fiscal/index.ts?raw';
import funcaoAviso from '../../supabase/functions/nota-webhook/index.ts?raw';
import funcaoPagamento from '../../supabase/functions/cobranca-webhook/index.ts?raw';

const PEDIDO = '3f2b8a4e-1c5d-4e6f-8a9b-0c1d2e3f4a5b';
const valido = (): CompradorForm => ({
  nome: 'Construtora Exemplo Ltda', documento: '11.222.333/0001-81', email: 'financeiro@exemplo.com.br',
  endereco: { cep: '30130-160', logradouro: 'Rua Sergipe', numero: '1014', complemento: '7º andar', bairro: 'Funcionários', cidade: 'Belo Horizonte', uf: 'mg' },
});
const env = (o: Record<string, string>) => (n: string) => o[n];
const CONFIG_OK = { ENOTAS_API_KEY: 'chave', ENOTAS_AMBIENTE: 'producao' };

describe('CPF e CNPJ', () => {
  it('confere os dígitos do CPF', () => {
    expect(documentoValido('529.982.247-25')).toBe(true);
    expect(documentoValido('52998224725')).toBe(true);
    expect(documentoValido('529.982.247-26')).toBe(false);
    expect(documentoValido('111.111.111-11')).toBe(false);
    expect(documentoValido('123')).toBe(false);
    expect(documentoValido('')).toBe(false);
  });
  it('confere os dígitos do CNPJ, inclusive o alfanumérico', () => {
    expect(documentoValido('11.222.333/0001-81')).toBe(true);
    expect(documentoValido('11.222.333/0001-82')).toBe(false);
    expect(documentoValido('00.000.000/0000-00')).toBe(false);
    expect(documentoValido('12.ABC.345/01DE-35')).toBe(true);
    expect(documentoValido('12abc34501de35')).toBe(true);
    expect(documentoValido('12.ABC.345/01DE-36')).toBe(false);
  });
  it('formata CPF, CNPJ e CEP', () => {
    expect(formatarDocumento('52998224725')).toBe('529.982.247-25');
    expect(formatarDocumento('11222333000181')).toBe('11.222.333/0001-81');
    expect(formatarDocumento('12abc34501de35')).toBe('12.ABC.345/01DE-35');
    expect(formatarCep('30130160')).toBe('30130-160');
  });
});

describe('dados de quem recebe a nota', () => {
  it('aceita dados completos', () => { expect(erroDoComprador(valido())).toBeNull(); });
  it('aponta o primeiro problema', () => {
    expect(erroDoComprador({ ...valido(), nome: 'Jo' })).toMatch(/nome/i);
    expect(erroDoComprador({ ...valido(), documento: '11.222.333/0001-82' })).toMatch(/CPF ou CNPJ/);
    expect(erroDoComprador({ ...valido(), email: 'sem-arroba' })).toMatch(/e-mail/i);
    expect(erroDoComprador({ ...valido(), endereco: { ...valido().endereco, cep: '123' } })).toMatch(/CEP/);
    expect(erroDoComprador({ ...valido(), endereco: { ...valido().endereco, uf: 'XX' } })).toMatch(/estado/i);
    expect(erroDoComprador({ ...valido(), endereco: { ...valido().endereco, numero: ' ' } })).toMatch(/número/i);
  });
  it('reconhece formulário em branco e prepara o envio limpo', () => {
    expect(compradorEmBranco(compradorVazio())).toBe(true);
    expect(compradorEmBranco({ ...compradorVazio(), nome: 'x' })).toBe(false);
    expect(compradorParaEnvio(valido())).toEqual({
      nome: 'Construtora Exemplo Ltda', documento: '11222333000181', email: 'financeiro@exemplo.com.br',
      endereco: { cep: '30130160', logradouro: 'Rua Sergipe', numero: '1014', complemento: '7º andar', bairro: 'Funcionários', cidade: 'Belo Horizonte', uf: 'MG' },
    });
  });
  it('volta os dados gravados para o formulário, formatados', () => {
    const f = compradorDoPedido({ nome: 'Fulano', documento: '52998224725', email: 'a@b.co', endereco: { cep: '01310100', logradouro: 'Av Paulista', numero: '1', complemento: null, bairro: 'Bela Vista', cidade: 'São Paulo', uf: 'SP' } });
    expect(f.documento).toBe('529.982.247-25');
    expect(f.endereco.cep).toBe('01310-100');
    expect(f.endereco.complemento).toBe('');
    expect(compradorEmBranco(compradorDoPedido(null))).toBe(true);
  });
});

describe('situação da nota na tela', () => {
  const nota = (o: Partial<NotaDoPedido>): NotaDoPedido => ({ status: 'autorizada', ambiente: 'producao', numero: '77', link_pdf: null, link_xml: null, motivo: null, tentativas: 1, atualizado_em: '2026-12-27T12:00:00Z', ...o });
  it('diz o que falta quando não há nota', () => {
    expect(situacaoDaNota(null, false).texto).toMatch(/faltam os dados/);
    expect(situacaoDaNota(null, true).texto).toMatch(/ainda não emitida/);
  });
  it('escreve cada situação, e avisa quando é teste', () => {
    expect(situacaoDaNota(nota({}), true)).toEqual({ texto: 'Nota fiscal nº 77 emitida', cls: 'p-ok' });
    expect(situacaoDaNota(nota({ status: 'emitindo' }), true).texto).toMatch(/aguardando a prefeitura/);
    expect(situacaoDaNota(nota({ status: 'negada' }), true).cls).toBe('p-err');
    expect(situacaoDaNota(nota({ status: 'cancelada' }), true).texto).toBe('Nota fiscal nº 77 cancelada');
    expect(situacaoDaNota(nota({ ambiente: 'homologacao' }), true).texto).toMatch(/teste, sem valor fiscal/);
  });
  it('só emite de novo o que não está vivo, e só cancela o que está autorizado', () => {
    expect(podeEmitirNota(null)).toBe(true);
    expect(podeEmitirNota(nota({ status: 'erro' }))).toBe(true);
    expect(podeEmitirNota(nota({ status: 'negada' }))).toBe(true);
    expect(podeEmitirNota(nota({ status: 'autorizada' }))).toBe(false);
    expect(podeEmitirNota(nota({ status: 'emitindo' }))).toBe(false);
    expect(podeEmitirNota(nota({ status: 'autorizada', ambiente: 'homologacao' }))).toBe(true);   // nota de teste pode virar a de produção
    expect(podeCancelarNota(nota({ status: 'autorizada' }))).toBe(true);
    expect(podeCancelarNota(nota({ status: 'cancelamento_negado' }))).toBe(true);
    expect(podeCancelarNota(nota({ status: 'cancelada' }))).toBe(false);
    expect(podeCancelarNota(null)).toBe(false);
  });
  it('só abre links http(s)', () => {
    expect(linkAbreviel('https://api.notagateway.com.br/file/x/pdf')).toBe(true);
    expect(linkAbreviel('javascript:alert(1)')).toBe(false);
    expect(linkAbreviel(null)).toBe(false);
  });
});

describe('configuração e corpo da venda (eNotas Emissor)', () => {
  it('lista o que falta configurar', () => {
    const f = lerConfig(env({}));
    expect(f.ok).toBe(false);
    expect(!f.ok && f.faltam.map(x => x.split(' ')[0])).toEqual(['ENOTAS_API_KEY', 'ENOTAS_AMBIENTE']);
    expect(lerConfig(env({ ...CONFIG_OK, ENOTAS_PRODUTO_EXTRA: '[1]' }))).toMatchObject({ ok: false });
    expect(lerConfig(env({ ...CONFIG_OK, ENOTAS_PRODUTO_EXTRA: '{quebrado' }))).toMatchObject({ ok: false });
    expect(lerConfig(env({ ...CONFIG_OK, ENOTAS_ISS_ALIQUOTA: 'abc' }))).toMatchObject({ ok: false });
    expect(lerConfig(env({ ...CONFIG_OK, ENOTAS_SERVICO_EXTRA: '[1]' }))).toMatchObject({ ok: false });
    expect(lerConfig(env({ ...CONFIG_OK, ENOTAS_SERVICO_EXTRA: '{quebrado' }))).toMatchObject({ ok: false });
  });
  it('sem ENOTAS_AMBIENTE = producao nada é enviado (o eNotas Emissor não tem teste: toda nota é real)', () => {
    const t = lerConfig(env({ ...CONFIG_OK, ENOTAS_AMBIENTE: 'homologacao' }));
    expect(t.ok).toBe(false);
    expect(!t.ok && t.faltam.join(' ')).toMatch(/ENOTAS_AMBIENTE/);
    const p = lerConfig(env({ ...CONFIG_OK, ENOTAS_ISS_ALIQUOTA: '2,5' }));
    expect(p.ok && p.config.ambiente).toBe('producao');
    expect(p.ok && p.config.aliquotaIss).toBe(2.5);
    expect(p.ok && p.config.apiBase).toBe('https://app.enotas.com.br/api');
  });
  it('a alíquota é opcional (vale a do cadastro da empresa no eNotas)', () => {
    const c = lerConfig(env(CONFIG_OK));
    expect(c.ok && c.config.aliquotaIss).toBeNull();
  });
  const cfg = (o: Record<string, string> = {}) => { const l = lerConfig(env({ ...CONFIG_OK, ...o })); if (!l.ok) throw new Error('config'); return l.config as ConfigNota; };
  const pedido = { id_externo: `fcapex-${PEDIDO}`, descricao: 'Plano Empresa anual', valor_centavos: 5350000, comprador: compradorParaEnvio(valido()) };
  const AGORA = new Date('2027-01-05T15:30:00Z');
  it('monta o corpo da venda: cliente e produto dentro, valor em reais, nota na hora', () => {
    const c = montarVenda(pedido, cfg({ ENOTAS_ISS_ALIQUOTA: '2' }), AGORA) as Record<string, any>;
    expect(c).toMatchObject({ idExterno: `fcapex-${PEDIDO}`, valorTotal: 53500, quandoEmitirNFe: 0, enviarNFeCliente: true, meioPagamento: 0, data: '05/01/2027', vencimento: '05/01/2027', aliquotaIss: 2 });
    expect(c.cliente).toMatchObject({ nome: 'Construtora Exemplo Ltda', cpfCnpj: '11222333000181', email: 'financeiro@exemplo.com.br' });
    expect(c.cliente.endereco).toMatchObject({ pais: 'Brasil', uf: 'MG', codigoIbgeUf: 31, cidade: 'Belo Horizonte', cep: '30130160', numero: '1014', complemento: '7º andar' });
    expect(c.produto).toEqual({ nome: 'Licenciamento de uso do software FCapEx', idExterno: ID_PRODUTO, valorTotal: 53500, tipoNFe: 0 });
    expect(c.discriminacao).toBe('Licenciamento de uso do software FCapEx — Plano Empresa anual');
  });
  it('sem alíquota configurada ela não vai no corpo; sem complemento também não', () => {
    const c = montarVenda({ ...pedido, valor_centavos: 14900, comprador: compradorParaEnvio({ ...valido(), documento: '529.982.247-25', endereco: { ...valido().endereco, complemento: '' } }) }, cfg(), AGORA) as Record<string, any>;
    expect('aliquotaIss' in c).toBe(false);
    expect(c.valorTotal).toBe(149);
    expect('complemento' in c.cliente.endereco).toBe(false);
    expect(c.cliente.cpfCnpj).toBe('52998224725');
  });
  it('permite acrescentar campos da venda por segredo (município, retenções) sem mexer no código', () => {
    const c = montarVenda(pedido, cfg({ ENOTAS_SERVICO_EXTRA: '{"municipioPrestacao":{"codigoIbge":3106200},"porcentagemIr":1.5}' }), AGORA) as Record<string, any>;
    expect(c.municipioPrestacao).toEqual({ codigoIbge: 3106200 });
    expect(c.porcentagemIr).toBe(1.5);
  });
  it('permite mandar o código de tributação do serviço dentro do produto por segredo', () => {
    const c = montarVenda(pedido, cfg({ ENOTAS_PRODUTO_EXTRA: '{"codigoTributacaoNacional":{"code":"01.05.01","description":"Licenciamento"},"aliquotaIss":2}' }), AGORA) as Record<string, any>;
    expect(c.produto.codigoTributacaoNacional).toEqual({ code: '01.05.01', description: 'Licenciamento' });
    expect(c.produto.aliquotaIss).toBe(2);
    expect(c.produto.tipoNFe).toBe(0);
    expect(c.produto.valorTotal).toBe(53500);
  });
  it('limita o tamanho da descrição', () => {
    const c = montarVenda({ ...pedido, descricao: 'x'.repeat(900) }, cfg(), AGORA) as Record<string, any>;
    expect(c.discriminacao.length).toBe(400);
  });
  it('a data da venda é a de Brasília (22h de lá ainda é o mesmo dia; 1h UTC é o dia anterior)', () => {
    expect(dataBr(new Date('2027-01-06T01:00:00Z'))).toBe('05/01/2027');
    expect(dataBr(new Date('2027-01-05T03:30:00Z'))).toBe('05/01/2027');
  });
  it('tem o código IBGE dos 27 estados', () => { expect(Object.keys(IBGE_UF).length).toBe(27); expect(IBGE_UF.SP).toBe(35); expect(IBGE_UF.DF).toBe(53); });
});

describe('leitura da resposta de GET /vendas/{id} (nunca afirma "autorizada" sem número da prefeitura)', () => {
  const venda = (nfe: unknown, situacao = 3) => ({ id: 'v1', situacao, valorTotal: 1, nfe });
  it('sem nota ainda, ou nota sem número nem motivo: continua emitindo', () => {
    expect(lerVenda(venda(null)).status).toBe('emitindo');
    expect(lerVenda(venda({ situacao: 7, id: 'n1', prefeitura: null, motivoSituacao: null }))).toMatchObject({ status: 'emitindo', situacaoBruta: 7, numero: null });
    expect(lerVenda(null).status).toBe('emitindo');
    expect(lerVenda('lixo').status).toBe('emitindo');
  });
  it('com número da prefeitura: autorizada, com código e links (só https)', () => {
    const l = lerVenda(venda({ situacao: 2, id: 'n1', prefeitura: { numero: 1234, codigoVerificacao: 'ABC-123', linkPdf: 'http://x.com/n.pdf', linkXml: 'javascript:alert(1)' }, motivoSituacao: null }));
    expect(l).toMatchObject({ status: 'autorizada', numero: '1234', codigo: 'ABC-123', pdf: 'https://x.com/n.pdf', xml: null });
  });
  it('sem número e com motivo: negada, com o motivo curto', () => {
    const l = lerVenda(venda({ situacao: 4, id: 'n1', prefeitura: null, motivoSituacao: '  CNPJ do\ntomador inválido ' }));
    expect(l).toMatchObject({ status: 'negada', motivo: 'CNPJ do tomador inválido' });
  });
  it('a tabela de situações (preenchida depois do primeiro teste real) manda no resultado', () => {
    const tabela = { 9: 'cancelada' as const };
    expect(lerVenda(venda({ situacao: 9, id: 'n1', prefeitura: { numero: '10' } }), tabela).status).toBe('cancelada');
    expect(lerVenda(venda({ situacao: 8, id: 'n1', prefeitura: { numero: '10' } }), tabela).status).toBe('autorizada');
  });
  it('o link só vale em http(s) e sai sempre em https', () => {
    expect(linkEmissao('http://a.com/x')).toBe('https://a.com/x');
    expect(linkEmissao('data:text/html,x')).toBeNull();
    expect(linkEmissao(null)).toBeNull();
  });
});

describe('aviso (webhook) do eNotas', () => {
  it('só trata os quatro estados finais', () => {
    expect(situacaoDoAviso('Autorizada')).toBe('autorizada');
    expect(situacaoDoAviso('Negada')).toBe('negada');
    expect(situacaoDoAviso('Cancelada')).toBe('cancelada');
    expect(situacaoDoAviso('CancelamentoNegado')).toBe('cancelamento_negado');
    expect(situacaoDoAviso('EmProcessoDeAutorizacao')).toBeNull();
    expect(situacaoDoAviso(undefined)).toBeNull();
  });
  it('reconhece só o idExterno criado por nós', () => {
    expect(pedidoDoIdExterno(`fcapex-${PEDIDO}`)).toEqual({ pedido: PEDIDO, ambiente: 'producao' });
    expect(pedidoDoIdExterno(`fcapex-hml-${PEDIDO.toUpperCase()}`)).toEqual({ pedido: PEDIDO, ambiente: 'homologacao' });
    expect(pedidoDoIdExterno(`outro-${PEDIDO}`)).toBeNull();
    expect(pedidoDoIdExterno(`fcapex-${PEDIDO}; drop table pedidos`)).toBeNull();
    expect(pedidoDoIdExterno(null)).toBeNull();
  });
  it('só guarda links http(s) e sempre em https', () => {
    expect(linkSeguro('http://api.notagateway.com.br/file/abc/pdf')).toBe('https://api.notagateway.com.br/file/abc/pdf');
    expect(linkSeguro('https://x.com/a')).toBe('https://x.com/a');
    expect(linkSeguro('javascript:alert(1)')).toBeNull();
    expect(linkSeguro('data:text/html,<b>')).toBeNull();
    expect(linkSeguro('https://x.com/a b')).toBeNull();
    expect(linkSeguro(undefined)).toBeNull();
  });
  it('compara o token sem pressa e as duas cópias dos auxiliares se comportam igual', () => {
    for (const f of [iguaisSemPressa, iguaisEmissao]) {
      expect(f('segredo', 'segredo')).toBe(true);
      expect(f('segredo', 'segredO')).toBe(false);
      expect(f('segredo', 'segredo2')).toBe(false);
      expect(f('', 'segredo')).toBe(false);
    }
    for (const f of [motivoCurto, motivoEmissao]) {
      expect(f('  linha 1\n\n linha 2  ')).toBe('linha 1 linha 2');
      expect(f('x'.repeat(500)).length).toBe(300);
      expect(f(null)).toBe('');
    }
  });
});

describe('o que não pode regredir nas funções e no banco', () => {
  it('a função de aviso exige o token e fica sem JWT só porque confere o x-token', () => {
    expect(funcaoAviso).toMatch(/x-token/);
    expect(funcaoAviso).toMatch(/iguaisSemPressa\(req\.headers\.get\('x-token'\)/);
    expect(funcaoAviso).toMatch(/Verify JWT" DESLIGADO/);
  });
  it('a função de emissão só deixa o servidor emitir; cancelar é do operador', () => {
    expect(funcaoEmissao).toMatch(/if \(acao === 'cancelar' && interno\) return resposta\(403/);
    expect(funcaoEmissao).toMatch(/eh_operador/);
    expect(funcaoEmissao).toMatch(/Verify JWT" LIGADO/);
  });
  it('a função de emissão fala com a API de Vendas do eNotas Emissor e não manda nota sem a configuração', () => {
    expect(funcaoEmissao).toMatch(/\/vendas`/);
    expect(funcaoEmissao).toMatch(/\/cancelar`/);
    expect(funcaoEmissao).toMatch(/acao !== 'consultar'/);
    expect(funcaoEmissao).toMatch(/if \(!lida\.ok\) return resposta\(503/);
    expect(funcaoEmissao.indexOf('if (!lida.ok)')).toBeLessThan(funcaoEmissao.indexOf("rpc('preparar_nota'"));
  });
  it('o aviso do pagamento pede a nota depois de salvar o pagamento e nunca falha por causa dela', () => {
    expect(funcaoPagamento).toMatch(/\['aplicado', 'pago_sem_contrato', 'pago_apos_cancelar'\]\.includes/);
    expect(funcaoPagamento).toMatch(/\.catch\(\(\) => undefined\)/);
    expect(funcaoPagamento.indexOf('registrar_pagamento_mp')).toBeLessThan(funcaoPagamento.indexOf('nota-fiscal'));
  });
  it('a tabela de notas é fechada e as funções internas só valem para a chave de serviço', () => {
    expect(migracao52).toMatch(/alter table public\.notas_fiscais enable row level security/);
    expect(migracao52).toMatch(/revoke all on public\.notas_fiscais from anon, authenticated/);
    for (const f of ['preparar_nota(uuid, text, uuid)', 'registrar_nota(uuid, text, text, text, text, text, text, text)', 'preparar_cancelamento_nota(uuid, uuid)']) {
      expect(migracao52).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(migracao52).toContain(`grant execute on function public.${f} to service_role;`);
    }
  });
  it('a auditoria da migração não guarda os dados do comprador', () => {
    const trecho = migracao52.slice(migracao52.indexOf("perform public.registrar_auditoria('dados_nota'"));
    expect(trecho.slice(0, 200)).toMatch(/jsonb_build_object\('pedido', p\.id\)/);
  });
});
