import { describe, expect, it } from 'vitest';
import { aceitouVersaoAtual, metadadosAceite, RESUMO_MUDANCAS, VERSAO_TERMOS } from './legal';
import { ipDeOrigem } from '../../supabase/functions/registrar-acesso/ip';

describe('aceite dos Termos', () => {
  it('só vale se a conta aceitou exatamente a versão vigente', () => {
    expect(aceitouVersaoAtual({ termos_versao: VERSAO_TERMOS })).toBe(true);
    expect(aceitouVersaoAtual({ termos_versao: '2020-01-01' })).toBe(false);
    expect(aceitouVersaoAtual({ plano_escolhido: 'gratis' })).toBe(false);   // conta convidada: nunca aceitou
    expect(aceitouVersaoAtual({})).toBe(false);
    expect(aceitouVersaoAtual(null)).toBe(false);
    expect(aceitouVersaoAtual(undefined)).toBe(false);
  });
  it('o aceite gravado hoje já satisfaz a regra', () => {
    expect(aceitouVersaoAtual(metadadosAceite(new Date('2026-12-14T12:00:00Z')))).toBe(true);
    expect(metadadosAceite(new Date('2026-12-14T12:00:00Z')).termos_aceito_em).toBe('2026-12-14T12:00:00.000Z');
  });
  it('a versão tem formato de data e o resumo do que mudou não está vazio', () => {
    expect(VERSAO_TERMOS).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(RESUMO_MUDANCAS.length).toBeGreaterThan(0);
  });
});

describe('registro de acessos: IP de origem', () => {
  const h = (o: Record<string, string>) => new Headers(o);
  it('prefere o cabeçalho da borda, depois o primeiro do x-forwarded-for, depois x-real-ip', () => {
    expect(ipDeOrigem(h({ 'cf-connecting-ip': '200.1.2.3', 'x-forwarded-for': '9.9.9.9' }))).toBe('200.1.2.3');
    expect(ipDeOrigem(h({ 'x-forwarded-for': '189.10.20.30, 10.0.0.1, 172.16.0.2' }))).toBe('189.10.20.30');
    expect(ipDeOrigem(h({ 'x-real-ip': '2804:14c:1::1' }))).toBe('2804:14c:1::1');
  });
  it('sem cabeçalho (ou com lixo enorme) não inventa um IP', () => {
    expect(ipDeOrigem(h({}))).toBeNull();
    expect(ipDeOrigem(h({ 'x-forwarded-for': 'x'.repeat(200) }))).toBeNull();
  });
});
