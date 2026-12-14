import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { gerarExcelCarteira, type DadosCarteiraXlsx, type LinhaCarteiraXlsx } from './exportarCarteira';

const linha = (o: Partial<LinhaCarteiraXlsx> = {}): LinhaCarteiraXlsx => ({
  posicao: 1, projeto: 'Alfa', estudo: 'Alfa único', tipo: 'receita', capex: 100, vpCapex: 90, vpl: 30, il: 0.33, tir: 0.2, taxa: 0.1,
  classe: 3, pctFirme: 0.5, partida: '2027-03-01', situacao: 'Financiado', calendario: { 2027: 100 },
  regime: 'real', escalacao: 0, areas: [], ...o,
});
const dados = (linhas: LinhaCarteiraXlsx[]): DadosCarteiraXlsx => ({
  empresa: 'Teste', anos: [2027], orcamento: { 2027: 200 }, taxaUnica: null, uso: { 2027: 100 }, linhas, vpl: 30, capex: 100,
});
const ler = async (d: DadosCarteiraXlsx) => { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await gerarExcelCarteira(d)); return wb; };

describe('Excel da Carteira: escalation por Área', () => {
  it('sem escalation nos Mapas, não cria a aba', async () => {
    const wb = await ler(dados([linha({ areas: [{ area: 'Britagem', itens: 3, parc: 80, ger: 90, esc: 0, cam: 0 }] })]));
    expect(wb.worksheets.map(w => w.name)).toEqual(['Ranking', 'Orçamento por ano', 'CapEx por ano']);
  });

  it('com escalation, a aba traz custo-base, contingência, escalation, câmbio e total por Área', async () => {
    const wb = await ler(dados([linha({
      regime: 'nominal', escalacao: 14,
      areas: [{ area: 'Moagem', itens: 2, parc: 40, ger: 44, esc: 3, cam: 1 }, { area: 'Britagem', itens: 3, parc: 80, ger: 90, esc: 8, cam: 2 }, { area: '', itens: 1, parc: 5, ger: 5, esc: 0, cam: 0 }],
    })]));
    expect(wb.worksheets.map(w => w.name)).toEqual(['Ranking', 'Orçamento por ano', 'CapEx por ano', 'Escalation por Área']);
    const ea = wb.getWorksheet('Escalation por Área')!;
    // ordena pelo maior escalation + câmbio
    expect([ea.getCell('C5').value, ea.getCell('C6').value, ea.getCell('C7').value]).toEqual(['Britagem', 'Moagem', '(sem área)']);
    expect([4, 5, 6, 7, 8].map(c => ea.getCell(5, c).value)).toEqual([80, 10, 8, 2, 100]);
    expect(ea.getCell('I5').value).toBe('Sim');
    const rk = wb.getWorksheet('Ranking')!;
    expect(rk.getCell('O5').value).toMatch(/^Nominal/);
    expect(rk.getCell('P5').value).toBe(14);
  });

  it('regime real: a aba avisa que o escalation não entra no CapEx', async () => {
    const wb = await ler(dados([linha({ escalacao: 4, areas: [{ area: 'Britagem', itens: 3, parc: 80, ger: 90, esc: 3, cam: 1 }] })]));
    expect(wb.getWorksheet('Escalation por Área')!.getCell('I5').value).toMatch(/^Não/);
    expect(wb.getWorksheet('Ranking')!.getCell('O5').value).toMatch(/^Real/);
  });
});
