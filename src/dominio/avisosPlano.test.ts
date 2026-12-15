import { describe, expect, it } from 'vitest';
// o texto dos e-mails de fim de plano mora na função de servidor, mas não depende de Deno: dá para testar aqui
import { dataBr, montarMensagem, type AvisoPlano } from '../../supabase/functions/avisos-plano/mensagem';

const base: AvisoPlano = { empresa_nome: 'Construtora <Alfa> & Cia', plano: 'individual', tipo: 'leitura', dias: 7, dias_restantes: 5, data_evento: '2027-03-15' };

describe('e-mails de fim de plano', () => {
  it('formata a data em dia/mês/ano', () => { expect(dataBr('2027-03-05')).toBe('05/03/2027'); });
  it('aviso do somente leitura (Individual): data, dias reais, 3 meses e novos avisos', () => {
    const m = montarMensagem(base);
    expect(m.assunto).toBe('[FCapEx] Seu plano termina em 5 dias: o acesso passará a somente leitura em 15/03/2027');
    expect(m.texto).toContain('somente leitura por 3 meses');
    expect(m.texto).toContain('30, 7 e 1 dia antes');
    expect(m.texto).toContain('contato@fcapex.com.br');
  });
  it('1 dia no singular', () => {
    expect(montarMensagem({ ...base, dias: 1, dias_restantes: 1 }).assunto).toContain('termina em 1 dia:');
  });
  it('plano Empresa: promete aviso antes de apagar, sem falar em 3 meses', () => {
    const t = montarMensagem({ ...base, plano: 'empresa' }).texto;
    expect(t).toContain('Nenhum dado é apagado sem aviso prévio');
    expect(t).not.toContain('3 meses');
  });
  it('aviso da exclusão: data, como baixar e como renovar', () => {
    const m = montarMensagem({ ...base, tipo: 'exclusao', dias: 30, dias_restantes: 28, data_evento: '2027-06-15' });
    expect(m.assunto).toBe('[FCapEx] Seus dados serão excluídos em 28 dias (15/06/2027)');
    expect(m.texto).toContain('Exportar Excel');
    expect(m.texto).toContain('renove o plano');
  });
  it('o HTML escapa o nome da empresa', () => {
    const h = montarMensagem(base).html;
    expect(h).toContain('Construtora &lt;Alfa&gt; &amp; Cia');
    expect(h).not.toContain('<Alfa>');
  });
});

describe('e-mail de conta Grátis inativa', () => {
  const inat: AvisoPlano = { empresa_nome: 'Ana Souza', plano: 'gratis', tipo: 'inatividade', dias: 7, dias_restantes: 7, data_evento: '2027-03-15', dias_sem_acesso: 24 };
  it('diz quantos dias sem acesso, o último dia para entrar e que a exclusão é definitiva', () => {
    const m = montarMensagem(inat);
    expect(m.assunto).toBe('[FCapEx] Sua conta Grátis será excluída se você não entrar até 15/03/2027');
    expect(m.texto).toContain('24 dias sem acesso');
    expect(m.texto).toContain('até 15/03/2027 (7 dias)');
    expect(m.texto).toContain('definitiva');
    expect(m.texto).toContain('basta entrar no sistema');
    expect(m.texto).toContain('contato@fcapex.com.br');
  });
  it('escapa o nome da empresa no HTML e não fala de plano Individual nem de somente leitura', () => {
    const m = montarMensagem({ ...inat, empresa_nome: 'A & <B>' });
    expect(m.html).toContain('A &amp; &lt;B&gt;');
    expect(m.texto).not.toContain('somente leitura');
  });
});
