import { useEffect, useMemo, useState } from 'react';
import { nf, useAcao } from '../app/ui';
import { salvarMontadorOpex, substituirLinhasDoMontador, type OrcamentoOpex } from '../dados/api';
import { parseNum } from '../dominio/normalizacao';
import {
  calcularMaoDeObra, linhasDoMontador, type CargoMO, type MontadorMO, type ParamsMO,
} from '../dominio/maoDeObra';
import { AREAS_SUGERIDAS } from '../dominio/opexCusto';
import type { LinhaEstudo } from '../dominio/viabilidade';

const mi = (v: number) => nf(v / 1e6, 2);

/**
 * Montador de mão de obra: cargos × turnos × salário × encargos → efetivo e custo anual.
 * A cada alteração, o orçamento de OpEx recebe de volta as linhas calculadas (uma por vínculo e área).
 */
export function MontadorMaoDeObra({ orc, empresaId, podeEditar, onSalvo }: {
  orc: OrcamentoOpex; empresaId: string; podeEditar: boolean; onSalvo: (m: MontadorMO) => void;
}) {
  const acao = useAcao();
  const [cfg, setCfg] = useState<MontadorMO>(orc.montador as MontadorMO);
  useEffect(() => setCfg(orc.montador as MontadorMO), [orc.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  const res = useMemo(() => calcularMaoDeObra(cfg), [cfg]);
  const areas = useMemo(() => {
    const usadas = cfg.cargos.map(c => c.area.trim()).filter(Boolean);
    return [...AREAS_SUGERIDAS, ...[...new Set(usadas)].filter(a => !AREAS_SUGERIDAS.includes(a))];
  }, [cfg.cargos]);

  async function persistir(novo: MontadorMO) {
    const antes = cfg;
    setCfg(novo);
    const linhas: LinhaEstudo[] = linhasDoMontador(calcularMaoDeObra(novo)).map((l, i) => ({
      id: crypto.randomUUID(), secao: 'opex', posicao: i + 1, titulo: false, item: '', descricao: l.descricao, comportamento: 'fixo', unidade: 'ano',
      quantidade: 1, preco: l.valor, moeda: 'BRL', anoInicio: null, anoFim: null, reajuste: 0, deducao: 0, origem: 'parametrica',
      grupo: l.grupo, area: l.area, montador: l.montador,
    }));
    const ok = await acao(async () => { await salvarMontadorOpex(orc.id, novo); await substituirLinhasDoMontador(empresaId, orc.id, linhas); });
    if (ok) onSalvo(novo); else setCfg(antes);
  }
  const mudaParam = (c: Partial<ParamsMO>) => persistir({ ...cfg, params: { ...cfg.params, ...c } });
  const mudaCargo = (id: string, c: Partial<CargoMO>) => persistir({
    ...cfg, cargos: cfg.cargos.map(x => {
      if (x.id !== id) return x;
      const n = { ...x, ...c };
      if (c.regime === 'adm') n.turnos = 1;
      if (c.regime === 'turno' && x.regime === 'adm') n.turnos = cfg.params.turnosPadrao;
      return n;
    }),
  });
  const novoCargo = () => persistir({
    ...cfg, cargos: [...cfg.cargos, { id: crypto.randomUUID(), funcao: '', vinculo: 'proprio', area: '', regime: 'turno', posicoes: 1, turnos: cfg.params.turnosPadrao, salario: 0 }],
  });
  const apagarCargo = (id: string) => persistir({ ...cfg, cargos: cfg.cargos.filter(c => c.id !== id) });

  return (
    <>
      <div className="kpis kpi-fit">
        <div className="kpi moldura estudo-kpi"><small>Efetivo total</small><b>{res.efetivo}</b><span className="kpi-sub">{res.proprio.efetivo} próprios · {res.terceiro.efetivo} terceiros</span></div>
        <div className="kpi moldura estudo-kpi"><small>Custo anual</small><b>R$ {mi(res.anual)} mi</b><span className="kpi-sub">com encargos e benefícios</span></div>
        <div className="kpi moldura estudo-kpi"><small>Mão de obra própria</small><b>R$ {mi(res.proprio.anual)} mi</b><span className="kpi-sub">{res.proprio.efetivo} pessoas</span></div>
        <div className="kpi moldura estudo-kpi"><small>Mão de obra terceirizada</small><b>R$ {mi(res.terceiro.anual)} mi</b><span className="kpi-sub">{res.terceiro.efetivo} pessoas</span></div>
      </div>

      <div className="estudo-premissas" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
        <section className="card estudo-bloco"><h2>Regime e encargos</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 12 }}>
            <Num rot="Turnos por dia (padrão)" valor={cfg.params.turnosPadrao} dec={0} editavel={podeEditar} onSalvar={v => mudaParam({ turnosPadrao: Math.max(1, Math.round(v)) })} />
            <Num rot="Cobertura de férias (%)" valor={cfg.params.ferias * 100} dec={2} editavel={podeEditar} onSalvar={v => mudaParam({ ferias: v / 100 })} />
            <Num rot="Reserva (%)" valor={cfg.params.reserva * 100} dec={2} editavel={podeEditar} onSalvar={v => mudaParam({ reserva: v / 100 })} />
            <Num rot="Encargos · próprio" valor={cfg.params.fatorProprio} dec={2} editavel={podeEditar} onSalvar={v => mudaParam({ fatorProprio: v })} />
            <Num rot="Encargos · terceiro" valor={cfg.params.fatorTerceiro} dec={2} editavel={podeEditar} onSalvar={v => mudaParam({ fatorTerceiro: v })} />
          </div>
          <span className="note">Regime de turno recebe a cobertura de férias e a reserva (efetivo = base × (1 + férias + reserva), arredondado para cima). A reserva cobre
            afastamentos e rotatividade. O regime administrativo não recebe. O fator multiplica o salário base e leva encargos e benefícios.</span>
        </section>
        <section className="card estudo-bloco"><h2>Efetivo por área e regime</h2>
          <table className="t"><thead><tr><th>Área</th><th className="num">Turno</th><th className="num">Administrativo</th><th className="num">Total</th><th className="num">R$ mi/ano</th></tr></thead>
            <tbody>
              {res.porArea.map(a => <tr key={a.area}><td>{a.area}</td><td className="num">{a.turno}</td><td className="num">{a.adm}</td><td className="num"><b>{a.total}</b></td><td className="num">{mi(a.anual)}</td></tr>)}
              {!res.porArea.length && <tr><td colSpan={5} className="note">Nenhum cargo ainda.</td></tr>}
              {!!res.porArea.length && <tr style={{ fontWeight: 700 }}><td>Total</td><td className="num">{res.porArea.reduce((s, a) => s + a.turno, 0)}</td>
                <td className="num">{res.porArea.reduce((s, a) => s + a.adm, 0)}</td><td className="num">{res.efetivo}</td><td className="num">{mi(res.anual)}</td></tr>}
            </tbody></table>
          <span className="note">Equivale às tabelas de efetivo próprio e terceiro de um relatório de OpEx.</span>
        </section>
      </div>

      <section className="card estudo-bloco">
        <div className="row"><h2 style={{ margin: 0 }}>Cargos</h2><span className="spacer" />{podeEditar && <button className="btn small" onClick={novoCargo}>+ Cargo</button>}</div>
        <datalist id="areas-mo">{areas.map(a => <option key={a} value={a} />)}</datalist>
        <div className="scroll-x"><table className="t" style={{ tableLayout: 'fixed' }}>
          <colgroup>{[240, 104, 124, 96, 66, 66, 56, 66, 104, 118, ...(podeEditar ? [76] : [])].map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
          <thead><tr><th>Função</th><th>Vínculo</th><th>Área</th><th>Regime</th><th className="num">Pos./turno</th><th className="num">Turnos</th><th className="num">Base</th>
            <th className="num">Efetivo</th><th className="num">Salário (R$/mês)</th><th className="num">Custo anual (R$)</th>{podeEditar && <th className="acoes" />}</tr></thead>
          <tbody>
            {res.cargos.map(({ cargo: c, base, efetivo, anual }) => (
              <tr key={c.id}>
                <td><Txt valor={c.funcao} rot="Função" editavel={podeEditar} onSalvar={v => mudaCargo(c.id, { funcao: v })} /></td>
                <td>{podeEditar ? <select style={{ width: '100%', minWidth: 0 }} value={c.vinculo} aria-label={`Vínculo de ${c.funcao || 'cargo'}`} onChange={e => mudaCargo(c.id, { vinculo: e.target.value as CargoMO['vinculo'] })}>
                  <option value="proprio">Próprio</option><option value="terceiro">Terceiro</option></select> : c.vinculo === 'proprio' ? 'Próprio' : 'Terceiro'}</td>
                <td><Txt valor={c.area} rot="Área" lista="areas-mo" editavel={podeEditar} onSalvar={v => mudaCargo(c.id, { area: v })} /></td>
                <td>{podeEditar ? <select style={{ width: '100%', minWidth: 0 }} value={c.regime} aria-label={`Regime de ${c.funcao || 'cargo'}`} onChange={e => mudaCargo(c.id, { regime: e.target.value as CargoMO['regime'] })}>
                  <option value="turno">Turno</option><option value="adm">Adm.</option></select> : c.regime === 'turno' ? 'Turno' : 'Adm.'}</td>
                <td className="num"><Num rot={`Posições por turno de ${c.funcao || 'cargo'}`} sem valor={c.posicoes} dec={0} editavel={podeEditar} onSalvar={v => mudaCargo(c.id, { posicoes: Math.max(0, v) })} /></td>
                <td className="num">{c.regime === 'adm' ? 1 : <Num rot={`Turnos de ${c.funcao || 'cargo'}`} sem valor={c.turnos} dec={0} editavel={podeEditar} onSalvar={v => mudaCargo(c.id, { turnos: Math.max(1, Math.round(v)) })} />}</td>
                <td className="num">{base}</td>
                <td className="num"><b>{efetivo}</b></td>
                <td className="num"><Num rot={`Salário de ${c.funcao || 'cargo'}`} sem valor={c.salario} dec={0} editavel={podeEditar} onSalvar={v => mudaCargo(c.id, { salario: Math.max(0, v) })} /></td>
                <td className="num"><b>{nf(anual, 0)}</b></td>
                {podeEditar && <td className="acoes"><button className="btn small danger" onClick={() => apagarCargo(c.id)}>Excluir</button></td>}
              </tr>
            ))}
            {!res.cargos.length && <tr><td colSpan={podeEditar ? 11 : 10} className="note">Nenhum cargo ainda. {podeEditar ? 'Use "+ Cargo" para começar.' : ''}</td></tr>}
            {!!res.cargos.length && <tr style={{ fontWeight: 700 }}><td>Total</td><td /><td /><td /><td /><td /><td /><td className="num">{res.efetivo}</td><td /><td className="num">{nf(res.anual, 0)}</td>{podeEditar && <td />}</tr>}
          </tbody>
        </table></div>
        <div style={{ background: 'var(--accent-soft)', border: '1px dashed var(--accent)', borderRadius: 10, padding: '10px 12px' }}>
          <b style={{ color: 'var(--cab-g)' }}>Linhas do orçamento</b>{' '}
          <span className="note">são geradas e atualizadas sozinhas a cada alteração: uma linha fixa por vínculo e área ("Mão de obra própria · Planta" etc.), com grupo e área
            já preenchidos. Elas entram no OpEx dos estudos que usam este orçamento e no quadro de custo por tonelada.</span>
        </div>
      </section>
    </>
  );
}

/** Texto que grava ao sair (Enter confirma, Esc desfaz). */
function Txt({ valor, rot, lista, editavel, onSalvar }: { valor: string; rot: string; lista?: string; editavel: boolean; onSalvar: (v: string) => void }) {
  const [v, setV] = useState(valor);
  useEffect(() => setV(valor), [valor]);
  if (!editavel) return <span>{valor}</span>;
  return <input className="in" style={{ width: '100%' }} list={lista} value={v} title={v} aria-label={rot} maxLength={120} onChange={e => setV(e.target.value)}
    onBlur={() => { if (v.trim() !== valor) onSalvar(v.trim()); }}
    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLElement).blur(); if (e.key === 'Escape') { setV(valor); (e.target as HTMLElement).blur(); } }} />;
}

/** Número que grava ao sair; `sem` = sem rótulo visível (dentro de tabela). */
function Num({ rot, valor, dec, editavel, sem, onSalvar }: { rot: string; valor: number; dec: number; editavel: boolean; sem?: boolean; onSalvar: (v: number) => void }) {
  const mostra = nf(valor, dec);
  const [v, setV] = useState(mostra);
  useEffect(() => setV(mostra), [mostra]);
  const campo = editavel
    ? <input className="in num" style={{ width: '100%' }} value={v} aria-label={rot} onChange={e => setV(e.target.value)}
        onBlur={() => { if (v === mostra) return; const x = parseNum(v); if (Number.isNaN(x)) setV(mostra); else onSalvar(x); }}
        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLElement).blur(); if (e.key === 'Escape') { setV(mostra); (e.target as HTMLElement).blur(); } }} />
    : <span>{mostra}</span>;
  return sem ? campo : <label className="fld">{rot}{campo}</label>;
}
