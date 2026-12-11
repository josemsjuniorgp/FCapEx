import type { Cliente, ItemPos, Projeto, Px } from '../dados/api';
import type { DatasPadrao } from '../dominio/escalation';
import type { Parametros } from '../dominio/tipos';

/** Gera e baixa o Excel de um Mapa (revisão atual em edição ou revisão já emitida). */
export async function baixarMapa(d: {
  empresa: string; cliente?: Cliente; projeto?: Projeto; px: Px; revisao: number; emEdicao: boolean;
  itens: ItemPos[]; parametros: Parametros; moedas: { codigo: string; nome: string; simbolo: string; cambio_brl: number | null }[]; datas?: DatasPadrao | null;
}) {
  const { gerarExcel, nomeArquivo } = await import('../dominio/exportar');
  const buf = await gerarExcel({
    empresa: d.empresa, cliente: d.cliente?.nome ?? '', projeto: d.projeto?.nome ?? '', fase: d.projeto?.fase ?? '', classe: d.projeto?.classe ?? null,
    px: { codigo: d.px.codigo, nome: d.px.nome, modelo_nome: d.px.modelo_nome, colunas: d.px.colunas },
    revisao: d.revisao, emEdicao: d.emEdicao, itens: d.itens, parametros: d.parametros, moedas: d.moedas, datas: d.datas,
  });
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url; a.download = nomeArquivo(d.px.codigo, d.revisao);
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
