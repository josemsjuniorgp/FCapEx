import { describe, expect, it } from 'vitest';
import { assinaturaEmAndamento, avisoDaRenovacao, erroDaAssinatura, erroDaRenovacao, mensagemParaCliente, nomeDaRenovacao, periodoDaAssinatura, podeAtualizarSituacao, podeCancelarAssinatura, podeGerarLinkAssinatura, situacaoDaAssinatura } from './assinatura';
import { valorDaRenovacao } from './precos';
// as regras do Mercado Pago moram nas funções de servidor, mas não dependem de Deno: dá para testar aqui
import { idDeAssinaturaValido, registroDaAssinatura, registroDaCobranca } from '../../supabase/functions/cobranca-webhook/assinatura';
import { iguaisSemPressa, jaCanceladaNoMercadoPago, montarAssinatura, motivoCurto, motivoDaAssinatura, registroDaAssinatura as leitorDaFuncaoAssinatura, resumoDaAtualizacao, idDeAssinaturaValido as idValidoDaFuncao } from '../../supabase/functions/assinatura/mp';
import migracao53 from '../../supabase/migrations/20261222000053_assinatura_mensal.sql?raw';
import migracao54 from '../../supabase/migrations/20261227000054_renovacao_individual_e_anual.sql?raw';
import funcaoAssinatura from '../../supabase/functions/assinatura/index.ts?raw';
import funcaoAviso from '../../supabase/functions/cobranca-webhook/index.ts?raw';

const ASS = '3f2b8a4e-1c5d-4e6f-8a9b-0c1d2e3f4a5b';
const MP = '2c938084726fca480172750000000000';

describe('situação da assinatura no painel', () => {
  const base = { link_assinatura: null as string | null, proxima_cobranca: null as string | null, inicio_em: null as string | null, ultima_falha: null as string | null, mensalidades_pagas: 0 };
  it('aguardando: primeiro falta o link, depois falta o cartão do cliente', () => {
    expect(situacaoDaAssinatura({ ...base, status: 'aguardando' }).texto).toBe('Falta gerar o link');
    const s = situacaoDaAssinatura({ ...base, status: 'aguardando', link_assinatura: 'https://mp/x' });
    expect(s.texto).toBe('Aguardando o cartão do cliente');
    expect(s.detalhe).toMatch(/e-mail informado/);
  });
  it('ativa: mostra a próxima cobrança e destaca a falha da última tentativa', () => {
    const ok = situacaoDaAssinatura({ ...base, status: 'ativa', proxima_cobranca: '2027-01-15T12:00:00Z' });
    expect(ok.cls).toBe('p-ok');
    expect(ok.detalhe).toContain('15/01/2027');
    const falha = situacaoDaAssinatura({ ...base, status: 'ativa', ultima_falha: 'Cobrança rejected em 10/01/2027.' });
    expect(falha.cls).toBe('p-warn');
    expect(falha.detalhe).toMatch(/Atenção: Cobrança rejected/);
    expect(situacaoDaAssinatura({ ...base, status: 'ativa', inicio_em: '2027-03-01T03:00:00Z' }).detalhe).toMatch(/primeira cobrança é em 01\/03\/2027/);
  });
  it('pausada pede atenção e cancelada explica que o plano pago continua', () => {
    expect(situacaoDaAssinatura({ ...base, status: 'pausada' }).cls).toBe('p-err');
    expect(situacaoDaAssinatura({ ...base, status: 'cancelada' }).detalhe).toMatch(/plano já pago vale até o fim do período/);
  });
  it('quando se pode gerar o link e cancelar', () => {
    expect(podeGerarLinkAssinatura({ status: 'aguardando', link_assinatura: null })).toBe(true);
    expect(podeGerarLinkAssinatura({ status: 'aguardando', link_assinatura: 'https://x' })).toBe(false);
    expect(podeGerarLinkAssinatura({ status: 'ativa', link_assinatura: null })).toBe(false);
    expect(podeCancelarAssinatura({ status: 'ativa' })).toBe(true);
    expect(podeCancelarAssinatura({ status: 'cancelada' })).toBe(false);
    expect(assinaturaEmAndamento({ status: 'pausada' })).toBe(true);
    expect(assinaturaEmAndamento({ status: 'cancelada' })).toBe(false);
  });
});

describe('conferência do pedido de assinatura', () => {
  const ok = { padrao: 6, premium: 4, valorCentavos: 470000, email: 'cliente@empresa.com' };
  it('aceita um pedido completo', () => { expect(erroDaAssinatura(ok)).toBeNull(); });
  it('exige no mínimo 10 usuários, valor e e-mail', () => {
    expect(erroDaAssinatura({ ...ok, padrao: 5, premium: 4 })).toMatch(/mínimo 10 usuários/);
    expect(erroDaAssinatura({ ...ok, valorCentavos: null })).toMatch(/valor mensal válido/);
    expect(erroDaAssinatura({ ...ok, valorCentavos: 0 })).toMatch(/valor mensal válido/);
    expect(erroDaAssinatura({ ...ok, email: 'sem-arroba' })).toMatch(/e-mail da conta do Mercado Pago/);
    expect(erroDaAssinatura({ ...ok, email: ' ' })).toMatch(/e-mail da conta do Mercado Pago/);
  });
});

describe('corpo da assinatura enviada ao Mercado Pago', () => {
  const a = { id: ASS, valor_centavos: 470000, pagador_email: 'cliente@empresa.com', inicio: null as string | null };
  it('cria a assinatura PENDENTE, mensal, em reais, com o id como referência', () => {
    const c = montarAssinatura(a, { site: 'https://www.fcapex.com.br/' });
    expect(c).toMatchObject({ status: 'pending', external_reference: ASS, payer_email: 'cliente@empresa.com', back_url: 'https://www.fcapex.com.br/plano' });
    expect(c.auto_recurring).toEqual({ frequency: 1, frequency_type: 'months', transaction_amount: 4700, currency_id: 'BRL' });
    expect(String(c.reason).length).toBeLessThanOrEqual(60);
  });
  it('nunca manda cartão (a assinatura pendente não aceita) nem dado pessoal na referência', () => {
    const c = JSON.stringify(montarAssinatura(a, { site: 'https://x/' }));
    expect(c).not.toMatch(/card_token|account_money/);
    expect(montarAssinatura(a, { site: 'https://x/' }).external_reference).not.toContain('@');
  });
  it('com plano em vigor, a primeira cobrança é na data pedida; data inválida é ignorada', () => {
    const c = montarAssinatura({ ...a, inicio: '2027-02-10T15:00:00.000Z' }, { site: 'https://x/' });
    expect((c.auto_recurring as Record<string, unknown>).start_date).toBe('2027-02-10T15:00:00.000Z');
    expect((montarAssinatura({ ...a, inicio: 'ontem' }, { site: 'https://x/' }).auto_recurring as Record<string, unknown>).start_date).toBeUndefined();
  });
  it('compara a chave de serviço em tempo constante e encurta o motivo', () => {
    expect(iguaisSemPressa('Bearer abc', 'Bearer abc')).toBe(true);
    expect(iguaisSemPressa('Bearer abc', 'Bearer abd')).toBe(false);
    expect(iguaisSemPressa('a', 'ab')).toBe(false);
    expect(motivoCurto('  linha 1\n\nlinha 2  ')).toBe('linha 1 linha 2');
    expect(motivoCurto('x'.repeat(500)).length).toBe(300);
  });
});

describe('avisos de assinatura do Mercado Pago', () => {
  it('identificador de assinatura: só letras e números (vai no caminho da consulta)', () => {
    expect(idDeAssinaturaValido(MP)).toBe(true);
    expect(idDeAssinaturaValido('../v1/payments/1')).toBe(false);
    expect(idDeAssinaturaValido('abc')).toBe(false);
    expect(idDeAssinaturaValido('a'.repeat(65))).toBe(false);
  });
  it('lê a assinatura consultada na API', () => {
    const r = registroDaAssinatura({ id: MP, status: 'authorized', external_reference: ASS.toUpperCase(), next_payment_date: '2027-01-15T10:00:00.000-03:00', auto_recurring: { transaction_amount: 4700.5, currency_id: 'BRL' } });
    expect(r).toEqual({ assinatura: ASS, mp_id: MP, status: 'authorized', valor_centavos: 470050, proxima: '2027-01-15T13:00:00.000Z' });
  });
  it('sem a nossa referência a assinatura fica sem dono (a função procura pelo id do Mercado Pago)', () => {
    expect(registroDaAssinatura({ id: MP, status: 'paused', external_reference: 'qualquer coisa' })?.assinatura).toBeNull();
    expect(registroDaAssinatura({ id: MP, status: 'paused' })?.valor_centavos).toBeNull();
  });
  it('recusa assinatura sem id, sem situação ou em outra moeda', () => {
    expect(registroDaAssinatura({ status: 'authorized' })).toBeNull();
    expect(registroDaAssinatura({ id: MP })).toBeNull();
    expect(registroDaAssinatura({ id: MP, status: 'authorized', auto_recurring: { currency_id: 'USD' } })).toBeNull();
  });
  it('data da próxima cobrança inválida vira nada', () => {
    expect(registroDaAssinatura({ id: MP, status: 'authorized', next_payment_date: 'amanhã' })?.proxima).toBeNull();
  });
  it('lê a cobrança mensal: assinatura dona e pagamento a consultar', () => {
    expect(registroDaCobranca({ id: 6114264375, preapproval_id: MP, external_reference: ASS, payment: { id: 19951521071, status: 'approved' } }))
      .toEqual({ assinatura: ASS, mp_assinatura_id: MP, pagamento: '19951521071' });
    expect(registroDaCobranca({ id: 1, preapproval_id: MP, external_reference: 23546246234 as unknown as string, payment: { id: 5 } }))
      .toEqual({ assinatura: null, mp_assinatura_id: MP, pagamento: '5' });
  });
  it('cobrança agendada, ainda sem pagamento, não é tratada', () => {
    expect(registroDaCobranca({ id: 1, preapproval_id: MP, external_reference: ASS, status: 'scheduled' })).toBeNull();
    expect(registroDaCobranca({ id: 1, payment: { id: 'abc' } })).toBeNull();
    expect(registroDaCobranca({ id: 1, payment: { id: null } })).toBeNull();
  });
});

describe('o que a migração e as funções de assinatura garantem', () => {
  it('as tabelas e funções internas ficam fechadas a quem usa o app', () => {
    expect(migracao53).toMatch(/revoke all on public\.assinaturas from anon, authenticated/);
    expect(migracao53).toMatch(/enable row level security/);
    for (const f of ['registrar_assinatura_mp', 'registrar_cobranca_assinatura', 'preparar_assinatura_link', 'registrar_assinatura_link', 'preparar_cancelamento_assinatura', 'assinatura_do_mp']) {
      expect(migracao53).toMatch(new RegExp(`revoke execute on function public\\.${f}\\([^)]*\\) from public, anon, authenticated`));
    }
    expect(migracao53).toMatch(/grant execute on function public\.registrar_cobranca_assinatura\([^)]*\) to service_role/);
  });
  it('só uma assinatura em andamento por empresa e o mínimo de 10 usuários no próprio banco', () => {
    expect(migracao53).toMatch(/create unique index assinaturas_uma_em_andamento[^;]*where status in \('aguardando', 'ativa', 'pausada'\)/);
    expect(migracao53).toMatch(/usuarios_padrao \+ usuarios_premium >= 10/);
  });
  it('recusada não cria pedido; cancelada nunca volta; valor vem do banco e não do Mercado Pago', () => {
    expect(migracao53).toMatch(/if p_status <> 'approved' then[\s\S]*return jsonb_build_object\('resultado', 'tentativa_registrada'\)/);
    expect(migracao53).toMatch(/if a\.status = 'cancelada' then return jsonb_build_object\('resultado', 'ja_cancelada'\)/);
    expect(migracao53).toMatch(/a\.valor_centavos, 1, left\(a\.descricao/);
  });
  it('a auditoria não leva o e-mail do pagador nem os dados do comprador', () => {
    const trecho = migracao53.slice(migracao53.indexOf("registrar_auditoria('gerar_assinatura'"), migracao53.indexOf("registrar_auditoria('gerar_assinatura'") + 260);
    expect(trecho).not.toMatch(/email|comprador/);
    expect(migracao53).toMatch(/'cancelar_assinatura'[\s\S]{0,200}jsonb_build_object\('assinatura', a\.id, 'valor_centavos', a\.valor_centavos\)/);
  });
  it('a função assinatura só serve a quem opera a plataforma e nunca à chave de serviço', () => {
    expect(funcaoAssinatura).toMatch(/eh_operador/);
    expect(funcaoAssinatura).toMatch(/iguaisSemPressa\(auth, `Bearer \$\{SERVICO\}`\)\) return resposta\(403/);
    expect(funcaoAssinatura).toMatch(/Verify JWT" LIGADO/);
  });
  it('a assinatura só é cancelada aqui depois de o Mercado Pago aceitar', () => {
    const i = funcaoAssinatura.indexOf("method: 'PUT'"), j = funcaoAssinatura.indexOf("registrar_assinatura_mp", i);   // o registro que vem DEPOIS do PUT (o de "atualizar" fica antes)
    expect(i).toBeGreaterThan(0); expect(j).toBeGreaterThan(i);
    expect(funcaoAssinatura).toMatch(/recusou o cancelamento[\s\S]*return resposta\(502/);
  });
  it('o aviso confere a assinatura antes de qualquer tópico e consulta a API em vez de confiar no aviso', () => {
    expect(funcaoAviso.indexOf('assinaturaValida({')).toBeLessThan(funcaoAviso.indexOf("tipo === 'subscription_preapproval'"));
    expect(funcaoAviso).toMatch(/consultar\(`\/preapproval\/\$\{dataId\}`\)/);
    expect(funcaoAviso).toMatch(/consultar\(`\/authorized_payments\/\$\{dataId\}`\)/);
    expect(funcaoAviso).toMatch(/consultar\(`\/v1\/payments\/\$\{cob\.pagamento\}`\)/);
  });
  it('a mensalidade aprovada também pede a nota fiscal, só quando é a primeira vez', () => {
    expect(funcaoAviso).toMatch(/pedirNotaSePreciso\(res\.resultado, res\.pedido\)/);
    expect(funcaoAviso).toMatch(/\['aplicado', 'pago_sem_contrato', 'pago_apos_cancelar'\]/);
  });
});

describe('renovação no cartão: Individual e Empresa, automática ou mensal', () => {
  it('assinatura que o Mercado Pago já cancelou (400 "cancelled preapproval") conta como cancelada; outros erros continuam recusando', () => {
    expect(jaCanceladaNoMercadoPago(400, '{"message":"You can not modify a cancelled preapproval.","status":400}')).toBe(true);
    expect(jaCanceladaNoMercadoPago(400, 'You can not modify a canceled preapproval')).toBe(true);
    expect(jaCanceladaNoMercadoPago(400, '{"message":"Invalid request"}')).toBe(false);
    expect(jaCanceladaNoMercadoPago(500, 'cancelled preapproval')).toBe(false);
    expect(jaCanceladaNoMercadoPago(404, 'Preapproval not found')).toBe(false);
    expect(funcaoAssinatura).toMatch(/jaCanceladaNoMercadoPago\(r\.status, texto\)/);
  });
  it('a primeira cobrança do cartão não pode ficar a mais de 800 dias (a janela do banco): avisa antes de enviar', () => {
    const agora = Date.parse('2026-12-28T12:00:00Z'), base = { plano: 'individual' as const, padrao: 0, premium: 0, valorCentavos: 199000, email: 'a@b.co', agora };
    expect(erroDaRenovacao({ ...base, primeiraCobranca: '2027-12-28T15:00:00Z' })).toBeNull();
    expect(erroDaRenovacao({ ...base, primeiraCobranca: '2028-12-28T15:00:00Z' })).toBeNull();
    expect(erroDaRenovacao({ ...base, primeiraCobranca: '2029-12-28T15:00:00Z' })).toMatch(/mais de 2 anos/);
    expect(erroDaRenovacao({ ...base, primeiraCobranca: null })).toBeNull();
  });
  it('preços sugeridos: Individual R$ 1.990 (12 meses) e R$ 169,90 (mensal); Empresa como antes', () => {
    expect(valorDaRenovacao({ plano: 'individual', meses: 12, padrao: 0, premium: 0 })).toBe(199000);
    expect(valorDaRenovacao({ plano: 'individual', meses: 1, padrao: 0, premium: 0 })).toBe(16990);
    expect(valorDaRenovacao({ plano: 'empresa', meses: 1, padrao: 6, premium: 4 })).toBe(470000);
    expect(valorDaRenovacao({ plano: 'empresa', meses: 12, padrao: 6, premium: 4 })).toBe(4700000);
  });
  it('o Mercado Pago cobra a cada 12 meses na automática e todo mês na mensal, e o cliente lê o motivo', () => {
    const a = { id: ASS, valor_centavos: 149000, pagador_email: 'c@e.com', inicio: '2027-12-27T15:00:00.000Z' };
    expect(montarAssinatura({ ...a, plano: 'individual', meses: 12 }, { site: 'https://x/' }).auto_recurring).toEqual({ frequency: 12, frequency_type: 'months', transaction_amount: 1490, currency_id: 'BRL', start_date: '2027-12-27T15:00:00.000Z' });
    expect((montarAssinatura({ ...a, plano: 'individual', meses: 1, valor_centavos: 16990, inicio: null }, { site: 'https://x/' }).auto_recurring as Record<string, unknown>).frequency).toBe(1);
    expect((montarAssinatura({ ...a, inicio: null }, { site: 'https://x/' }).auto_recurring as Record<string, unknown>).frequency).toBe(1);   // sem plano e período (banco antigo): mensal
    expect(motivoDaAssinatura('individual', 12)).toBe('FCapEx Individual · renovação anual no cartão');
    expect(motivoDaAssinatura('individual', 1)).toBe('FCapEx Individual · mensal no cartão');
    expect(motivoDaAssinatura('empresa', 12)).toBe('FCapEx Empresa · renovação anual no cartão');
    expect(motivoDaAssinatura()).toBe('FCapEx Empresa · mensal');
    for (const p of ['individual', 'empresa'] as const) for (const m of [1, 12] as const) expect(motivoDaAssinatura(p, m).length).toBeLessThanOrEqual(60);
  });
  it('confere o pedido: vagas só contam no Empresa; valor e e-mail sempre', () => {
    const ok = { plano: 'individual' as const, padrao: 0, premium: 0, valorCentavos: 149000, email: 'cliente@empresa.com' };
    expect(erroDaRenovacao(ok)).toBeNull();
    expect(erroDaRenovacao({ ...ok, plano: 'empresa', padrao: 5, premium: 4 })).toMatch(/no mínimo 10 usuários/);
    expect(erroDaRenovacao({ ...ok, plano: 'empresa', padrao: 6, premium: 4 })).toBeNull();
    expect(erroDaRenovacao({ ...ok, valorCentavos: null })).toMatch(/valor válido/);
    expect(erroDaRenovacao({ ...ok, email: 'sem-arroba' })).toMatch(/e-mail da conta do Mercado Pago/);
  });
  it('nome e período da renovação', () => {
    expect(nomeDaRenovacao({ meses: 12 })).toBe('Renovação automática');
    expect(nomeDaRenovacao({ meses: 1 })).toBe('Renovação mensal');
    expect(periodoDaAssinatura({ meses: 12 })).toBe('por ano');
    expect(periodoDaAssinatura({ meses: 1 })).toBe('por mês');
  });
  it('o aviso da renovação automática deixa claro: 2 links, renovação à vista e sem parcelas, data e cancelamento', () => {
    const a = avisoDaRenovacao({ plano: 'individual', tipo: 'automatica', valorPrimeiroAno: 149000, parcelas: 12, valorRenovacao: 149000, primeiraCobranca: '2027-12-27T15:00:00.000Z' });
    const texto = [a.titulo, ...a.linhas].join(' ');
    expect(texto).toMatch(/2 links/);
    expect(texto).toMatch(/até 12x/);
    expect(texto).toMatch(/R\$ 1\.490,00 À VISTA/);
    expect(texto).toMatch(/sem parcelas/);
    expect(texto).toMatch(/27\/12\/2027/);
    expect(texto).toMatch(/a cada 12 meses/);
    expect(texto).toMatch(/até cancelar/);
  });
  it('o aviso da renovação mensal diz que o cartão é cobrado todo mês, sem parcelas', () => {
    const a = avisoDaRenovacao({ plano: 'individual', tipo: 'mensal', valorPrimeiroAno: null, parcelas: 1, valorRenovacao: 16990, primeiraCobranca: null });
    const texto = [a.titulo, ...a.linhas].join(' ');
    expect(texto).toMatch(/R\$ 169,90 por mês/);
    expect(texto).toMatch(/assim que o cliente confirmar o cartão/);
    expect(texto).toMatch(/Não há parcelamento/);
    expect(avisoDaRenovacao({ plano: 'empresa', tipo: 'mensal', valorPrimeiroAno: null, parcelas: 1, valorRenovacao: 470000, primeiraCobranca: '2027-02-10T15:00:00.000Z' }).linhas.join(' ')).toMatch(/em 10\/02\/2027/);
  });
  it('a mensagem ao cliente traz os links, os valores, a data e como cancelar', () => {
    const m = mensagemParaCliente({ plano: 'individual', tipo: 'automatica', valorPrimeiroAno: 149000, parcelas: 12, valorRenovacao: 149000, primeiraCobranca: '2027-12-27T15:00:00.000Z',
      linkPrimeiroAno: 'https://mp/pagar/1', linkRenovacao: 'https://mp/assinar/2', emailMercadoPago: 'cliente@empresa.com' });
    expect(m).toContain('https://mp/pagar/1'); expect(m).toContain('https://mp/assinar/2');
    expect(m).toMatch(/R\$ 1\.490,00/); expect(m).toMatch(/em até 12x/); expect(m).toMatch(/à vista \(sem parcelas\)/);
    expect(m).toMatch(/27\/12\/2027/); expect(m).toMatch(/cliente@empresa\.com/); expect(m).toMatch(/até você cancelar/); expect(m).toMatch(/avisar a nossa equipe/);
    const mensal = mensagemParaCliente({ plano: 'individual', tipo: 'mensal', valorPrimeiroAno: null, parcelas: 1, valorRenovacao: 16990, primeiraCobranca: null, linkPrimeiroAno: null, linkRenovacao: 'https://mp/assinar/3', emailMercadoPago: 'c@e.com' });
    expect(mensal).toContain('https://mp/assinar/3'); expect(mensal).toMatch(/R\$ 169,90 por mês/); expect(mensal).not.toMatch(/Pagamento do primeiro ano/);
  });
});

describe('o que a migração 54 garante', () => {
  it('as funções novas ficam abertas só ao operador logado e as internas só à chave de serviço', () => {
    expect(migracao54).toMatch(/revoke execute on function public\.criar_renovacao\([^)]*\) from public, anon;\s*grant execute on function public\.criar_renovacao\([^)]*\) to authenticated/);
    expect(migracao54).toMatch(/revoke execute on function public\.listar_renovacoes\([^)]*\) from public, anon;\s*grant execute on function public\.listar_renovacoes\([^)]*\) to authenticated/);
    for (const f of ['preparar_assinatura_link', 'registrar_cobranca_assinatura']) {
      expect(migracao54).toMatch(new RegExp(`revoke execute on function public\\.${f}\\([^)]*\\) from public, anon, authenticated;\\s*grant execute on function public\\.${f}\\([^)]*\\) to service_role`));
    }
    expect(migracao54).toMatch(/if not public\.eh_operador\(\) then raise exception 'Sem permissão'/);
  });
  it('não deixa trocar de plano com o outro em vigor, nem criar duas renovações em andamento', () => {
    expect(migracao54).toMatch(/e\.plano <> p_plano and e\.plano_fim is not null and e\.plano_fim > now\(\)/);
    expect(migracao54).toMatch(/status in \('aguardando', 'ativa', 'pausada'\)\) then\s*raise exception 'Esta empresa já tem uma renovação em andamento/);
  });
  it('a auditoria não leva o e-mail do pagador nem os dados do comprador', () => {
    const i = migracao54.indexOf("registrar_auditoria('gerar_assinatura'");
    expect(migracao54.slice(i, i + 260)).not.toMatch(/email|comprador/);
  });
  it('o valor das renovações vem do banco; recusada ainda não cria pedido (a regra da 53 segue valendo)', () => {
    expect(migracao54).toMatch(/16990::bigint/);
    expect(migracao54).toMatch(/if p_status <> 'approved' then[\s\S]*'tentativa_registrada'/);
  });
  it('a função assinatura repassa plano e período do banco ao Mercado Pago', () => {
    expect(funcaoAssinatura).toMatch(/meses: prep\.meses === 12 \? 12 : 1/);
    expect(funcaoAssinatura).toMatch(/plano: prep\.plano === 'individual' \? 'individual' : 'empresa'/);
  });
});

describe('atualizar a situação da renovação na hora (botão "Atualizar situação")', () => {
  it('o botão só aparece quando a assinatura já existe no Mercado Pago e não está cancelada', () => {
    expect(podeAtualizarSituacao({ status: 'aguardando', link_assinatura: null })).toBe(false);   // ainda sem link: nada a consultar
    expect(podeAtualizarSituacao({ status: 'aguardando', link_assinatura: 'https://mp/x' })).toBe(true);
    expect(podeAtualizarSituacao({ status: 'ativa', link_assinatura: 'https://mp/x' })).toBe(true);
    expect(podeAtualizarSituacao({ status: 'pausada', link_assinatura: 'https://mp/x' })).toBe(true);
    expect(podeAtualizarSituacao({ status: 'cancelada', link_assinatura: 'https://mp/x' })).toBe(false);
  });
  const amostras = [
    { id: '2c938084726fca480172750000000000', status: 'authorized', external_reference: ASS, next_payment_date: '2027-01-28T12:00:00.000-03:00', auto_recurring: { transaction_amount: 169.9, currency_id: 'BRL' } },
    { id: 'abcdef1234567890', status: 'paused', external_reference: ASS.toUpperCase(), auto_recurring: { transaction_amount: 5, currency_id: 'BRL' } },
    { id: 'abcdef1234567890', status: 'pending', external_reference: 'nao-e-uuid', next_payment_date: 'ontem' },
    { id: 'abcdef1234567890', status: 'authorized', auto_recurring: { currency_id: 'USD', transaction_amount: 9 } },
    { status: 'authorized' }, { id: 'x' },
  ];
  it('a função assinatura lê a situação exatamente como o aviso automático (cópia conferida)', () => {
    for (const a of amostras) expect(leitorDaFuncaoAssinatura(a)).toEqual(registroDaAssinatura(a));
    for (const t of ['2c938084726fca480172750000000000', 'curto', '../etc', 'a b c d e f g h', 'x'.repeat(65)]) expect(idValidoDaFuncao(t)).toBe(idDeAssinaturaValido(t));
  });
  it('as frases dizem o que aconteceu, sem prometer o que não foi feito', () => {
    expect(resumoDaAtualizacao('atualizada', 'ativa')).toBe('Situação atualizada: assinatura ativa.');
    expect(resumoDaAtualizacao('atualizada', 'pausada')).toMatch(/pausada/);
    expect(resumoDaAtualizacao('atualizada', 'cancelada')).toMatch(/cancelada/);
    expect(resumoDaAtualizacao('ja_cancelada')).toMatch(/já estava cancelada/);
    for (const r of ['fora_de_ordem', 'assinatura_de_outra', 'situacao_sem_tratamento']) expect(resumoDaAtualizacao(r)).toMatch(/Nada foi alterado/);
    expect(resumoDaAtualizacao('qualquer-outra')).toMatch(/Não consegui/);
  });
  it('a função só lê a assinatura no Mercado Pago (GET) e registra pela mesma regra do aviso; só quem opera, nunca a chave de serviço', () => {
    const i = funcaoAssinatura.indexOf("if (acao === 'atualizar')");
    const bloco = funcaoAssinatura.slice(i, funcaoAssinatura.indexOf("if (acao === 'cancelar')"));
    expect(bloco).toMatch(/fetch\(`\$\{apiBase\}\/preapproval\/\$\{mpId\}`, \{ headers: cabecalho \}\)/);
    expect(bloco).not.toMatch(/method: 'PUT'|method: 'POST'/);
    expect(bloco).toMatch(/preparar_cancelamento_assinatura/);          // só leitura: devolve o identificador
    expect(bloco).toMatch(/rpc\('registrar_assinatura_mp'/);
    expect(bloco).not.toMatch(/p_operador/);                             // não é cancelamento: nada de auditoria de cancelar
    expect(bloco).toMatch(/reg\.mp_id !== mpId/);                        // a resposta precisa ser da assinatura pedida
    expect(i).toBeGreaterThan(funcaoAssinatura.indexOf('eh_operador'));  // depois da conferência de quem chama
    expect(funcaoAssinatura.indexOf('iguaisSemPressa(auth')).toBeLessThan(i);
  });
  it('não renova plano nem emite nota por este caminho', () => {
    const i = funcaoAssinatura.indexOf("if (acao === 'atualizar')");
    const bloco = funcaoAssinatura.slice(i, funcaoAssinatura.indexOf("if (acao === 'cancelar')"));
    expect(bloco).not.toMatch(/registrar_cobranca_assinatura|registrar_pagamento_mp|nota/);
  });
});
