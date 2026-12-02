import { brlCurto, nf } from '../app/ui';
import { anosDaParada, type Premissas, type ResultadoEstudo, type CapexEstudo } from '../dominio/viabilidade';

const pct = (f: number) => nf(f * 100, 1) + '%';
// a diferença sai dos valores como aparecem na tela (arredondados a R$ 10 mil quando em milhões), para a conta visível fechar
const tela = (v: number) => (Math.abs(v) >= 1e6 ? Math.round(v / 1e4) * 1e4 : v);
const dif = (a: number, b: number) => (Math.abs(a) >= 1e6 && Math.abs(b) >= 1e6 ? tela(a) - tela(b) : a - b);

export interface ParadasComparacao { sem: ResultadoEstudo; capex: ResultadoEstudo; despesa: ResultadoEstudo; atual: ResultadoEstudo }

/** Card da aba Resultados: o que as paradas de manutenção recorrentes custam ao estudo, nos dois tratamentos. */
export function ParadasResultados({ cmp, p, c }: { cmp: ParadasComparacao; p: Premissas; c: CapexEstudo }) {
  const paradas = c.paradas ?? [];
  const n = p.anosObra + p.anosOperacao;
  const anos = paradas.map(pa => anosDaParada(pa, p.anosObra, n));
  const ocorrencias = anos.reduce((s, a) => s + a.length, 0);
  const total = paradas.reduce((s, pa, i) => s + pa.valor * anos[i].length, 0);
  const trat = new Set(paradas.map(x => x.tratamento));
  const misto = trat.size > 1;
  const emUso = misto ? null : paradas[0]?.tratamento;
  const colunas: { chave: string; rot: string; r: ResultadoEstudo | null; uso?: boolean }[] = [
    { chave: 'sem', rot: 'Sem as paradas', r: cmp.sem },
    ...(misto ? [{ chave: 'atual', rot: 'Como configurado', r: cmp.atual, uso: true }] : []),
    { chave: 'capex', rot: 'Todas como CapEx de sustentação', r: cmp.capex, uso: emUso === 'capex' },
    { chave: 'despesa', rot: 'Todas como despesa do ano', r: cmp.despesa, uso: emUso === 'despesa' },
  ];
  const irTotal = (r: ResultadoEstudo) => r.anos.reduce((s, a) => s + a.ir, 0);
  const caixaTotal = (r: ResultadoEstudo) => r.anos.reduce((s, a) => s + a.caixa, 0);
  const linhas: { rot: string; f: (r: ResultadoEstudo) => string }[] = [
    { rot: 'VPL', f: r => brlCurto(r.vpl) },
    { rot: 'TIR', f: r => (r.tir === null ? '—' : pct(r.tir)) },
    { rot: 'Payback', f: r => (r.payback ? `ano ${r.payback}` : 'não paga') },
    { rot: 'Custo do ciclo de vida', f: r => brlCurto(r.lcc) },
    { rot: 'IR + CSLL pago no horizonte', f: r => brlCurto(irTotal(r)) },
    { rot: 'Caixa acumulado no horizonte', f: r => brlCurto(caixaTotal(r)) },
  ];
  const destaque = { background: 'var(--accent-soft)' } as const;
  const efeito = (r: ResultadoEstudo) => dif(r.vpl, cmp.sem.vpl);
  const sinal = (v: number) => (v >= 0 ? '+ ' : '− ');
  return (
    <section className="card estudo-bloco">
      <h2>Paradas de manutenção <small className="note">o que as paradas recorrentes custam ao estudo</small></h2>
      <p className="note" style={{ margin: '2px 0 4px' }}>
        {ocorrencias ? <><b>{ocorrencias} {ocorrencias === 1 ? 'parada' : 'paradas'}</b> no horizonte, <b>{brlCurto(total)}</b> no total.</> : <b>Nenhuma parada cai dentro do horizonte de {n} anos.</b>}
        {' '}{misto ? 'As paradas têm tratamentos diferentes; as duas últimas colunas mostram como o estudo ficaria se todas fossem do mesmo tipo.' : 'A coluna em destaque é o tratamento escolhido; a outra mostra como o estudo ficaria se mudasse.'}
      </p>
      <table className="t estudo-comp">
        <thead><tr><th />{colunas.map(col => <th key={col.chave} className="num" style={col.uso ? { background: 'var(--cab-h)' } : undefined}>
          {col.rot}{col.uso && !misto && <> <span className="pill p-ok" style={{ fontSize: 10.5 }}><i />em uso</span></>}</th>)}</tr></thead>
        <tbody>
          {linhas.map(l => <tr key={l.rot}><td><b>{l.rot}</b></td>{colunas.map(col => <td key={col.chave} className="num" style={col.uso ? destaque : undefined}>{col.uso ? <b>{l.f(col.r!)}</b> : l.f(col.r!)}</td>)}</tr>)}
          <tr><td><b>Efeito no VPL</b></td>{colunas.map(col => <td key={col.chave} className="num" style={{ ...(col.uso ? destaque : {}), color: col.chave === 'sem' ? undefined : efeito(col.r!) < 0 ? 'var(--err)' : 'var(--ok)' }}>
            {col.chave === 'sem' ? '—' : <b>{sinal(efeito(col.r!))}{brlCurto(Math.abs(efeito(col.r!)))}</b>}</td>)}</tr>
        </tbody>
      </table>
      <span className="note">Como despesa, a parada reduz o IR no mesmo ano; como CapEx de sustentação, o benefício fiscal vem aos poucos, pela depreciação em {p.depreciacaoAnos} anos.
        {dif(cmp.despesa.vpl, cmp.capex.vpl) > 0 && <> Por isso a despesa custa menos em valor presente ({brlCurto(dif(cmp.despesa.vpl, cmp.capex.vpl))} a mais de VPL).</>} Qual vale é uma decisão contábil da empresa.</span>
    </section>
  );
}
