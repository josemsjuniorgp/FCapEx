import { useEffect, useState } from 'react';
import { brlCurto, nf } from '../app/ui';
import { parseNum } from '../dominio/normalizacao';
import { INCENTIVO_PADRAO, type IncentivoIR, type Premissas, type ResultadoEstudo } from '../dominio/viabilidade';

const pct = (f: number, d = 1) => nf(f * 100, d) + '%';
/** Alíquota de IR + CSLL nos anos do incentivo: alíquota − (parcela que recebe o benefício × redução). */
export const aliquotaComIncentivo = (ir: number, i: IncentivoIR) => ir - Math.min(i.parcela, ir) * i.reducao;

function Campo({ rot, valor, pctv, dec = 1, editavel, onSalvar }: { rot: string; valor: number; pctv?: boolean; dec?: number; editavel: boolean; onSalvar: (v: number) => void }) {
  const mostra = pctv ? nf(valor * 100, dec) : nf(valor, dec);
  const [v, setV] = useState(mostra);
  useEffect(() => setV(mostra), [mostra]);
  return (
    <label className="fld">{rot}
      <input className="in num" value={v} disabled={!editavel} aria-label={rot} onChange={e => setV(e.target.value)}
        onBlur={() => { const x = parseNum(v.replace('%', '')); if (!Number.isNaN(x) && v !== mostra) onSalvar(pctv ? x / 100 : x); else setV(mostra); }}
        onKeyDown={e => e.key === 'Enter' && (e.target as HTMLElement).blur()} />
    </label>
  );
}

/** Card da aba Premissas: liga o incentivo e define redução, parcela, duração e início. A faixa mostra os anos em que ele vale. */
export function IncentivoPremissas({ p, r, editavel, onPremissas }: { p: Premissas; r: ResultadoEstudo; editavel: boolean; onPremissas: (m: Partial<Premissas>) => void }) {
  const inc = p.incentivoIR;
  const ativo = inc?.ativo === true;
  const muda = (m: Partial<IncentivoIR>) => onPremissas({ incentivoIR: { ...(inc ?? INCENTIVO_PADRAO), ...m } });
  const liga = (v: boolean) => onPremissas({ incentivoIR: { ...(inc ?? INCENTIVO_PADRAO), ativo: v } });
  const n = p.anosObra + p.anosOperacao;
  const efet = inc ? aliquotaComIncentivo(p.ir, inc) : p.ir;
  const cal = (ano: number) => p.anoBase + ano - 1;
  const noIncentivo = (a: ResultadoEstudo['anos'][number]) => ativo && a.aliquotaIr < p.ir - 1e-9;
  const grade = { display: 'grid', gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap: 3 } as const;
  const rotulos = n <= 26 ? () => true : (t: number) => t === 1 || t % 5 === 0;
  return (
    <section className="card estudo-bloco estudo-largo">
      <div className="row"><input type="checkbox" checked={ativo} disabled={!editavel} aria-label="Incentivo fiscal sobre o IR" onChange={e => liga(e.target.checked)} />
        <h2 style={{ margin: 0 }}>Incentivo fiscal sobre o IR</h2>
        <span className="note">redução da alíquota por um período (ex.: SUDAM/SUDENE: até 75% do IRPJ por 10 anos)</span></div>
      {!inc && <span className="note">Marque a caixa para considerar um incentivo fiscal neste estudo. Hoje o IR + CSLL vale em todos os anos com a alíquota de {pct(p.ir)}.</span>}
      {inc && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, opacity: ativo ? 1 : 0.6 }}>
            <Campo rot="Redução (%)" valor={inc.reducao} pctv editavel={editavel} onSalvar={v => muda({ reducao: Math.min(1, Math.max(0, v)) })} />
            <Campo rot="Sobre a parcela da alíquota (%)" valor={inc.parcela} pctv editavel={editavel} onSalvar={v => muda({ parcela: Math.min(1, Math.max(0, v)) })} />
            <Campo rot="Duração (anos)" valor={inc.anos} dec={0} editavel={editavel} onSalvar={v => muda({ anos: Math.max(1, Math.min(100, Math.round(v))) })} />
            <label className="fld">Começa
              <select value={inc.inicio} disabled={!editavel} aria-label="Início do incentivo" onChange={e => muda({ inicio: e.target.value as IncentivoIR['inicio'] })}>
                <option value="operacao">1º ano de operação</option><option value="lucro">1º ano com lucro tributável</option><option value="ano">Ano do projeto…</option></select></label>
            {inc.inicio === 'ano' && <Campo rot="Ano do projeto em que começa" valor={inc.anoInicio} dec={0} editavel={editavel} onSalvar={v => muda({ anoInicio: Math.max(1, Math.min(100, Math.round(v))) })} />}
          </div>
          <div style={{ display: 'flex', gap: 28, alignItems: 'center', flexWrap: 'wrap', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8, padding: '10px 14px' }}>
            <div><div className="note">Alíquota no período do incentivo</div><b style={{ fontSize: 20, color: ativo ? 'var(--ok)' : 'var(--muted)' }}>{pct(efet, 2)}</b></div>
            <div className="note" style={{ flex: 1, minWidth: 260 }}>
              {pct(p.ir)} − ({pct(inc.parcela)} × {pct(inc.reducao, 0)}) = <b>{pct(efet, 2)}</b>
              {r.incentivo ? <>, nos anos <b>{r.incentivo.inicio} a {r.incentivo.fim}</b> (calendário {cal(r.incentivo.inicio)} a {cal(r.incentivo.fim)}).</>
                : ativo ? <>. <b>Nenhum ano do estudo usa o incentivo</b> (confira o início e a duração).</> : <>. Desligado: o estudo usa {pct(p.ir)} em todos os anos.</>}
              <br />Depois volta a {pct(p.ir)}. A parte da alíquota que não recebe o incentivo (a CSLL, por exemplo) continua cheia.
              {inc.inicio === 'lucro' && ' Começa no primeiro ano de operação com lucro tributável (EBITDA maior que a depreciação).'}</div>
          </div>
          <div aria-label="Anos do incentivo" style={{ opacity: ativo ? 1 : 0.55 }}>
            <div style={grade}>{r.anos.map(a => (
              <div key={a.ano} style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 10.5, color: 'var(--muted)', height: 14, fontVariantNumeric: 'tabular-nums' }}>{rotulos(a.ano) ? a.ano : ''}</div>
                <div title={`Ano ${a.ano} (${cal(a.ano)}): ${a.fase === 'obra' ? 'obra' : 'IR + CSLL ' + pct(a.aliquotaIr, 2)}`}
                  style={{ height: 14, borderRadius: 3, border: '1px solid ' + (a.fase === 'obra' ? 'var(--line)' : noIncentivo(a) ? 'var(--ok)' : '#b9dcdf'),
                    background: a.fase === 'obra' ? 'var(--calc)' : noIncentivo(a) ? 'var(--ok-soft)' : 'var(--accent-soft)' }} />
              </div>))}
            </div>
            <div className="note" style={{ display: 'flex', gap: 16, marginTop: 6, flexWrap: 'wrap' }}>
              <span><i style={{ display: 'inline-block', width: 11, height: 11, borderRadius: 3, background: 'var(--calc)', border: '1px solid var(--line)', marginRight: 5 }} />obra</span>
              <span><i style={{ display: 'inline-block', width: 11, height: 11, borderRadius: 3, background: 'var(--ok-soft)', border: '1px solid var(--ok)', marginRight: 5 }} />com incentivo ({pct(efet, 2)})</span>
              <span><i style={{ display: 'inline-block', width: 11, height: 11, borderRadius: 3, background: 'var(--accent-soft)', border: '1px solid #b9dcdf', marginRight: 5 }} />alíquota cheia ({pct(p.ir)})</span>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

/** Card da aba Resultados: o que o incentivo muda (sem × com), com a caixa para considerá-lo ou não. */
export function IncentivoResultados({ p, com, sem, editavel, onLigar }: {
  p: Premissas; com: ResultadoEstudo; sem: ResultadoEstudo; editavel: boolean; onLigar: (v: boolean) => void;
}) {
  const inc = p.incentivoIR;
  if (!inc) return null;
  // a diferença sai dos valores como aparecem na tela (arredondados a R$ 10 mil quando em milhões), para a conta visível fechar
  const tela = (v: number) => (Math.abs(v) >= 1e6 ? Math.round(v / 1e4) * 1e4 : v);
  const dif = (a: number, b: number) => (Math.abs(a) >= 1e6 && Math.abs(b) >= 1e6 ? tela(a) - tela(b) : a - b);
  const dv = dif(com.vpl, sem.vpl);
  const irSem = sem.anos.reduce((s, a) => s + a.ir, 0), irCom = com.anos.reduce((s, a) => s + a.ir, 0);
  const verde = { color: 'var(--ok)' };
  const sinal = (v: number) => (v >= 0 ? '+ ' : '− ');
  return (
    <section className="card estudo-bloco">
      <h2>Incentivo fiscal sobre o IR <small className="note">o que muda com o benefício</small></h2>
      <p className="note" style={{ margin: '2px 0 4px' }}>
        Redução de <b>{pct(inc.reducao, 0)}</b> sobre a parcela de <b>{pct(inc.parcela, 0)}</b> da alíquota, por <b>{inc.anos} anos</b>,
        {' '}{inc.inicio === 'operacao' ? <>a partir do <b>1º ano de operação</b></> : inc.inicio === 'lucro' ? <>a partir do <b>1º ano com lucro tributável</b></> : <>a partir do <b>ano {inc.anoInicio}</b></>}
        {com.incentivo && <> (anos {com.incentivo.inicio} a {com.incentivo.fim})</>}. Alíquota de <b>{pct(aliquotaComIncentivo(p.ir, inc), 2)}</b> no período.
        {!com.incentivo && ' Nenhum ano do estudo usa o incentivo.'}
      </p>
      <table className="t estudo-comp">
        <thead><tr><th /><th className="num">Sem o incentivo</th><th className="num">Com o incentivo</th><th className="num">Diferença</th></tr></thead>
        <tbody>
          <tr><td><b>VPL</b></td><td className="num">{brlCurto(sem.vpl)}</td><td className="num"><b>{brlCurto(com.vpl)}</b></td><td className="num" style={dv >= 0 ? verde : undefined}><b>{sinal(dv)}{brlCurto(Math.abs(dv))}</b></td></tr>
          <tr><td><b>TIR</b></td><td className="num">{sem.tir === null ? '—' : pct(sem.tir)}</td><td className="num"><b>{com.tir === null ? '—' : pct(com.tir)}</b></td>
            <td className="num" style={verde}>{sem.tir !== null && com.tir !== null ? <b>{sinal(com.tir - sem.tir)}{nf(Math.abs(com.tir - sem.tir) * 100, 1)} p.p.</b> : '—'}</td></tr>
          <tr><td><b>Payback</b></td><td className="num">{sem.payback ? `ano ${sem.payback}` : 'não paga'}</td><td className="num"><b>{com.payback ? `ano ${com.payback}` : 'não paga'}</b></td><td className="num">{sem.payback === com.payback ? 'igual' : '—'}</td></tr>
          <tr><td><b>IR + CSLL pago no horizonte</b></td><td className="num">{brlCurto(irSem)}</td><td className="num"><b>{brlCurto(irCom)}</b></td><td className="num" style={dif(irSem, irCom) > 0 ? verde : undefined}><b>{sinal(dif(irCom, irSem))}{brlCurto(Math.abs(dif(irSem, irCom)))}</b></td></tr>
        </tbody>
      </table>
      <label className="note" style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6 }}>
        <input type="checkbox" checked={inc.ativo} disabled={!editavel} aria-label="Considerar o incentivo no cálculo" onChange={e => onLigar(e.target.checked)} />
        Considerar o incentivo no cálculo (marque se a empresa já tem direito ao benefício). Desmarcado: o estudo usa a alíquota cheia em todos os anos.</label>
    </section>
  );
}
