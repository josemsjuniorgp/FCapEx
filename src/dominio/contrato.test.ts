import { describe, expect, it } from 'vitest';
import { dataParaIso, erroDoContrato, fimSugerido, hojeSP, isoParaData, somarMeses, type FormContrato } from './contrato';

const base: FormContrato = { plano: 'empresa', ciclo: 'anual', inicio: '2026-12-18', fim: '2027-12-18', admin: 1, padrao: 5, premium: 5 };

describe('contrato da empresa', () => {
  it('mínimo de 10 usuários (padrão + premium) no plano Empresa; o administrador não conta', () => {
    expect(erroDoContrato(base)).toBeNull();
    expect(erroDoContrato({ ...base, padrao: 4 })).toContain('no mínimo 10 usuários');
    expect(erroDoContrato({ ...base, padrao: 0, premium: 10 })).toBeNull();
    expect(erroDoContrato({ ...base, padrao: 10, premium: 0 })).toBeNull();
    expect(erroDoContrato({ ...base, admin: 0 })).toContain('1 administrador');
    expect(erroDoContrato({ ...base, padrao: -1 })).toContain('vagas');
  });
  it('as vagas só valem no plano Empresa; datas invertidas são recusadas nos planos pagos', () => {
    expect(erroDoContrato({ ...base, plano: 'individual', padrao: 0, premium: 0, admin: 0 })).toBeNull();
    expect(erroDoContrato({ ...base, plano: 'individual', fim: '2026-12-01' })).toContain('depois do início');
    expect(erroDoContrato({ ...base, fim: '2026-12-01' })).toContain('depois do início');
    expect(erroDoContrato({ ...base, plano: 'gratis', fim: '2026-12-01', padrao: 0, premium: 0 })).toBeNull();
    expect(erroDoContrato({ ...base, inicio: '' })).toBeNull();
  });
  it('fim sugerido: 1 mês no mensal, 12 no anual, sem estourar o fim do mês', () => {
    expect(fimSugerido('2026-12-18', 'anual')).toBe('2027-12-18');
    expect(fimSugerido('2026-12-18', 'mensal')).toBe('2027-01-18');
    expect(somarMeses('2027-01-31', 1)).toBe('2027-02-28');
    expect(somarMeses('2028-01-31', 1)).toBe('2028-02-29');
    expect(fimSugerido('', 'anual')).toBe('');
  });
  it('datas em horário de Brasília: início à meia-noite, fim no último segundo do dia, e a volta devolve o mesmo dia', () => {
    expect(dataParaIso('2026-12-18')).toBe('2026-12-18T03:00:00.000Z');
    expect(dataParaIso('2027-12-18', true)).toBe('2027-12-19T02:59:59.000Z');
    expect(dataParaIso('')).toBeNull();
    expect(isoParaData('2026-12-18T03:00:00.000Z')).toBe('2026-12-18');
    expect(isoParaData('2027-12-19T02:59:59.000Z')).toBe('2027-12-18');
    expect(isoParaData(null)).toBe('');
    expect(hojeSP(new Date('2026-12-18T02:00:00Z'))).toBe('2026-12-17');            // 23h de Brasília ainda é o dia anterior
  });
});
