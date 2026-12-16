import { describe, expect, it } from 'vitest';

// todo o código do app, como texto (sem os testes)
const fontes = import.meta.glob(['/src/**/*.ts', '/src/**/*.tsx', '!/src/**/*.test.ts', '!/src/**/*.test.tsx'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('variáveis de ambiente do build', () => {
  it('há código para conferir', () => {
    expect(Object.keys(fontes).length).toBeGreaterThan(20);
  });
  it('nenhum código usa o import.meta.env inteiro: o Vite embutiria no site as variáveis VITE_VERCEL_* (mensagem do commit, repositório, branch)', () => {
    const usos = Object.entries(fontes).filter(([, t]) => /import\.meta\.env(?!\.)/.test(t)).map(([f]) => f);
    expect(usos).toEqual([]);
  });
});
