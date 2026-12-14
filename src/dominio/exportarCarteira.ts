/**
 * Excel da Carteira de estudos: ranking por índice de lucratividade, situação de cada estudo (financiado, sem orçamento…)
 * e o CapEx por ano-calendário contra o orçamento disponível.
 */
import type ExcelJS from 'exceljs';

export interface LinhaCarteiraXlsx {
  posicao: number; projeto: string; estudo: string; tipo: 'receita' | 'economia';
  capex: number; vpCapex: number; vpl: number; il: number | null; tir: number | null; taxa: number;
  classe: number | null; pctFirme: number | null; partida: string; situacao: string;
  calendario: Record<number, number>;
  regime: 'real' | 'nominal';          // CapEx do estudo: em moeda de hoje ou com escalation e câmbio dos Mapas
  escalacao: number;                   // escalation + efeito cambial dos Mapas do CapEx (R$)
  areas: { area: string; itens: number; parc: number; ger: number; esc: number; cam: number }[];   // quadro por Área dos Mapas do CapEx
}
export interface DadosCarteiraXlsx {
  empresa: string; anos: number[]; orcamento: Record<number, number>; taxaUnica: number | null; uso: Record<number, number>;
  linhas: LinhaCarteiraXlsx[]; vpl: number; capex: number; geradoEm?: Date;
}

const COR = { escuro: 'FF084F55', claro: 'FFC6E3E5', tinta: 'FF15212B', cinza: 'FF566574', linha: 'FFD7DFE6', total: 'FFDFF0F1', branco: 'FFFFFFFF', ruim: 'FFB3261E', bom: 'FF1D7F48' };
const F = 'Calibri';
const BRL = '"R$ "#,##0.00', PCT = '0.0%', IL = '0.00';
const fill = (argb: string): ExcelJS.Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const fina = { style: 'thin' as const, color: { argb: COR.linha } };
const borda: Partial<ExcelJS.Borders> = { top: fina, left: fina, bottom: fina, right: fina };

export const nomeArquivoCarteira = () => `Carteira_${new Date().toISOString().slice(0, 10)}.xlsx`;

function tabela(ws: ExcelJS.Worksheet, l0: number, cab: string[], linhas: (string | number | null)[][], fmts: (string | null)[], larg: number[], totalNaUltima = false) {
  larg.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  cab.forEach((h, i) => {
    const c = ws.getCell(l0, i + 1); c.value = h; c.font = { name: F, size: 10, bold: true, color: { argb: COR.branco } };
    c.fill = fill(COR.escuro); c.border = borda; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  });
  ws.getRow(l0).height = 30;
  linhas.forEach((l, j) => l.forEach((v, i) => {
    const c = ws.getCell(l0 + 1 + j, i + 1); c.value = v; c.border = borda;
    const ultima = totalNaUltima && j === linhas.length - 1;
    c.font = { name: F, size: 10, bold: ultima, color: { argb: COR.tinta } };
    if (ultima) c.fill = fill(COR.total);
    if (fmts[i]) { c.numFmt = fmts[i]!; c.alignment = { horizontal: 'right' }; }
  }));
}

export async function gerarExcelCarteira(d: DadosCarteiraXlsx): Promise<ArrayBuffer> {
  const mod = await import('exceljs');
  const E = (mod.default ?? mod) as typeof ExcelJS;
  const wb = new E.Workbook(); wb.creator = d.empresa; wb.title = 'Carteira de estudos';
  const quando = (d.geradoEm ?? new Date()).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const cab = (ws: ExcelJS.Worksheet, titulo: string) => {
    ws.getCell('A1').value = titulo; ws.getCell('A1').font = { name: F, size: 16, bold: true, color: { argb: COR.tinta } };
    ws.getCell('A2').value = `${d.empresa} · exportado em ${quando} · ${d.taxaUnica === null ? 'taxa de cada estudo' : `taxa única de ${(d.taxaUnica * 100).toFixed(1).replace('.', ',')}% a.a.`} · IL = VPL ÷ VP do CapEx`;
    ws.getCell('A2').font = { name: F, size: 10, color: { argb: COR.cinza } };
  };

  const rk = wb.addWorksheet('Ranking', { views: [{ showGridLines: false, state: 'frozen', ySplit: 4 }] });
  cab(rk, 'CARTEIRA DE ESTUDOS — RANKING POR ÍNDICE DE LUCRATIVIDADE');
  tabela(rk, 4, ['#', 'Projeto', 'Alternativa', 'Tipo', 'CapEx', 'VP do CapEx', 'VPL', 'IL', 'TIR', 'Taxa', 'Classe AACE', '% preço firme', 'Partida', 'Situação', 'Regime do CapEx', 'Escalation e câmbio dos Mapas'],
    d.linhas.map(l => [l.posicao, l.projeto, l.estudo, l.tipo === 'economia' ? 'Redução de custo' : 'Com receita', l.capex, l.vpCapex, l.vpl, l.il, l.tir, l.taxa,
      l.classe ? `Classe ${l.classe}` : '—', l.pctFirme, l.partida.split('-').reverse().join('/'), l.situacao,
      l.regime === 'nominal' ? 'Nominal (com escalation e câmbio)' : 'Real (moeda de hoje)', l.escalacao]),
    [null, null, null, null, BRL, BRL, BRL, IL, PCT, PCT, null, PCT, null, null, null, BRL], [5, 24, 26, 17, 17, 17, 17, 8, 9, 9, 12, 12, 12, 52, 30, 22]);
  const fim = 4 + d.linhas.length;
  rk.getCell(fim + 2, 2).value = 'Carteira financiada'; rk.getCell(fim + 2, 2).font = { name: F, size: 10, bold: true };
  rk.getCell(fim + 2, 5).value = d.capex; rk.getCell(fim + 2, 5).numFmt = BRL;
  rk.getCell(fim + 2, 7).value = d.vpl; rk.getCell(fim + 2, 7).numFmt = BRL;
  [5, 7].forEach(c => { rk.getCell(fim + 2, c).font = { name: F, size: 10, bold: true }; });

  const anos = d.anos;
  const orc = wb.addWorksheet('Orçamento por ano', { views: [{ showGridLines: false }] });
  cab(orc, 'ORÇAMENTO DISPONÍVEL × CAPEX DA CARTEIRA, POR ANO-CALENDÁRIO');
  tabela(orc, 4, ['Ano', 'Orçamento', 'Usado pela carteira', 'Folga', '% usado'],
    [...anos.map(a => [a, d.orcamento[a] ?? 0, d.uso[a] ?? 0, (d.orcamento[a] ?? 0) - (d.uso[a] ?? 0), (d.orcamento[a] ?? 0) > 0 ? (d.uso[a] ?? 0) / (d.orcamento[a] ?? 0) : null]),
      ['Total', anos.reduce((s, a) => s + (d.orcamento[a] ?? 0), 0), anos.reduce((s, a) => s + (d.uso[a] ?? 0), 0),
        anos.reduce((s, a) => s + (d.orcamento[a] ?? 0) - (d.uso[a] ?? 0), 0), null]],
    [null, BRL, BRL, BRL, PCT], [12, 20, 22, 20, 12], true);

  const cal = wb.addWorksheet('CapEx por ano', { views: [{ showGridLines: false }] });
  cab(cal, 'CAPEX DE CADA ESTUDO POR ANO-CALENDÁRIO (R$)');
  tabela(cal, 4, ['Projeto', 'Alternativa', ...anos.map(String), 'Total'],
    d.linhas.map(l => [l.projeto, l.estudo, ...anos.map(a => l.calendario[a] ?? 0), anos.reduce((s, a) => s + (l.calendario[a] ?? 0), 0)]),
    [null, null, ...anos.map(() => BRL), BRL], [24, 26, ...anos.map(() => 18), 18]);
  // escalation e câmbio por Área dos Mapas do CapEx de cada estudo (só quando algum estudo tem)
  const comEsc = d.linhas.filter(l => l.areas.some(a => a.esc !== 0 || a.cam !== 0));
  if (comEsc.length) {
    const ea = wb.addWorksheet('Escalation por Área', { views: [{ showGridLines: false }] });
    cab(ea, 'ESCALATION E EFEITO CAMBIAL POR ÁREA DOS MAPAS DO CAPEX (R$)');
    const linhas: (string | number | null)[][] = [];
    for (const l of comEsc) for (const a of [...l.areas].sort((x, y) => (y.esc + y.cam) - (x.esc + x.cam)))
      linhas.push([l.projeto, l.estudo, a.area || '(sem área)', a.parc, a.ger - a.parc, a.esc, a.cam, a.ger + a.esc + a.cam,
        l.regime === 'nominal' ? 'Sim' : 'Não (CapEx em moeda de hoje)']);
    tabela(ea, 4, ['Projeto', 'Alternativa', 'Área', 'Custo-base (R$)', 'Contingência (R$)', 'Escalation (R$)', 'Efeito cambial (R$)', 'Total com escalation (R$)', 'Entra no CapEx do estudo'],
      linhas, [null, null, null, BRL, BRL, BRL, BRL, BRL, null], [24, 26, 28, 18, 18, 18, 18, 22, 28]);
  }
  return wb.xlsx.writeBuffer() as Promise<ArrayBuffer>;
}
