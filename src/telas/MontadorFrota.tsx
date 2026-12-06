import { useEffect, useMemo, useState } from 'react';
import { nf, useAcao } from '../app/ui';
import { salvarMontadorOpex, substituirLinhasDoMontador, type OrcamentoOpex } from '../dados/api';
import { calcularFrota, linhasDaFrota, parcelaAnual, type EquipFrota, type MontadorFrota, type ParamsFrota } from '../dominio/frota';
import { parseNum } from '../dominio/normalizacao';
import { AREAS_SUGERIDAS } from '../dominio/opexCusto';
import type { LinhaEstudo } from '../dominio/viabilidade';

const mi = (v: number) => nf(v / 1e6, 2);

/**
 * Montador de frota e equipamentos móveis: ativo (compra financiada ou locação) + manutenção por hora + diesel por hora.
 * A cada alteração, o orçamento de OpEx recebe de volta as linhas calculadas (locação fixa e diesel variável, por área).
 */
export function MontadorFrotaTela({ orc, empresaId, podeEditar, onSalvo }: {
  orc: OrcamentoOpex; empresaId: string; podeEditar: boolean; onSalvo: (m: MontadorFrota) => void;
}) {
  const acao = useAcao();
  const [cfg, setCfg] = useState<MontadorFrota>(orc.montador as MontadorFrota);
  useEffect(() => setCfg(orc.montador as MontadorFrota), [orc.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  const res = useMemo(() => calcularFrota(cfg), [cfg]);
  const areas = useMemo(() => {
    const usadas = cfg.equipamentos.map(c => c.area.trim()).filter(Boolean);
    return [...AREAS_SUGERIDAS, ...[...new Set(usadas)].filter(a => !AREAS_SUGERIDAS.includes(a))];
  }, [cfg.equipamentos]);

  async function persistir(novo: MontadorFrota) {
    const antes = cfg;
    setCfg(novo);
    const linhas: LinhaEstudo[] = linhasDaFrota(novo, calcularFrota(novo)).map((l, i) => ({
      id: crypto.randomUUID(), secao: 'opex', posicao: i + 1, titulo: false, item: '', descricao: l.descricao, comportamento: l.comportamento, unidade: l.unidade,
      quantidade: l.quantidade, preco: l.preco, moeda: 'BRL', anoInicio: null, anoFim: null, reajuste: 0, deducao: 0, origem: 'parametrica',
      grupo: l.grupo, area: l.area, montador: l.montador,
    }));
    const ok = await acao(async () => { await salvarMontadorOpex(orc.id, novo); await substituirLinhasDoMontador(empresaId, orc.id, linhas); });
    if (ok) onSalvo(novo); else setCfg(antes);
  }
  const mudaParam = (c: Partial<ParamsFrota>) => persistir({ ...cfg, params: { ...cfg.params, ...c } });
  const mudaEquip = (id: string, c: Partial<EquipFrota>) => persistir({ ...cfg, equipamentos: cfg.equipamentos.map(x => (x.id === id ? { ...x, ...c } : x)) });
  const novoEquip = () => persistir({ ...cfg, equipamentos: [...cfg.equipamentos, { id: crypto.randomUUID(), nome: '', area: '', quantidade: 1, modo: 'compra', valor: 0, horasAno: 0, dieselLh: 0, manutHora: 0 }] });
  const apagar = (id: string) => persistir({ ...cfg, equipamentos: cfg.equipamentos.filter(c => c.id !== id) });

  return (
    <>
      <div className="kpis kpi-fit">
        <div className="kpi moldura estudo-kpi"><small>Equipamentos</small><b>{res.unidades}</b><span className="kpi-sub">{cfg.equipamentos.length} {cfg.equipamentos.length === 1 ? 'modelo' : 'modelos'}</span></div>
        <div className="kpi moldura estudo-kpi"><small>Locação e manutenção</small><b>R$ {mi(res.locacao)} mi</b><span className="kpi-sub">por ano · custo fixo</span></div>
        <div className="kpi moldura estudo-kpi"><small>Diesel</small><b>R$ {mi(res.diesel)} mi</b><span className="kpi-sub">{nf(res.litros, 0)} litros por ano · custo variável</span></div>
        <div className="kpi moldura estudo-kpi"><small>Custo anual</small><b>R$ {mi(res.total)} mi</b><span className="kpi-sub">sem a mão de obra dos operadores</span></div>
      </div>
      {res.semPrecoDiesel && <div className="banner">Informe o <b>preço do diesel</b> (R$ por litro): sem ele, o custo do diesel não entra no orçamento.</div>}

      <div className="estudo-premissas" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
        <section className="card estudo-bloco"><h2>Financiamento, margem e diesel</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 12 }}>
            <Num rot="Taxa do financiamento (% a.a.)" valor={cfg.params.taxa * 100} dec={2} editavel={podeEditar} onSalvar={v => mudaParam({ taxa: v / 100 })} />
            <Num rot="Prazo (anos)" valor={cfg.params.prazoAnos} dec={0} editavel={podeEditar} onSalvar={v => mudaParam({ prazoAnos: Math.max(1, Math.round(v)) })} />
            <Num rot="Margem sobre locação e manutenção (%)" valor={cfg.params.margem * 100} dec={2} editavel={podeEditar} onSalvar={v => mudaParam({ margem: v / 100 })} />
            <Num rot="Preço do diesel (R$ por litro)" valor={cfg.params.precoDiesel} dec={2} editavel={podeEditar} onSalvar={v => mudaParam({ precoDiesel: v })} />
          </div>
          <span className="note">Compra: o valor do ativo vira uma parcela anual de financiamento (valor × i ÷ (1 − (1 + i)<sup>−n</sup>)). Locação: o valor mensal informado × 12.
            Locação e manutenção = (ativo + manutenção) × (1 + margem), custo fixo. Diesel = litros × preço, custo variável.
            A mão de obra dos operadores entra no montador de mão de obra (vínculo terceiro).</span>
        </section>
        <section className="card estudo-bloco"><h2>Custo por área</h2>
          <table className="t"><thead><tr><th>Área</th><th className="num">Locação (R$ mi)</th><th className="num">Diesel (R$ mi)</th><th className="num">Total (R$ mi)</th></tr></thead>
            <tbody>
              {res.porArea.map(a => <tr key={a.area}><td>{a.area}</td><td className="num">{mi(a.locacao)}</td><td className="num">{mi(a.diesel)}</td><td className="num"><b>{mi(a.total)}</b></td></tr>)}
              {!res.porArea.length && <tr><td colSpan={4} className="note">Nenhum equipamento ainda.</td></tr>}
              {!!res.porArea.length && <tr style={{ fontWeight: 700 }}><td>Total</td><td className="num">{mi(res.locacao)}</td><td className="num">{mi(res.diesel)}</td><td className="num">{mi(res.total)}</td></tr>}
            </tbody></table>
          <span className="note">A área vem do campo "Área" de cada equipamento.</span>
        </section>
      </div>

      <section className="card estudo-bloco">
        <div className="row"><h2 style={{ margin: 0 }}>Equipamentos</h2><span className="spacer" />{podeEditar && <button className="btn small" onClick={novoEquip}>+ Equipamento</button>}</div>
        <datalist id="areas-frota">{areas.map(a => <option key={a} value={a} />)}</datalist>
        <div className="scroll-x"><table className="t" style={{ tableLayout: 'fixed' }}>
          <colgroup>{[200, 148, 50, 96, 108, 76, 72, 84, 116, 100, ...(podeEditar ? [76] : [])].map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
          <thead><tr style={{ whiteSpace: 'nowrap' }}><th>Equipamento</th><th>Área</th><th className="num">Qtd.</th><th>Ativo</th>
            <th className="num" title="Compra: valor do ativo por unidade. Locação: valor mensal por unidade.">Valor (R$)</th><th className="num">Horas/ano</th><th className="num">Diesel l/h</th>
            <th className="num" title="Peças e serviços de manutenção, por hora trabalhada">Manut. R$/h</th><th className="num">Locação (R$/ano)</th><th className="num">Diesel (R$/ano)</th>{podeEditar && <th className="acoes" />}</tr></thead>
          <tbody>
            {res.equipamentos.map(({ equip: c, locacaoAnual, dieselAnual }) => (
              <tr key={c.id}>
                <td><Txt valor={c.nome} rot="Equipamento" editavel={podeEditar} onSalvar={v => mudaEquip(c.id, { nome: v })} /></td>
                <td><Txt valor={c.area} rot="Área" lista="areas-frota" editavel={podeEditar} onSalvar={v => mudaEquip(c.id, { area: v })} /></td>
                <td className="num"><Num rot={`Quantidade de ${c.nome || 'equipamento'}`} sem valor={c.quantidade} dec={0} editavel={podeEditar} onSalvar={v => mudaEquip(c.id, { quantidade: Math.max(0, Math.round(v)) })} /></td>
                <td>{podeEditar ? <select style={{ width: '100%', minWidth: 0 }} value={c.modo} aria-label={`Ativo de ${c.nome || 'equipamento'}`} onChange={e => mudaEquip(c.id, { modo: e.target.value as EquipFrota['modo'] })}>
                  <option value="compra">Compra</option><option value="locacao">Locação</option></select> : c.modo === 'compra' ? 'Compra' : 'Locação'}</td>
                <td className="num"><Num rot={`Valor de ${c.nome || 'equipamento'}`} sem valor={c.valor} dec={0} editavel={podeEditar} onSalvar={v => mudaEquip(c.id, { valor: Math.max(0, v) })} /></td>
                <td className="num"><Num rot={`Horas por ano de ${c.nome || 'equipamento'}`} sem valor={c.horasAno} dec={0} editavel={podeEditar} onSalvar={v => mudaEquip(c.id, { horasAno: Math.max(0, v) })} /></td>
                <td className="num"><Num rot={`Diesel por hora de ${c.nome || 'equipamento'}`} sem valor={c.dieselLh} dec={1} editavel={podeEditar} onSalvar={v => mudaEquip(c.id, { dieselLh: Math.max(0, v) })} /></td>
                <td className="num"><Num rot={`Manutenção por hora de ${c.nome || 'equipamento'}`} sem valor={c.manutHora} dec={2} editavel={podeEditar} onSalvar={v => mudaEquip(c.id, { manutHora: Math.max(0, v) })} /></td>
                <td className="num"><b>{nf(locacaoAnual, 0)}</b></td>
                <td className="num"><b>{nf(dieselAnual, 0)}</b></td>
                {podeEditar && <td className="acoes"><button className="btn small danger" onClick={() => apagar(c.id)}>Excluir</button></td>}
              </tr>
            ))}
            {!res.equipamentos.length && <tr><td colSpan={podeEditar ? 11 : 10} className="note">Nenhum equipamento ainda. {podeEditar ? 'Use "+ Equipamento" para começar.' : ''}</td></tr>}
            {!!res.equipamentos.length && <tr style={{ fontWeight: 700 }}><td>Total</td><td /><td className="num">{res.unidades}</td><td /><td /><td /><td /><td /><td className="num">{nf(res.locacao, 0)}</td><td className="num">{nf(res.diesel, 0)}</td>{podeEditar && <td />}</tr>}
          </tbody>
        </table></div>
        {!!res.equipamentos.some(e => e.equip.modo === 'compra' && e.equip.valor > 0) && (
          <span className="note">Parcela anual dos ativos comprados: {res.equipamentos.filter(e => e.equip.modo === 'compra' && e.equip.valor > 0)
            .map(e => `${e.equip.nome || 'equipamento'} R$ ${nf(parcelaAnual(e.equip.valor, cfg.params.taxa, cfg.params.prazoAnos), 0)} por unidade`).join(' · ')}.</span>
        )}
        <div style={{ background: 'var(--accent-soft)', border: '1px dashed var(--accent)', borderRadius: 10, padding: '10px 12px' }}>
          <b style={{ color: 'var(--cab-g)' }}>Linhas do orçamento</b>{' '}
          <span className="note">são geradas e atualizadas sozinhas a cada alteração: por área, uma linha fixa de "Locação de equipamentos" e uma variável de "Diesel dos equipamentos"
            (em litros), com grupo e área já preenchidos. Elas entram no OpEx dos estudos que usam este orçamento e no quadro de custo por tonelada.</span>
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
