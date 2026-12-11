import { useEffect, useMemo, useState } from 'react';
import { nf } from '../app/ui';
import { parseNum } from '../dominio/normalizacao';
import { quadroCusto, type GrupoQuadro } from '../dominio/opexCusto';
import type { LinhaEstudo } from '../dominio/viabilidade';

/** Barra de percentual dentro de uma trilha de largura fixa: a trilha inteira é 100%, para a barra ter referência. */
function BarraPct({ pct, forte = false }: { pct: number; forte?: boolean }) {
  return (
    <span className="pct-trilho" title={`${nf(pct, 1)}% · a trilha inteira representa 100%`} aria-hidden="true">
      <i className={forte ? 'forte' : ''} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </span>);
}

/**
 * Quadro executivo de custo por tonelada (ou outra unidade): o OpEx de ano cheio do estudo por grupo de custo e por área.
 * Usa as linhas de OpEx do estudo (orçamentos marcados + OpEx adicional), sem rampa nem reajuste.
 */
export function QuadroCusto({ linhas, cambio, producao, unidade, editavel, onProducao, paradaDespesaAnual = 0 }: {
  paradaDespesaAnual?: number; linhas: LinhaEstudo[]; cambio: Record<string, number | null>; producao: number; unidade: string; editavel: boolean;
  onProducao: (producao: number, unidade: string) => void;
}) {
  const q = useMemo(() => quadroCusto(linhas, cambio), [linhas, cambio]);
  const usd = cambio.USD && cambio.USD > 0 ? cambio.USD : null;
  const [moeda, setMoeda] = useState<'BRL' | 'USD'>('BRL');
  const em = moeda === 'USD' && usd ? usd : 1;         // divisor da moeda mostrada
  const simb = moeda === 'USD' && usd ? 'US$' : 'R$';
  const [txt, setTxt] = useState(producao ? nf(producao, 0) : '');
  const [un, setUn] = useState(unidade);
  useEffect(() => setTxt(producao ? nf(producao, 0) : ''), [producao]);
  useEffect(() => setUn(unidade), [unidade]);
  const gravar = () => {
    const x = parseNum(txt), novo = Number.isNaN(x) || x < 0 ? 0 : x, u = un.trim() || 't';
    if (novo !== producao || u !== unidade) onProducao(novo, u);
  };
  const unit = (v: number) => (producao > 0 ? nf(v / em / producao, 2) : '—');
  const mi = (v: number) => nf(v / em / 1e6, 2);
  const pctDe = (v: number) => (q.ateODestino > 0 ? v / q.ateODestino * 100 : 0);

  const campoProducao = (
    <label className="note" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>Produção de referência
      <input className="in num" style={{ width: 130 }} value={txt} placeholder="ex.: 800.000" disabled={!editavel} aria-label="Produção de referência"
        onChange={e => setTxt(e.target.value)} onBlur={gravar} onKeyDown={e => e.key === 'Enter' && (e.target as HTMLElement).blur()} />
      <input className="in" style={{ width: 62 }} value={un} maxLength={12} disabled={!editavel} aria-label="Unidade da produção"
        onChange={e => setUn(e.target.value)} onBlur={gravar} onKeyDown={e => e.key === 'Enter' && (e.target as HTMLElement).blur()} />
      <span>/ano</span></label>
  );

  if (q.ateODestino === 0) return (
    <section className="card estudo-bloco">
      <div className="row"><h2 style={{ margin: 0 }}>Custo por {unidade}</h2><span className="spacer" />{campoProducao}</div>
      <p className="note">Ainda não há linhas de OpEx com valor neste estudo. Marque orçamentos de OpEx ou preencha o OpEx adicional; depois escolha o <b>grupo de custo</b> e a <b>área</b> de cada linha.</p>
    </section>
  );

  const barra = (v: number, forte = false) => <BarraPct pct={pctDe(v)} forte={forte} />;
  const origem = (g: GrupoQuadro) => (g.montador ? (g.tipoMontador === 'frota' ? 'montador de frota' : g.tipoMontador === 'energia' ? 'montador de energia' : g.tipoMontador === 'mao_de_obra' ? 'montador de mão de obra' : 'montadores') : `${g.linhas} ${g.linhas === 1 ? 'linha' : 'linhas'}`);
  const linhaGrupo = (g: GrupoQuadro, tag: string) => (
    <tr key={tag + g.grupo}><td>{g.grupo}</td><td className="note" style={{ fontWeight: 400 }}>{origem(g)}</td>
      <td className="num">{mi(g.valor)}</td><td className="num">{unit(g.valor)}</td><td className="num">{nf(pctDe(g.valor), 1)}%</td><td className="pct-col">{barra(g.valor)}</td></tr>);
  const linhaTotal = (rot: string, nota: string, v: number) => (
    <tr style={{ fontWeight: 700 }}><td>{rot}</td><td className="note" style={{ fontWeight: 400 }}>{nota}</td>
      <td className="num">{mi(v)}</td><td className="num">{unit(v)}</td><td className="num">{nf(pctDe(v), 1)}%</td><td className="pct-col">{barra(v, true)}</td></tr>);
  const faixa = (rot: string, nota: string) => (
    <tr><td colSpan={6} style={{ background: 'var(--cab-h)', color: 'var(--cab-h-ink)', fontWeight: 700 }}>{rot} <span className="note" style={{ fontWeight: 400, color: 'var(--cab-h-ink)' }}>· {nota}</span></td></tr>);

  return (
    <>
      <section className="card estudo-bloco">
        <div className="row"><h2 style={{ margin: 0 }}>Custo por {unidade} <small className="note">ano cheio · sem rampa nem reajuste</small></h2><span className="spacer" />
          {campoProducao}
          {usd && <span className="cg-seg"><button className={moeda === 'BRL' ? 'on' : ''} onClick={() => setMoeda('BRL')}>R$/{unidade}</button>
            <button className={moeda === 'USD' ? 'on' : ''} onClick={() => setMoeda('USD')}>US$/{unidade}</button></span>}</div>
        <div className="kpis kpi-fit" style={{ marginTop: 6 }}>
          <div className="kpi moldura estudo-kpi"><small>Custo industrial</small><b>{producao > 0 ? `${simb} ${unit(q.industrial)}/${unidade}` : `${simb} ${mi(q.industrial)} mi`}</b>
            <span className="kpi-sub">{simb} {mi(q.industrial)} mi por ano</span></div>
          <div className="kpi moldura estudo-kpi"><small>Custo até o destino</small><b>{producao > 0 ? `${simb} ${unit(q.ateODestino)}/${unidade}` : `${simb} ${mi(q.ateODestino)} mi`}</b>
            <span className="kpi-sub">{q.totalDestino > 0 ? 'com logística e SG&A' : 'sem logística nem SG&A'}</span></div>
          <div className="kpi moldura estudo-kpi"><small>Custo fixo · do industrial</small><b>{q.industrial > 0 ? nf(q.totalFixo / q.industrial * 100, 1) + '%' : '—'}</b>
            <span className="kpi-sub">{producao > 0 ? `${simb} ${unit(q.totalFixo)}/${unidade} · ` : ''}{simb} {mi(q.totalFixo)} mi</span></div>
          <div className="kpi moldura estudo-kpi"><small>Custo variável · do industrial</small><b>{q.industrial > 0 ? nf(q.totalVariavel / q.industrial * 100, 1) + '%' : '—'}</b>
            <span className="kpi-sub">{producao > 0 ? `${simb} ${unit(q.totalVariavel)}/${unidade} · ` : ''}{simb} {mi(q.totalVariavel)} mi</span></div>
        </div>
        {producao <= 0 && <span className="note">Informe a produção de referência para ver o custo por {unidade}.</span>}
        <table className="t" style={{ marginTop: 6 }}>
          <thead><tr><th>Grupo de custo</th><th>Origem</th><th className="num">{simb} mi/ano</th><th className="num">{simb}/{unidade}</th><th className="num">% até o destino</th><th className="note pct-escala">0 → 100%</th></tr></thead>
          <tbody>
            {!!q.variavel.length && <>{faixa('VARIÁVEL', 'acompanha o volume produzido')}{q.variavel.map(g => linhaGrupo(g, 'v'))}{linhaTotal('Total variável', '', q.totalVariavel)}</>}
            {!!q.fixo.length && <>{faixa('FIXO', 'independe do volume')}{q.fixo.map(g => linhaGrupo(g, 'f'))}{linhaTotal('Total fixo', '', q.totalFixo)}</>}
            {linhaTotal('CUSTO INDUSTRIAL', 'planta, no portão', q.industrial)}
            {q.destino.map(g => linhaGrupo(g, 'd'))}
            {!!q.destino.length && linhaTotal('CUSTO ATÉ O DESTINO', 'com logística e SG&A', q.ateODestino)}
          </tbody>
        </table>
        {paradaDespesaAnual > 0 && <span className="note"><b>Paradas de manutenção (despesa):</b> {simb} {mi(paradaDespesaAnual)} mi por ano em média nos anos de operação, fora do custo industrial acima (a parada não acontece todo ano).</span>}
        <span className="note">Cada grupo soma as linhas de OpEx do estudo (orçamentos marcados + OpEx adicional) com aquele grupo.
          {q.semGrupo > 0 && <> <b>{simb} {mi(q.semGrupo)} mi</b> estão em linhas sem grupo.</>}</span>
      </section>

      {!!q.porArea.length && (
        <section className="card estudo-bloco">
          <h2 style={{ margin: 0 }}>Por área do processo</h2>
          <table className="t" style={{ marginTop: 6 }}>
            <thead><tr><th>Área</th><th className="num">Fixo ({simb} mi)</th><th className="num">Variável ({simb} mi)</th><th className="num">Total ({simb} mi)</th><th className="num">{simb}/{unidade}</th><th className="num">% do industrial</th><th className="note pct-escala">0 → 100%</th></tr></thead>
            <tbody>
              {q.porArea.map(a => (
                <tr key={a.area}><td>{a.area}</td><td className="num">{mi(a.fixo)}</td><td className="num">{mi(a.variavel)}</td><td className="num"><b>{mi(a.total)}</b></td>
                  <td className="num">{unit(a.total)}</td><td className="num">{q.industrial > 0 ? nf(a.total / q.industrial * 100, 1) : '0,0'}%</td>
                  <td className="pct-col"><BarraPct pct={q.industrial > 0 ? a.total / q.industrial * 100 : 0} /></td></tr>
              ))}
              <tr style={{ fontWeight: 700 }}><td>Custo industrial</td><td className="num">{mi(q.totalFixo)}</td><td className="num">{mi(q.totalVariavel)}</td><td className="num">{mi(q.industrial)}</td>
                <td className="num">{unit(q.industrial)}</td><td className="num">100,0%</td><td /></tr>
            </tbody>
          </table>
          <span className="note">A área vem do campo "Área" de cada linha de OpEx; linhas de logística e SG&A não entram aqui.</span>
        </section>
      )}
    </>
  );
}
