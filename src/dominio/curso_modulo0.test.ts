/** Confere os números do Módulo 0 do curso (docs/curso/00-nivelamento.md): matemática financeira essencial. */
import { describe, expect, it } from 'vitest';
import { parcelaAnual } from './frota';

const vf = (vp: number, i: number, n: number) => vp * Math.pow(1 + i, n);
const vp = (f: number, i: number, n: number) => f / Math.pow(1 + i, n);
const anualDeMensal = (m: number) => Math.pow(1 + m, 12) - 1;
const nominal = (real: number, infl: number) => (1 + real) * (1 + infl) - 1;
const real = (nom: number, infl: number) => (1 + nom) / (1 + infl) - 1;

describe('curso — módulo 0A', () => {
  it('valor futuro e valor presente: R$ 100.000 a 10% a.a. por 3 anos', () => {
    expect(vf(100000, 0.10, 3)).toBeCloseTo(133100, 6);
    expect(vp(133100, 0.10, 3)).toBeCloseTo(100000, 6);
  });
  it('taxa equivalente: 1% ao mês = 12,68% ao ano', () => {
    expect(anualDeMensal(0.01)).toBeCloseTo(0.126825, 6);
    expect(0.01 * 12).toBeCloseTo(0.12, 10);                 // a conta "linear" subestima
  });
  it('taxa real e nominal: real 10% com inflação de 4,5% = nominal 14,95%', () => {
    expect(nominal(0.10, 0.045)).toBeCloseTo(0.1495, 10);
    expect(real(0.1495, 0.045)).toBeCloseTo(0.10, 10);
    expect(0.10 + 0.045).toBeCloseTo(0.145, 10);              // a soma simples erra
  });
  it('parcela de financiamento (price): R$ 1.000.000 a 9% a.a. em 5 anos', () => {
    const pmt = parcelaAnual(1_000_000, 0.09, 5);
    expect(pmt).toBeCloseTo(257092.46, 2);
    // o valor presente das 5 parcelas, a 9%, devolve o principal
    const vpSerie = Array.from({ length: 5 }, (_, k) => pmt / Math.pow(1.09, k + 1)).reduce((a, b) => a + b, 0);
    expect(vpSerie).toBeCloseTo(1_000_000, 4);
    expect(pmt * 5).toBeCloseTo(1285462.28, 2);               // total pago
  });
  it('exercício 1: R$ 500.000 daqui a 4 anos, a 8% a.a., valem hoje R$ 367.514,93', () => {
    expect(vp(500000, 0.08, 4)).toBeCloseTo(367514.93, 2);
  });
  it('exercício 2: 0,8% ao mês = 10,03% ao ano', () => {
    expect(anualDeMensal(0.008)).toBeCloseTo(0.100339, 5);
  });
  it('exercício 3: nominal de 16,6% com inflação de 6% = real de 10%', () => {
    expect(real(0.166, 0.06)).toBeCloseTo(0.10, 10);
  });
  it('exercício 4: parcela de R$ 2.000.000 a 10% a.a. em 4 anos = R$ 630.941,61', () => {
    expect(parcelaAnual(2_000_000, 0.10, 4)).toBeCloseTo(630941.61, 2);
  });
  it('exercício 5: sem juros a parcela é o valor dividido pelo prazo', () => {
    expect(parcelaAnual(1_000_000, 0, 5)).toBe(200000);
  });
});
