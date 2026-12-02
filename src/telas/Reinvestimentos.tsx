import { useState } from 'react';
import { brl, nf } from '../app/ui';
import { parseNum } from '../dominio/normalizacao';
import { anosDaParada, type CapexEstudo, type ParadaRecorrente, type Premissas } from '../dominio/viabilidade';

const TRAT: Record<ParadaRecorrente['tratamento'], string> = { capex: 'CapEx de sustentação', despesa: 'Despesa do ano' };
type FormP = { id: string | null; descricao: string; valor: string; primeiro: string; cada: string; ate: string; base: ParadaRecorrente['base']; tratamento: ParadaRecorrente['tratamento'] };
const FORM_VAZIO: FormP = { id: null, descricao: '', valor: '', primeiro: '', cada: '', ate: '', base: 'projeto', tratamento: 'capex' };

/** Faixa dos anos do horizonte com as paradas marcadas. */
function Faixa({ n, obra, paradas }: { n: number; obra: number; paradas: Set<number> }) {
  const rotulo = n <= 26 ? () => true : (t: number) => t === 1 || t % 5 === 0;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap: 3, alignItems: 'end' }} aria-label="Anos das paradas">
      {Array.from({ length: n }, (_, i) => i + 1).map(t => {
        const eh = paradas.has(t);
        return (
          <div key={t} style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 10.5, color: 'var(--muted)', height: 14 }}>{rotulo(t) ? t : ''}</div>
            <div title={`Ano ${t}${eh ? ': parada' : t <= obra ? ': obra' : ''}`}
              style={{ height: eh ? 26 : 8, marginTop: eh ? 0 : 18, borderRadius: 3, background: eh ? 'var(--warn)' : 'var(--calc)', border: '1px solid ' + (eh ? 'var(--warn)' : 'var(--line)') }} />
          </div>
        );
      })}
    </div>
  );
}

/** Card "Reinvestimentos ao longo da vida": lançamentos pontuais (ano, valor) e paradas de manutenção recorrentes. */
export function Reinvestimentos({ c, p, editavel, onCapex }: { c: CapexEstudo; p: Premissas; editavel: boolean; onCapex: (m: Partial<CapexEstudo>) => void }) {
  const [modo, setModo] = useState<'pontual' | 'recorrente'>('pontual');
  const [novo, setNovo] = useState({ ano: '', descricao: '', valor: '' });
  const [f, setF] = useState<FormP>(FORM_VAZIO);
  const n = p.anosObra + p.anosOperacao;
  const paradas = c.paradas ?? [];
  const cal = (ano: number) => p.anoBase + ano - 1;

  // prévia da parada que está sendo digitada
  const valor = parseNum(f.valor), primeiro = Math.round(parseNum(f.primeiro)), cada = Math.round(parseNum(f.cada)), ate = f.ate.trim() === '' ? 0 : Math.round(parseNum(f.ate));
  const formOk = !Number.isNaN(valor) && valor >= 0 && primeiro >= 1 && cada >= 1 && !Number.isNaN(ate) && ate >= 0;
  const rascunho: ParadaRecorrente | null = formOk ? { id: f.id ?? 'novo', descricao: f.descricao.trim(), valor, primeiro, cada, ate, base: f.base, tratamento: f.tratamento } : null;
  const anosPrev = rascunho ? anosDaParada(rascunho, p.anosObra, n) : [];

  const salvarParada = () => {
    if (!rascunho) return;
    const nova: ParadaRecorrente = { ...rascunho, id: f.id ?? crypto.randomUUID() };
    onCapex({ paradas: f.id ? paradas.map(x => (x.id === f.id ? nova : x)) : [...paradas, nova] });
    setF(FORM_VAZIO);
  };
  const editar = (pa: ParadaRecorrente) => {
    setModo('recorrente');
    setF({ id: pa.id, descricao: pa.descricao, valor: nf(pa.valor, 2), primeiro: String(pa.primeiro), cada: String(pa.cada), ate: pa.ate ? String(pa.ate) : '', base: pa.base, tratamento: pa.tratamento });
  };

  return (
    <section className="card estudo-bloco estudo-largo">
      <h2>Reinvestimentos ao longo da vida</h2>
      <p className="note">Trocas e reformas previstas (CapEx de manutenção). Entram no caixa do ano e depreciam a partir do ano seguinte. Para paradas que se repetem
        (parada geral, troca de revestimento), use o lançamento <b>recorrente</b>.</p>
      <table className="t">
        <thead><tr><th>Quando</th><th>Descrição</th><th>Tratamento</th><th className="num">Valor (R$)</th><th className="num">Total (R$)</th>{editavel && <th className="acoes" />}</tr></thead>
        <tbody>
          {paradas.map(pa => {
            const anos = anosDaParada(pa, p.anosObra, n);
            return (
              <tr key={pa.id}>
                <td style={{ whiteSpace: 'nowrap' }}><span className="pill p-warn"><i />a cada {pa.cada} {pa.cada === 1 ? 'ano' : 'anos'}</span>{' '}
                  <span className="note">{anos.length ? `anos ${anos[0]} a ${anos[anos.length - 1]} · ${anos.length} ${anos.length === 1 ? 'parada' : 'paradas'}` : 'nenhuma no horizonte'}</span></td>
                <td>{pa.descricao || 'Parada de manutenção'}</td><td>{TRAT[pa.tratamento]}</td>
                <td className="num">{brl(pa.valor)}</td><td className="num"><b>{brl(pa.valor * anos.length)}</b></td>
                {editavel && <td className="acoes"><button className="btn small" onClick={() => editar(pa)}>Editar</button>{' '}
                  <button className="btn small danger" onClick={() => onCapex({ paradas: paradas.filter(x => x.id !== pa.id) })}>Excluir</button></td>}
              </tr>
            );
          })}
          {c.reinvestimentos.map((x, i) => (
            <tr key={'r' + i}><td style={{ whiteSpace: 'nowrap' }}>Ano {x.ano} <span className="note">({cal(x.ano)})</span></td><td>{x.descricao}</td><td>{TRAT.capex}</td>
              <td className="num">{brl(x.valor)}</td><td className="num"><b>{brl(x.valor)}</b></td>
              {editavel && <td className="acoes"><button className="btn small danger" onClick={() => onCapex({ reinvestimentos: c.reinvestimentos.filter((_, j) => j !== i) })}>Excluir</button></td>}</tr>
          ))}
          {!c.reinvestimentos.length && !paradas.length && <tr><td colSpan={editavel ? 6 : 5} className="note">Nenhum reinvestimento previsto.</td></tr>}
        </tbody>
      </table>
      {editavel && (
        <div style={{ background: 'var(--accent-soft)', border: '1px dashed var(--accent)', borderRadius: 10, padding: '14px 16px', marginTop: 8, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="row"><b style={{ color: 'var(--cab-g)' }}>{f.id ? 'Editar parada recorrente' : 'Novo reinvestimento'}</b>
            <span className="cg-seg"><button className={modo === 'pontual' ? 'on' : ''} onClick={() => setModo('pontual')}>Pontual</button>
              <button className={modo === 'recorrente' ? 'on' : ''} onClick={() => setModo('recorrente')}>Recorrente</button></span></div>
          {modo === 'pontual' ? (
            <div className="row" style={{ alignItems: 'flex-end' }}>
              <label className="fld" style={{ width: 90 }}>Ano<input className="in num" value={novo.ano} onChange={e => setNovo({ ...novo, ano: e.target.value })} /></label>
              <label className="fld" style={{ flex: 1 }}>Descrição<input className="in" value={novo.descricao} onChange={e => setNovo({ ...novo, descricao: e.target.value })} /></label>
              <label className="fld" style={{ width: 160 }}>Valor (R$)<input className="in num" value={novo.valor} onChange={e => setNovo({ ...novo, valor: e.target.value })} /></label>
              <button className="btn primary" disabled={!(parseNum(novo.ano) >= 1) || Number.isNaN(parseNum(novo.valor))}
                onClick={() => { onCapex({ reinvestimentos: [...c.reinvestimentos, { ano: Math.round(parseNum(novo.ano)), descricao: novo.descricao.trim(), valor: parseNum(novo.valor) }].sort((a, b) => a.ano - b.ano) }); setNovo({ ano: '', descricao: '', valor: '' }); }}>
                Adicionar</button>
            </div>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr repeat(4, minmax(0, 1fr))', gap: 12 }}>
                <label className="fld">Descrição<input className="in" value={f.descricao} maxLength={120} onChange={e => setF({ ...f, descricao: e.target.value })} /></label>
                <label className="fld">Valor por parada (R$)<input className="in num" value={f.valor} onChange={e => setF({ ...f, valor: e.target.value })} /></label>
                <label className="fld">Primeiro ano<input className="in num" value={f.primeiro} onChange={e => setF({ ...f, primeiro: e.target.value })} /></label>
                <label className="fld">A cada (anos)<input className="in num" value={f.cada} onChange={e => setF({ ...f, cada: e.target.value })} /></label>
                <label className="fld">Até o ano do projeto<input className="in num" value={f.ate} placeholder={`fim (${n})`} onChange={e => setF({ ...f, ate: e.target.value })} /></label>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) auto', gap: 12, alignItems: 'end' }}>
                <label className="fld">Primeiro ano conta a partir de
                  <select value={f.base} onChange={e => setF({ ...f, base: e.target.value as FormP['base'] })}>
                    <option value="projeto">Início do projeto (ano 1 do projeto)</option><option value="operacao">Início da operação (1 = 1º ano de operação)</option></select></label>
                <label className="fld">Tratamento
                  <select value={f.tratamento} onChange={e => setF({ ...f, tratamento: e.target.value as FormP['tratamento'] })}>
                    <option value="capex">CapEx de sustentação (deprecia por {p.depreciacaoAnos} anos)</option><option value="despesa">Despesa do ano (deduz o IR no mesmo ano)</option></select></label>
                <div className="row">{f.id && <button className="btn" onClick={() => setF(FORM_VAZIO)}>Cancelar</button>}
                  <button className="btn primary" disabled={!rascunho} onClick={salvarParada}>{f.id ? 'Salvar parada' : 'Adicionar parada recorrente'}</button></div>
              </div>
              {rascunho && (
                <div style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8, padding: '10px 14px' }}>
                  <div className="note" style={{ marginBottom: 6 }}>
                    {anosPrev.length ? <><b>{anosPrev.length} {anosPrev.length === 1 ? 'parada' : 'paradas'}</b> nos anos {anosPrev.length > 12 ? `${anosPrev.slice(0, 10).join(', ')}… ${anosPrev[anosPrev.length - 1]}` : anosPrev.join(', ')}
                      {' '}(calendário {cal(anosPrev[0])} a {cal(anosPrev[anosPrev.length - 1])}) · <b>R$ {nf(valor * anosPrev.length / 1e6, 2)} mi</b> no total · média de R$ {nf(valor * anosPrev.length / n / 1e6, 2)} mi por ano de projeto</>
                      : <b>Nenhuma parada cai dentro do horizonte de {n} anos.</b>}</div>
                  <Faixa n={n} obra={p.anosObra} paradas={new Set(anosPrev)} />
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
