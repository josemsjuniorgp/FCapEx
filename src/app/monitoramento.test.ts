import { describe, expect, it } from 'vitest';
import { iniciarMonitoramento, limparEvento, monitoramentoAtivo, registrarErro } from './monitoramento';

describe('monitoramento de erros', () => {
  it('sem DSN não liga e não carrega nada', async () => {
    expect(await iniciarMonitoramento({})).toBe(false);
    expect(await iniciarMonitoramento({ VITE_SENTRY_DSN: '   ' })).toBe(false);
    expect(monitoramentoAtivo()).toBe(false);
    expect(() => registrarErro(new Error('x'))).not.toThrow();
  });
  it('limpa o evento: tira usuário, extras, cabeçalhos, cookies, corpo, trilha e os parâmetros da página', () => {
    const ev = limparEvento({
      user: { email: 'a@b.com', ip_address: '1.2.3.4' }, extra: { projeto: 'Planta Nova' }, contexts: { device: {} }, server_name: 'x',
      breadcrumbs: [{ message: 'clicou em Salvar' }],
      request: { url: 'https://www.fcapex.com.br/projeto/abc/cronograma?token=segredo#x', headers: { cookie: 'c' }, cookies: { a: '1' }, data: 'corpo', query_string: 'token=1' },
      exception: { values: [{ value: 'Falha' }] },
    });
    expect(ev.user).toBeUndefined(); expect(ev.extra).toBeUndefined(); expect(ev.contexts).toBeUndefined(); expect(ev.server_name).toBeUndefined();
    expect(ev.breadcrumbs).toEqual([]);
    expect(ev.request).toEqual({ url: 'https://www.fcapex.com.br/projeto/abc/cronograma' });
    expect(ev.exception!.values![0].value).toBe('Falha');
  });
  it('corta mensagens longas', () => {
    const ev = limparEvento({ exception: { values: [{ value: 'x'.repeat(1000) }] }, message: 'y'.repeat(500) });
    expect(ev.exception!.values![0].value!.length).toBe(301);
    expect(ev.message!.length).toBe(301);
  });
  it('evento sem pedido nem exceção passa sem erro', () => {
    expect(() => limparEvento({})).not.toThrow();
  });
});
