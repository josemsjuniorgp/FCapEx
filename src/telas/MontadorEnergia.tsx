import { useEffect, useMemo, useState } from 'react';
import { nf, useAcao } from '../app/ui';
import { salvarMontadorOpex, substituirLinhasDoMontador, type OrcamentoOpex } from '../dados/api';
import { calcularEnergia, fdDoTipo, linhasDaEnergia, TIPOS_CARGA, type CargaEnergia, type MontadorEnergia, type ParamsEnergia } from '../dominio/energia';
import { parseNum } from '../dominio/normalizacao';
import { AREAS_SUGERIDAS } from '../dominio/opexCusto';
import type { LinhaEstudo } from '../dominio/viabilidade';

const mi = (v: number) => nf(v / 1e6, 2);

/**
 * Montador de energia elétrica: cargas (potência instalada × fator de demanda) × horas de operação → MWh por ano → custo.
 * A cada alteração, o orçamento de OpEx recebe de volta as linhas calculadas (uma linha variável por área, em MWh).
 */
export function MontadorEnergiaTela({ orc, empresaId, podeEditar, onSalvo }: {
  orc: OrcamentoOpex; empresaId: string; podeEditar: boolean; onSalvo: (m: MontadorEnergia) => void;
}) {
  const acao = useAcao();
  const [cfg, setCfg] = useState<MontadorEnergia>(orc.montador as MontadorEnergia);
  useEffect(() => setCfg(orc.montador as MontadorEnergia), [orc.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  const res = useMemo(() => calcularEnergia(cfg), [cfg]);
  const areas = useMemo(() => {
    const usadas = cfg.cargas.map(c => c.area.trim()).filter(Boolean);
    return [...AREAS_SUGERIDAS, ...[...new Set(usadas)].filter(a => !AREAS_SUGERIDAS.includes(a))];
  }, [cfg.cargas]);

  async function persistir(novo: MontadorEnergia) {
    const antes = cfg;
    setCfg(novo);
    const linhas: LinhaEstudo[] = linhasDaEnergia(novo, calcularEnergia(novo)).map((l, i) => ({
      id: crypto.randomUUID(), secao: 'opex', posicao: i + 1, titulo: false, item: '', descricao: l.descricao, comportamento: 'variavel', unidade: l.unidade,
      quantidade: l.quantidade, preco: l.preco, moeda: 'BRL', anoInicio: null, anoFim: null, reajuste: 0, deducao: 0, origem: 'parametrica',
      grupo: l.grupo, area: l.area, montador: l.montador,
    }));
    const ok = await acao(async () => { await salvarMontadorOpex(orc.id, novo); await substituirLinhasDoMontador(empresaId, orc.id, linhas); });
    if (ok) onSalvo(novo); else setCfg(antes);
  }
  const mudaParam = (c: Partial<ParamsEnergia>) => persistir({ ...cfg, params: { ...cfg.params, ...c } });
  const mudaCarga = (id: string, c: Partial<CargaEnergia>) => persistir({
    ...cfg, cargas: cfg.cargas.map(x => {
      if (x.id !== id) return x;
      const n = { ...x, ...c };
      if (c.tipo && c.tipo !== x.tipo) n.fd = fdDoTipo(c.tipo);   // trocar o tipo traz o fator de demanda da tabela
      return n;
    }),
  });
  const novaCarga = () => persistir({ ...cfg, cargas: [...cfg.cargas, { id: crypto.randomUUID(), nome: '', area: '', quantidade: 1, kw: 0, tipo: 'motor', fd: fdDoTipo('motor'), horasAno: null }] });
  const apagar = (id: string) => persistir({ ...cfg, cargas: cfg.cargas.filter(c => c.id !== id) });

  return (
    <>
      <div className="kpis kpi-fit">
        <div className="kpi moldura estudo-kpi"><small>Potência instalada</small><b>{nf(res.instaladaKw, 0)} kW</b><span className="kpi-sub">{cfg.cargas.length} {cfg.cargas.length === 1 ? 'carga' : 'cargas'}</span></div>
        <div className="kpi moldura estudo-kpi"><small>Demanda</small><b>{nf(res.demandaKw, 0)} kW</b><span className="kpi-sub">{res.instaladaKw > 0 ? `fator médio ${nf(res.demandaKw / res.instaladaKw, 2)}` : 'instalada × fator de demanda'}</span></div>
        <div className="kpi moldura estudo-kpi"><small>Consumo</small><b>{nf(res.mwhAno, 0)} MWh</b><span className="kpi-sub">{res.kwhPorT !== null ? `por ano · ${nf(res.kwhPorT, 2)} kWh/t` : 'por ano'}</span></div>
        <div className="kpi moldura estudo-kpi"><small>Custo anual</small><b>R$ {mi(res.custoAnual)} mi</b><span className="kpi-sub">custo variável</span></div>
      </div>
      {res.semPreco && <div className="banner">Informe o <b>preço da energia</b> (R$ por MWh): sem ele, o custo não entra no orçamento.</div>}

      <div className="estudo-premissas" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
        <section className="card estudo-bloco"><h2>Preço, horas e produtividade</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 12 }}>
            <Num rot="Preço da energia (R$ por MWh)" valor={cfg.params.precoMWh} dec={2} editavel={podeEditar} onSalvar={v => mudaParam({ precoMWh: v })} />
            <Num rot="Horas de operação por ano (padrão)" valor={cfg.params.horasAno} dec={0} editavel={podeEditar} onSalvar={v => mudaParam({ horasAno: Math.min(8784, Math.max(0, v)) })} />
            <Num rot="Produtividade da planta (t/h, opcional)" valor={cfg.params.produtividade} dec={2} editavel={podeEditar} onSalvar={v => mudaParam({ produtividade: Math.max(0, v) })} />
          </div>
          <span className="note">Demanda = quantidade × potência instalada × fator de demanda (FD). O FD vem da tabela do tipo de carga e pode ser ajustado.
            Consumo = demanda × horas ÷ 1000; custo = consumo × preço. A produtividade só serve para mostrar o consumo específico (kWh/t).
            Informe o preço médio da energia conforme a sua cotação ou tarifa.</span>
        </section>
        <section className="card estudo-bloco"><h2>Consumo por área</h2>
          <table className="t"><thead><tr><th>Área</th><th className="num">Demanda (kW)</th><th className="num">Consumo (MWh/ano)</th><th className="num">Custo (R$ mi)</th></tr></thead>
            <tbody>
              {res.porArea.map(a => <tr key={a.area}><td>{a.area}</td><td className="num">{nf(a.demandaKw, 0)}</td><td className="num">{nf(a.mwhAno, 0)}</td><td className="num"><b>{mi(a.custoAnual)}</b></td></tr>)}
              {!res.porArea.length && <tr><td colSpan={4} className="note">Nenhuma carga ainda.</td></tr>}
              {!!res.porArea.length && <tr style={{ fontWeight: 700 }}><td>Total</td><td className="num">{nf(res.demandaKw, 0)}</td><td className="num">{nf(res.mwhAno, 0)}</td><td className="num">{mi(res.custoAnual)}</td></tr>}
            </tbody></table>
          <span className="note">A área vem do campo "Área" de cada carga.</span>
        </section>
      </div>

      <section className="card estudo-bloco">
        <div className="row"><h2 style={{ margin: 0 }}>Cargas</h2><span className="spacer" />{podeEditar && <button className="btn small" onClick={novaCarga}>+ Carga</button>}</div>
        <datalist id="areas-energia">{areas.map(a => <option key={a} value={a} />)}</datalist>
        <div className="scroll-x"><table className="t" style={{ tableLayout: 'fixed' }}>
          <colgroup>{[190, 168, 42, 172, 78, 68, 70, 70, 62, 96, ...(podeEditar ? [66] : [])].map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
          <thead><tr style={{ whiteSpace: 'nowrap' }}><th>Equipamento</th><th>Área</th><th className="num">Qtd.</th><th>Tipo de carga</th>
            <th className="num" title="Potência instalada de cada unidade">kW (un.)</th><th className="num" title="Fator de demanda: parte da potência instalada que está em uso">FD</th>
            <th className="num" title="Vazio = horas gerais">Horas/ano</th><th className="num">Dem. (kW)</th><th className="num">MWh/ano</th><th className="num">Custo (R$/ano)</th>{podeEditar && <th className="acoes" />}</tr></thead>
          <tbody>
            {res.cargas.map(({ carga: c, demandaKw, mwhAno, custoAnual }) => (
              <tr key={c.id}>
                <td><Txt valor={c.nome} rot="Equipamento" editavel={podeEditar} onSalvar={v => mudaCarga(c.id, { nome: v })} /></td>
                <td><Txt valor={c.area} rot="Área" lista="areas-energia" editavel={podeEditar} onSalvar={v => mudaCarga(c.id, { area: v })} /></td>
                <td className="num"><Num rot={`Quantidade de ${c.nome || 'carga'}`} sem valor={c.quantidade} dec={0} editavel={podeEditar} onSalvar={v => mudaCarga(c.id, { quantidade: Math.max(0, Math.round(v)) })} /></td>
                <td>{podeEditar ? <select style={{ width: '100%', minWidth: 0 }} value={c.tipo} aria-label={`Tipo de carga de ${c.nome || 'carga'}`} onChange={e => mudaCarga(c.id, { tipo: e.target.value })}>
                  {TIPOS_CARGA.map(t => <option key={t.k} value={t.k}>{t.nome}</option>)}</select> : TIPOS_CARGA.find(t => t.k === c.tipo)?.nome}</td>
                <td className="num"><Num rot={`Potência de ${c.nome || 'carga'}`} sem valor={c.kw} dec={2} editavel={podeEditar} onSalvar={v => mudaCarga(c.id, { kw: Math.max(0, v) })} /></td>
                <td className="num"><Num rot={`Fator de demanda de ${c.nome || 'carga'}`} sem valor={c.fd} dec={2} editavel={podeEditar} onSalvar={v => mudaCarga(c.id, { fd: Math.min(1, Math.max(0, v)) })} /></td>
                <td className="num"><Num rot={`Horas por ano de ${c.nome || 'carga'}`} sem vazioOk placeholder={nf(cfg.params.horasAno, 0)} valor={c.horasAno} dec={0} editavel={podeEditar}
                  onSalvar={v => mudaCarga(c.id, { horasAno: v === null ? null : Math.min(8784, Math.max(0, v)) })} /></td>
                <td className="num">{nf(demandaKw, 1)}</td>
                <td className="num">{nf(mwhAno, 0)}</td>
                <td className="num"><b>{nf(custoAnual, 0)}</b></td>
                {podeEditar && <td className="acoes"><button className="btn small danger" onClick={() => apagar(c.id)}>Excluir</button></td>}
              </tr>
            ))}
            {!res.cargas.length && <tr><td colSpan={podeEditar ? 11 : 10} className="note">Nenhuma carga ainda. {podeEditar ? 'Use "+ Carga" para começar.' : ''}</td></tr>}
            {!!res.cargas.length && <tr style={{ fontWeight: 700 }}><td>Total</td><td /><td /><td /><td className="num">{nf(res.instaladaKw, 1)}</td><td /><td /><td className="num">{nf(res.demandaKw, 1)}</td><td className="num">{nf(res.mwhAno, 0)}</td><td className="num">{nf(res.custoAnual, 0)}</td>{podeEditar && <td />}</tr>}
          </tbody>
        </table></div>
        <div style={{ background: 'var(--accent-soft)', border: '1px dashed var(--accent)', borderRadius: 10, padding: '10px 12px' }}>
          <b style={{ color: 'var(--cab-g)' }}>Linhas do orçamento</b>{' '}
          <span className="note">são geradas e atualizadas sozinhas a cada alteração: por área, uma linha variável de "Energia elétrica" (em MWh), com grupo e área já preenchidos.
            Elas entram no OpEx dos estudos que usam este orçamento e no quadro de custo por tonelada.</span>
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

/** Número que grava ao sair; `sem` = sem rótulo visível (dentro de tabela); `vazioOk` = campo vazio vale "sem valor" (null). */
function Num<T extends number | null>({ rot, valor, dec, editavel, sem, vazioOk, placeholder, onSalvar }: {
  rot: string; valor: T; dec: number; editavel: boolean; sem?: boolean; vazioOk?: boolean; placeholder?: string; onSalvar: (v: T extends null ? number | null : number) => void;
}) {
  const mostra = valor === null || valor === undefined ? '' : nf(valor as number, dec);
  const [v, setV] = useState(mostra);
  useEffect(() => setV(mostra), [mostra]);
  const grava = () => {
    if (v === mostra) return;
    if (vazioOk && v.trim() === '') { onSalvar(null as never); return; }
    const x = parseNum(v);
    if (Number.isNaN(x)) setV(mostra); else onSalvar(x as never);
  };
  const campo = editavel
    ? <input className="in num" style={{ width: '100%' }} value={v} placeholder={placeholder} aria-label={rot} onChange={e => setV(e.target.value)} onBlur={grava}
        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLElement).blur(); if (e.key === 'Escape') { setV(mostra); (e.target as HTMLElement).blur(); } }} />
    : <span>{mostra}</span>;
  return sem ? campo : <label className="fld">{rot}{campo}</label>;
}
