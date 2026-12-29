import { describe, expect, it } from 'vitest';
import { contaJaExiste, emailNaoConfirmado, ESPERA_REENVIO_S, formataContagem, segundosRestantes, traduzErroAuth } from './confirmacaoEmail';

describe('confirmação de e-mail no cadastro', () => {
  it('e-mail que já tem conta: o Supabase devolve o usuário sem identidades', () => {
    expect(contaJaExiste({ identities: [] })).toBe(true);
    expect(contaJaExiste({ identities: [{ id: 'x' }] })).toBe(false);
    expect(contaJaExiste({})).toBe(false);          // sem a informação: trata como conta nova
    expect(contaJaExiste(null)).toBe(false);
  });
  it('espera de 3 minutos e contagem regressiva', () => {
    expect(ESPERA_REENVIO_S).toBe(180);
    expect(formataContagem(180)).toBe('3:00');
    expect(formataContagem(125)).toBe('2:05');
    expect(formataContagem(59.2)).toBe('1:00');     // arredonda para cima: nunca mostra 0:00 antes da hora
    expect(formataContagem(0)).toBe('0:00');
    expect(formataContagem(-5)).toBe('0:00');
    expect(segundosRestantes(10_000, 4_500)).toBe(6);
    expect(segundosRestantes(10_000, 12_000)).toBe(0);
  });
  it('erros conhecidos viram frases em português', () => {
    expect(emailNaoConfirmado('Email not confirmed')).toBe(true);
    expect(traduzErroAuth('Email not confirmed')).toContain('ainda não foi confirmado');
    expect(traduzErroAuth('For security purposes, you can only request this after 42 seconds.')).toContain('42 segundos');
    expect(traduzErroAuth('email rate limit exceeded')).toContain('Aguarde alguns minutos');
    expect(traduzErroAuth('Error sending confirmation email')).toContain('Não conseguimos enviar');
    expect(traduzErroAuth('User already registered')).toContain('já tem conta');
    expect(traduzErroAuth('Password should be at least 8 characters.')).toContain('pelo menos 8');
    expect(traduzErroAuth('Password is known to be weak and easy to guess, please choose a different one.')).toContain('vazamentos de dados');
    expect(traduzErroAuth('Weak password')).toContain('Escolha outra');
    expect(traduzErroAuth('Unable to validate email address: invalid format')).toContain('E-mail inválido');
    expect(traduzErroAuth('Failed to fetch')).toContain('Sem conexão');
    expect(traduzErroAuth('qualquer outra coisa')).toBeNull();
  });
});
