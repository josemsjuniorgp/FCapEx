import { describe, expect, it } from 'vitest';
// o texto do resumo mora na função de servidor, mas não depende de Deno: dá para testar aqui
import { dataBR, LIMITE_NO_EMAIL, montarResumoVencidas, type EmpresaVencida } from '../../supabase/functions/excluir-vencidos/relatorio';

const v = (o: Partial<EmpresaVencida> = {}): EmpresaVencida => ({
  empresa_nome: 'Alfa', plano: 'individual', vencida_desde: '2026-12-15', dias_vencida: 14, exclusao_prevista: '2027-03-15', avisos_enviados: 2, ...o,
});

describe('resumo diário das empresas vencidas', () => {
  it('data em formato brasileiro', () => {
    expect(dataBR('2026-12-23')).toBe('23/12/2026');
    expect(dataBR('2027-01-05T03:00:00Z')).toBe('05/01/2027');
  });

  it('sem empresa aguardando decisão, não há e-mail', () => { expect(montarResumoVencidas([])).toBeNull(); });

  it('uma empresa: assunto no singular, dados da empresa e as três decisões', () => {
    const r = montarResumoVencidas([v()])!;
    expect(r.assunto).toBe('[FCapEx] 1 empresa vencida aguarda a sua decisão');
    expect(r.texto).toContain('Há 1 empresa com o plano terminado aguardando a sua decisão na aba "Vencidas"');
    expect(r.texto).toContain('Nada foi apagado.');
    expect(r.texto).toContain('- Alfa (plano Individual): venceu em 15/12/2026 (há 14 dias); os 3 meses em somente leitura terminam em 15/03/2027; 2 avisos enviados por e-mail');
    expect(r.texto).toContain('- Restaurar:');
    expect(r.texto).toContain('- Mover para Excluídas:');
    expect(r.texto).toContain('- Apagar de vez: só com o nome da empresa digitado; não tem volta.');
    expect(r.texto).toContain('uma vez por dia enquanto houver empresas aguardando');
  });

  it('várias empresas: assunto no plural; Empresa não tem prazo de exclusão; singulares de dia e aviso; vencida hoje', () => {
    const r = montarResumoVencidas([
      v(),
      v({ empresa_nome: 'Beta', plano: 'empresa', exclusao_prevista: null, dias_vencida: 1, avisos_enviados: 1, vencida_desde: '2026-12-28' }),
      v({ empresa_nome: 'Gama', plano: 'empresa', exclusao_prevista: null, dias_vencida: 0, avisos_enviados: 0, vencida_desde: '2026-12-29' }),
    ])!;
    expect(r.assunto).toBe('[FCapEx] 3 empresas vencidas aguardam a sua decisão');
    expect(r.texto).toContain('Há 3 empresas com o plano terminado aguardando');
    expect(r.texto).toContain('- Beta (plano Empresa): venceu em 28/12/2026 (há 1 dia); 1 aviso enviado por e-mail');
    expect(r.texto).not.toContain('Beta (plano Empresa): venceu em 28/12/2026 (há 1 dia); os 3 meses');
    expect(r.texto).toContain('- Gama (plano Empresa): venceu em 29/12/2026 (hoje); 0 avisos enviados por e-mail');
  });

  it('plano desconhecido aparece como veio; nunca promete apagar sozinho', () => {
    const r = montarResumoVencidas([v({ plano: 'especial' })])!;
    expect(r.texto).toContain('(plano especial)');
    expect(r.texto.toLowerCase()).not.toContain('automática');
    expect(r.texto.toLowerCase()).not.toContain('será excluíd');
  });

  it(`passando de ${LIMITE_NO_EMAIL} empresas, o resto vira "e mais N no painel"`, () => {
    const muitas = Array.from({ length: LIMITE_NO_EMAIL + 5 }, (_, i) => v({ empresa_nome: `Empresa ${i + 1}` }));
    const r = montarResumoVencidas(muitas)!;
    expect(r.assunto).toBe(`[FCapEx] ${LIMITE_NO_EMAIL + 5} empresas vencidas aguardam a sua decisão`);
    expect(r.texto).toContain(`- Empresa ${LIMITE_NO_EMAIL} (`);
    expect(r.texto).not.toContain(`- Empresa ${LIMITE_NO_EMAIL + 1} (`);
    expect(r.texto).toContain('- e mais 5 no painel');
  });
});
