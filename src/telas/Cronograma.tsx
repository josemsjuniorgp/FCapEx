import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSessao } from '../app/Sessao';
import { brl, brlCurto, Confirmar, Dialogo, nf, plural, useAcao } from '../app/ui';
import {
  atualizarDepCrono, atualizarEstudo, atualizarItemCrono, atualizarProjeto, excluirDepsCrono, excluirItensCrono, inserirDepCrono, inserirItensCrono,
  listarCronograma, listarEstudos, listarPxs, revisoesDaEmpresa, type Estudo, type Projeto, type Px,
} from '../dados/api';
import { parseNum } from '../dominio/normalizacao';
import {
  anoDe, calcularCronograma, criaCiclo, custoDoItem, DIAS_ANO, dataBr, dataBrCompleta, desembolsoPorAno, diasEntre, emMeses, NIVEL_MAX,
  nivelMaximo, somarDias, type AreasDosMapas, type DepCrono, type ItemCrono, type TipoCrono,
} from '../dominio/cronograma';
import { normalizarCapex, normalizarPremissas } from '../dominio/viabilidade';
import { areasDosMapas, totaisDosMapas } from './estudoDados';

const LINHA = 32;
const NOME_TIPO: Record<TipoCrono, string> = { pacote: 'pacote', atividade: 'atividade', marco: 'marco' };
const pctTxt = (f: number, d = 0) => nf(f * 100, d) + '%';

/**
 * Aba Cronograma do projeto: EAP (pacotes, atividades e marcos), dependências Término → Início, Gantt com caminho crítico,
 * desembolso do CapEx por ano de obra e a ligação com os estudos do Modelo de Negócio.
 */
export function AbaCronograma({ projeto, podeEditar, onMudou }: { projeto: Projeto; podeEditar: boolean; onMudou: () => void }) {
  const { empresa, parametrosDe } = useSessao();
  const acao = useAcao();
  const [itens, setItens] = useState<ItemCrono[]>([]);
  const [deps, setDeps] = useState<DepCrono[]>([]);
  const [areas, setAreas] = useState<AreasDosMapas>({});
  const [pxs, setPxs] = useState<Px[]>([]);
  const [capexMapas, setCapexMapas] = useState(0);
  const [estudos, setEstudos] = useState<Estudo[]>([]);
  const [carregado, setCarregado] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [colapsados, setColapsados] = useState<Set<string>>(new Set());
  const [mostrarDeps, setMostrarDeps] = useState(true);
  const [destacar, setDestacar] = useState(true);
  const [mostrarFolgas, setMostrarFolgas] = useState(true);
  const [zoom, setZoom] = useState<'meses' | 'trimestres'>('meses');
  const [manter, setManter] = useState(true);
  const [aplicar, setAplicar] = useState(false);

  const carregar = useCallback(async () => {
    if (!empresa) return;
    const [cr, px, rv, es] = await Promise.all([listarCronograma(projeto.id), listarPxs(empresa.id), revisoesDaEmpresa(empresa.id), listarEstudos(empresa.id)]);
    const meus = px.filter(x => x.projeto_id === projeto.id);
    const [tot, ar] = await Promise.all([totaisDosMapas(meus, rv, parametrosDe), areasDosMapas(meus, rv, parametrosDe)]);
    setItens(cr.itens); setDeps(cr.deps); setPxs(meus); setAreas(ar); setEstudos(es.filter(e => e.projeto_id === projeto.id));
    setCapexMapas(Object.values(tot).reduce((s, v) => s + v, 0)); setCarregado(true);
  }, [empresa, projeto.id, parametrosDe]);
  useEffect(() => { carregar(); }, [carregar]);
  const recarregarCrono = async () => { const cr = await listarCronograma(projeto.id); setItens(cr.itens); setDeps(cr.deps); };

  const r = useMemo(() => calcularCronograma(itens, deps), [itens, deps]);
  const d = useMemo(() => desembolsoPorAno(itens, r, areas), [itens, r, areas]);
  const est = r.estrutura;
  const partida = projeto.data_partida;
  const dia = (n: number) => dataBr(somarDias(partida, n));
  const oculta = (id: string) => { let p = est.pai.get(id) ?? null; while (p) { if (colapsados.has(p)) return true; p = est.pai.get(p) ?? null; } return false; };
  const visiveis = est.ordem.filter(it => !oculta(it.id));
  const bloco = (id: string) => [id, ...(est.filhos.get(id) ?? [])];

  if (!empresa) return null;

  // ------------------------------------------------------------ edição da EAP
  async function salvarItem(id: string, campos: Partial<ItemCrono>) {
    const antes = itens.find(i => i.id === id);
    if (!antes) return;
    setItens(l => l.map(i => (i.id === id ? { ...i, ...campos } : i)));
    if (!(await acao(() => atualizarItemCrono(id, campos)))) setItens(l => l.map(i => (i.id === id ? antes : i)));
  }
  async function adicionar(tipo: TipoCrono) {
    const ordem = est.ordem;
    const idx = sel ? ordem.findIndex(x => x.id === sel) : ordem.length - 1;
    const s = idx >= 0 ? ordem[idx] : null;
    const nivel = !s ? 1 : s.tipo === 'pacote' ? Math.min(NIVEL_MAX, s.nivel + 1) : s.nivel;
    const a = s?.posicao ?? 0, b = idx >= 0 ? ordem[idx + 1]?.posicao : undefined;
    const novo: ItemCrono = {
      id: crypto.randomUUID(), posicao: b === undefined ? a + 1 : (a + b) / 2, nivel, tipo,
      nome: tipo === 'pacote' ? 'Novo pacote' : tipo === 'marco' ? 'Novo marco' : 'Nova atividade', duracao: tipo === 'atividade' ? 10 : 0,
      custoModo: 'nenhum', custoValor: null, mapaId: null, area: '', pct: 1,
    };
    if (await acao(() => inserirItensCrono(empresa!.id, projeto.id, [novo]))) {
      setItens(l => [...l, novo]); setSel(novo.id);
      if (s && colapsados.has(s.id)) setColapsados(c => { const n = new Set(c); n.delete(s.id); return n; });
    }
  }
  async function criarEapInicial() {
    const nomes = ['Engenharia', 'Suprimentos', 'Obras civis', 'Montagem', 'Comissionamento'];
    const novos: ItemCrono[] = nomes.map((nome, i) => ({
      id: crypto.randomUUID(), posicao: i + 1, nivel: 1, tipo: 'pacote', nome, duracao: 0, custoModo: 'nenhum', custoValor: null, mapaId: null, area: '', pct: 1,
    }));
    if (await acao(() => inserirItensCrono(empresa!.id, projeto.id, novos), 'EAP inicial criada.')) setItens(novos);
  }
  async function mudarNivel(delta: 1 | -1) {
    if (!sel) return;
    const ordem = est.ordem, idx = ordem.findIndex(x => x.id === sel), it = ordem[idx];
    const ids = bloco(sel);
    const novoNivel = it.nivel + delta;
    if (novoNivel < 1 || novoNivel > nivelMaximo(ordem, idx) || ordem.filter(x => ids.includes(x.id)).some(x => x.nivel + delta > NIVEL_MAX)) return;
    const antes = itens;
    setItens(l => l.map(x => (ids.includes(x.id) ? { ...x, nivel: x.nivel + delta } : x)));
    const ok = await acao(async () => { for (const x of ordem.filter(o => ids.includes(o.id))) await atualizarItemCrono(x.id, { nivel: x.nivel + delta }); });
    if (!ok) setItens(antes);
  }
  async function mover(dir: -1 | 1) {
    if (!sel) return;
    const irmaos = est.ordem.filter(x => est.pai.get(x.id) === est.pai.get(sel));
    const i = irmaos.findIndex(x => x.id === sel), alvo = irmaos[i + dir];
    if (!alvo) return;
    const meu = bloco(sel), dele = bloco(alvo.id);
    const resto = est.ordem.map(x => x.id).filter(id => !meu.includes(id));
    const pos = dir < 0 ? resto.indexOf(alvo.id) : resto.indexOf(dele[dele.length - 1]) + 1;
    const nova = [...resto.slice(0, pos), ...meu, ...resto.slice(pos)];
    const mudou = nova.map((id, k) => ({ id, posicao: k + 1 })).filter(p => itens.find(x => x.id === p.id)!.posicao !== p.posicao);
    const antes = itens;
    setItens(l => l.map(x => { const p = mudou.find(m => m.id === x.id); return p ? { ...x, posicao: p.posicao } : x; }));
    if (!(await acao(async () => { await Promise.all(mudou.map(p => atualizarItemCrono(p.id, { posicao: p.posicao }))); }))) setItens(antes);
  }
  async function excluir(id: string) {
    const ids = bloco(id);
    if (await acao(() => excluirItensCrono(ids), 'Excluído.')) {
      setItens(l => l.filter(x => !ids.includes(x.id))); setDeps(l => l.filter(x => !ids.includes(x.atividade) && !ids.includes(x.predecessora)));
      setSel(null); setEditando(null);
    }
  }
  async function salvarPartida(v: string) {
    if (!v || v === partida) return;
    if (await acao(() => atualizarProjeto(projeto.id, { data_partida: v }), 'Data de partida salva.')) onMudou();
  }
  const alternar = (id: string) => setColapsados(c => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  // ------------------------------------------------------------ ligação com os estudos
  const cronoOk = !r.ciclo && r.total > 0;
  async function aplicarAosEstudos() {
    if (!cronoOk) return;
    const ok = await acao(async () => {
      for (const e of estudos) {
        const c = normalizarCapex(e.capex), p = normalizarPremissas(e.premissas);
        await atualizarEstudo(e.id, {
          premissas: { ...p, anosObra: d.anosObra, anoBase: anoDe(partida) },
          capex: { ...c, desembolso: d.fracoes.length ? d.fracoes : c.desembolso, vinculoCronograma: manter },
        });
      }
    }, estudos.length === 1 ? 'Aplicado ao estudo.' : 'Aplicado aos estudos.');
    if (ok) { setAplicar(false); await carregar(); onMudou(); }
  }

  if (!carregado) return <p className="note">Carregando…</p>;

  // ------------------------------------------------------------ gantt
  const px = zoom === 'meses' ? 0.8 : 0.4;
  const GW = Math.round(Math.max(r.total, 60) * px) + 130;
  const gx = (n: number) => 6 + n * px;
  const linhaY = new Map(visiveis.map((it, i) => [it.id, i * LINHA]));
  const faixas = faixasDoTempo(partida, Math.max(r.total, 60) + 60, zoom);
  const calc = (id: string) => r.linhas.get(id);
  const nVinculados = estudos.filter(e => normalizarCapex(e.capex).vinculoCronograma).length;
  const difCapex = capexMapas > 0 ? d.total / capexMapas : null;
  const parcial = r.total % DIAS_ANO !== 0;
  const editandoItem = editando ? itens.find(i => i.id === editando) ?? null : null;

  if (!itens.length) {
    return (
      <div className="stack pag-padrao" style={{ maxWidth: 820 }}>
        <section className="card estudo-bloco">
          <h2>Cronograma — EAP e atividades</h2>
          <p className="note">Monte a EAP do projeto (pacotes, atividades e marcos), ligue as atividades por dependências <b>término → início</b> e veja o caminho
            crítico, a data de partida da operação e o desembolso do CapEx por ano de obra, que alimenta os estudos do Modelo de Negócio.</p>
          {podeEditar
            ? <div className="row"><button className="btn primary" onClick={criarEapInicial}>Começar com uma EAP inicial</button>
                <button className="btn" onClick={() => adicionar('pacote')}>Começar do zero (um pacote)</button></div>
            : <span className="note">Ainda não há cronograma neste projeto.</span>}
          <span className="note">A EAP inicial traz 5 pacotes (Engenharia, Suprimentos, Obras civis, Montagem e Comissionamento); renomeie, apague e acrescente à vontade.</span>
        </section>
      </div>
    );
  }

  const larg = [54, 236, 44, 76, 76, 100, 44, 62, 104, ...(podeEditar ? [58] : [])];
  const kpiTom = (cls: string) => 'kpi moldura estudo-kpi ' + cls;
  return (
    <div className="stack pag-padrao">
      <div className="kpis estudo-kpis cg-kpis">
        <div className="kpi moldura estudo-kpi"><small>Data de partida do projeto</small>
          <span className="cg-kpi-data"><input type="date" aria-label="Data de partida" defaultValue={partida} key={partida} disabled={!podeEditar}
            onBlur={e => salvarPartida(e.target.value)} /></span><span className="kpi-sub">início da obra · dia 0</span></div>
        <div className="kpi moldura estudo-kpi"><small>Duração até a partida</small><b>{r.ciclo ? '—' : `${nf(emMeses(r.total), 1)} meses`}</b><span className="kpi-sub">{r.total} dias corridos</span></div>
        <div className="kpi moldura estudo-kpi"><small>Início da operação</small><b>{cronoOk ? dataBrCompleta(somarDias(partida, r.total)) : '—'}</b><span className="kpi-sub">fim do caminho crítico</span></div>
        <div className={kpiTom('ruim')}><small>Caminho crítico</small><b>{plural(r.nCriticas, 'atividade', 'atividades')}</b><span className="kpi-sub">folga zero · vermelho no Gantt</span></div>
        <div className={kpiTom(difCapex !== null && Math.abs(difCapex - 1) < 0.005 ? 'bom' : '')}><small>CapEx programado</small><b>{brlCurto(d.total)}</b>
          <span className="kpi-sub">{difCapex === null ? 'projeto sem Mapas de Preços' : Math.abs(difCapex - 1) < 0.005 ? '100% do CapEx dos Mapas ✓' : `${nf(difCapex * 100, 0)}% do CapEx dos Mapas (${brlCurto(capexMapas)})`}</span></div>
      </div>
      {r.ciclo && <div className="banner">Há dependências em círculo; o cálculo está suspenso. Revise as predecessoras.</div>}

      <section className="card cg-card">
        {podeEditar && (
          <div className="cg-tools">
            <button className="btn primary" onClick={() => adicionar('atividade')}>+ Atividade</button>
            <button className="btn" onClick={() => adicionar('pacote')}>+ Pacote</button>
            <button className="btn" onClick={() => adicionar('marco')}>+ Marco</button><span className="cg-sep" />
            <button className="btn" disabled={!sel} onClick={() => mudarNivel(-1)} title="Sobe um nível na EAP">⇤ Subir nível</button>
            <button className="btn" disabled={!sel} onClick={() => mudarNivel(1)} title="Desce um nível: passa a ficar dentro do pacote acima">⇥ Descer nível</button>
            <button className="btn" disabled={!sel} onClick={() => mover(-1)} title="Move para cima entre os irmãos" aria-label="Mover para cima">↑</button>
            <button className="btn" disabled={!sel} onClick={() => mover(1)} title="Move para baixo entre os irmãos" aria-label="Mover para baixo">↓</button>
            <span className="cg-quebra" />
            <label><input type="checkbox" checked={mostrarDeps} onChange={e => setMostrarDeps(e.target.checked)} /> Dependências</label>
            <label><input type="checkbox" checked={destacar} onChange={e => setDestacar(e.target.checked)} /> Destacar caminho crítico</label>
            <label><input type="checkbox" checked={mostrarFolgas} onChange={e => setMostrarFolgas(e.target.checked)} /> Folgas</label>
            <span className="spacer" />
            <span className="cg-seg"><button className={zoom === 'meses' ? 'on' : ''} onClick={() => setZoom('meses')}>Meses</button>
              <button className={zoom === 'trimestres' ? 'on' : ''} onClick={() => setZoom('trimestres')}>Trimestres</button></span>
          </div>
        )}
        <div className="cg-split">
          <div className="cg-tabwrap">
            <table className="cg" style={{ width: larg.reduce((a, b) => a + b, 0) }}>
              <colgroup>{larg.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
              <thead>
                <tr className="g"><th colSpan={2}>EAP</th><th colSpan={3}>Prazo (dias corridos)</th><th colSpan={2}>Dependência</th><th colSpan={2}>CapEx</th>{podeEditar && <th />}</tr>
                <tr className="h"><th>Cód.</th><th>Pacote / atividade</th><th>Dur.</th><th>Início</th><th>Término</th><th title="Término → Início, com defasagem em dias">Predecessoras</th>
                  <th>Folga</th><th>R$ mi</th><th>Área do Mapa</th>{podeEditar && <th />}</tr>
              </thead>
              <tbody>
                {visiveis.map(it => {
                  const l = calc(it.id), cod = est.codigo.get(it.id) ?? '';
                  const pac = it.tipo === 'pacote', crit = destacar && !!l?.critico;
                  const custo = pac ? (est.filhos.get(it.id) ?? []).reduce((s, id) => s + custoDoItem(itens.find(x => x.id === id)!, areas), 0) : custoDoItem(it, areas);
                  const preds = deps.filter(x => x.atividade === it.id).map(x => `${est.codigo.get(x.predecessora) ?? '?'}${x.defasagem ? ` ${x.defasagem > 0 ? '+' : '−'}${Math.abs(x.defasagem)}d` : ''}`).join(', ');
                  const mapa = it.custoModo === 'mapa' ? it.area : '';
                  return (
                    <tr key={it.id} className={(pac ? `pac nv${Math.min(it.nivel, 4)} ` : '') + (crit ? 'crit ' : '') + (sel === it.id ? 'sel' : '')} onClick={() => setSel(it.id)}>
                      <td className="cod">{cod}</td>
                      <td className="nome in-c" style={{ paddingLeft: 4 + (it.nivel - 1) * 14 }}>
                        <span style={{ display: 'flex', alignItems: 'center' }}>
                          <span className="ico" onClick={e => { if (pac) { e.stopPropagation(); alternar(it.id); } }}>{pac ? (colapsados.has(it.id) ? '▸' : '▾') : it.tipo === 'marco' ? '◆' : ''}</span>
                          {podeEditar ? <Texto valor={it.nome} onSalvar={v => v.trim() && salvarItem(it.id, { nome: v.trim() })} /> : <span>{it.nome}</span>}
                        </span></td>
                      <td className="n in-c">{it.tipo === 'atividade' ? <Duracao valor={it.duracao} editavel={podeEditar} onSalvar={v => salvarItem(it.id, { duracao: v })} />
                        : pac && l ? l.ef - l.es : ''}</td>
                      <td className="n">{l ? dia(l.es) : ''}</td>
                      <td className="n">{l ? (it.tipo === 'marco' ? dia(l.es) : dia(Math.max(l.es, l.ef - 1))) : ''}</td>
                      <td className="pred">{it.tipo === 'pacote' ? '' : preds || '—'}</td>
                      <td className="n fl">{l && !pac ? l.folga : ''}</td>
                      <td className="n">{custo ? nf(custo / 1e6, 1) : ''}</td>
                      <td>{mapa && <span className="cg-chip">{mapa}</span>}</td>
                      {podeEditar && <td><button className="btn small" onClick={e => { e.stopPropagation(); setEditando(it.id); }} aria-label={`Editar ${it.nome}`}>Editar</button></td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="cg-gantt" aria-label="Gantt">
            <div style={{ width: GW }}>
              <div className="cg-gh" style={{ width: GW }}>
                <div className="cg-anos">{faixas.anos.map(a => <div key={a.rot} className="cg-ano" style={{ left: gx(a.dia) - 6, width: Math.max(0, (a.fim - a.dia) * px) }}>{a.rot}</div>)}</div>
                <div className="cg-meses">{faixas.meses.map((m, i) => <div key={i} className="cg-mes" style={{ left: gx(m.dia) - 6, width: Math.max(0, (m.fim - m.dia) * px) }}>{m.rot}</div>)}</div>
              </div>
              <svg width={GW} height={visiveis.length * LINHA} role="img" aria-label="Barras do cronograma">
                {visiveis.map((it, i) => i % 2 === 1 && <rect key={it.id} className="zebra" x={0} y={i * LINHA} width={GW} height={LINHA} opacity={0.5} />)}
                {faixas.meses.map((m, i) => <line key={i} className="gl" x1={gx(m.dia)} x2={gx(m.dia)} y1={0} y2={visiveis.length * LINHA} />)}
                {faixas.anos.map((a, i) => i > 0 && <line key={a.rot} className="gl ano" x1={gx(a.dia)} x2={gx(a.dia)} y1={0} y2={visiveis.length * LINHA} />)}
                {Array.from({ length: Math.floor(r.total / DIAS_ANO) }, (_, k) => (
                  <line key={k} className="fimano" x1={gx(DIAS_ANO * (k + 1))} x2={gx(DIAS_ANO * (k + 1))} y1={0} y2={visiveis.length * LINHA} />
                ))}
                {mostrarDeps && !r.ciclo && deps.map(dp => {
                  const ya = linhaY.get(dp.atividade), yp = linhaY.get(dp.predecessora), a = calc(dp.atividade), p = calc(dp.predecessora);
                  if (ya === undefined || yp === undefined || !a || !p) return null;
                  const x1 = gx(p.ef), y1 = yp + LINHA / 2, xv = gx(a.es) + 4, y2 = ya + LINHA / 2 - 7;
                  const crit = destacar && p.critico && a.critico && a.es === p.ef + dp.defasagem;
                  return (
                    <g key={dp.id}>
                      <path className={'dep' + (crit ? ' crit' : '')} d={`M${x1} ${y1} H${xv} V${y2 - 3}`} />
                      <path className={'seta' + (crit ? ' crit' : '')} d={`M${xv - 3.5} ${y2 - 4} L${xv + 3.5} ${y2 - 4} L${xv} ${y2 + 1}Z`} />
                    </g>
                  );
                })}
                {visiveis.map(it => {
                  const l = calc(it.id), y = linhaY.get(it.id)!;
                  if (!l) return null;
                  const x1 = gx(l.es), x2 = gx(l.ef), crit = destacar && l.critico;
                  if (it.tipo === 'atividade') return (
                    <g key={it.id}>
                      <rect className={'bar' + (crit ? ' crit' : '')} x={x1} y={y + 9} width={Math.max(x2 - x1, 3)} height={14} rx={3}><title>{it.nome}</title></rect>
                      {mostrarFolgas && l.folga > 0 && <rect className="folga" x={x2} y={y + 14} width={l.folga * px} height={4} />}
                      <text className="lb" x={x2 + (mostrarFolgas ? l.folga * px : 0) + 6} y={y + 20}>{it.duracao} d</text>
                    </g>
                  );
                  if (it.tipo === 'marco') return (
                    <g key={it.id}><path className="marco" d={`M${x1} ${y + 8} l8 8 l-8 8 l-8 -8Z`} /><text className="lb m" x={x1 + 13} y={y + 20}>{dia(l.es)}</text></g>
                  );
                  return <path key={it.id} className={'res' + (it.nivel === 1 ? ' n1' : '')} d={`M${x1} ${y + 10} H${x2} V${y + 20} L${x2 - 5} ${y + 16} H${x1 + 5} L${x1} ${y + 20}Z`} />;
                })}
              </svg>
            </div>
          </div>
        </div>
        <div className="cg-leg">
          <span><i className="n" /> Atividade</span><span><i className="c" /> Atividade crítica</span><span><i className="f" /> Folga</span>
          <span><i className="m" /> Marco</span><span><i className="r" /> Resumo do pacote</span>
          <span><b>→</b> Dependência término → início (defasagem em dias)</span><span><b style={{ color: 'var(--accent)' }}>┆</b> Fim de cada ano de obra</span>
        </div>
      </section>

      <div className="cg-duas">
        <section className="card estudo-bloco">
          <h2>Desembolso do CapEx por ano de obra <small className="note">calculado do cronograma</small></h2>
          <p className="note">Cada atividade com custo é distribuída <b>linearmente</b> entre o início e o término dela; os anos de obra contam a partir da data de partida.</p>
          {d.total <= 0 ? <p className="note">Nenhuma atividade tem custo ainda. Em <b>Editar</b>, escolha de onde vem o custo (uma Área de um Mapa de Preços ou um valor).</p> : (
            <>
              <div className="cg-barras">
                {d.anos.map((v, i) => {
                  const max = Math.max(...d.anos);
                  return (
                    <div key={i} className="cg-bcol">
                      <div className="cg-bval">{brlCurto(v)}<small>{pctTxt(v / d.total)}</small></div>
                      <div className="cg-bar" style={{ height: Math.round((v / max) * 120) }} />
                      <div className="cg-blab">Ano {i + 1}<small>{dataBr(somarDias(partida, DIAS_ANO * i)).slice(3)} – {dataBr(somarDias(partida, Math.min(DIAS_ANO * (i + 1) - 1, r.total))).slice(3)}</small></div>
                    </div>
                  );
                })}
              </div>
              {cronoOk && <div className="cg-aviso">A obra dura {nf(emMeses(r.total), 1)} meses: o estudo usa <b>{plural(d.anosObra, 'ano', 'anos')} de obra</b>{parcial ? ` (o ano ${d.anosObra} é parcial)` : ''}.</div>}
            </>
          )}
        </section>
        <section className="card estudo-bloco">
          <h2>Ligação com o Modelo de Negócio</h2>
          <p className="note">O cronograma alimenta os estudos do projeto, em vez de digitar o desembolso à mão.</p>
          <table className="cg-lig"><tbody>
            <tr><td>Anos de obra</td><td>{cronoOk ? d.anosObra : '—'}</td><td className="note">até o início da operação</td></tr>
            <tr><td>Desembolso por ano</td><td>{d.fracoes.length ? d.fracoes.map(f => pctTxt(f)).join(' / ') : '—'}</td><td className="note">hoje digitado no estudo</td></tr>
            <tr><td>Ano 1 do projeto</td><td>{anoDe(partida)}</td><td className="note">ano da data de partida</td></tr>
            <tr><td>Estudos do projeto</td><td>{estudos.length}</td><td className="note">{estudos.length ? `${plural(nVinculados, 'vinculado', 'vinculados')} · ${estudos.length - nVinculados} digitado${estudos.length - nVinculados === 1 ? '' : 's'}` : 'crie no Modelo de Negócio'}</td></tr>
          </tbody></table>
          {podeEditar && (
            <>
              <div className="row">
                <button className="btn primary" disabled={!estudos.length || !cronoOk} onClick={() => setAplicar(true)}>Aplicar a todos os estudos do projeto</button>
                {!!estudos.length && <span className="note">{plural(estudos.length - nVinculados, 'estudo usa', 'estudos usam')} o desembolso manual</span>}
              </div>
              <label className="note"><input type="checkbox" checked={manter} onChange={e => setManter(e.target.checked)} /> Manter vinculado: o estudo acompanha o cronograma quando ele mudar</label>
              {aplicar && (
                <Confirmar msg={<>Trocar anos de obra, ano 1 e desembolso {estudos.length === 1 ? 'do estudo' : `dos ${estudos.length} estudos`} pelos do cronograma{manter ? ', mantendo o vínculo' : ''}?</>}
                  sim="Aplicar" onSim={aplicarAosEstudos} onNao={() => setAplicar(false)} />
              )}
            </>
          )}
        </section>
      </div>

      {editandoItem && (
        <EditarLinha projetoId={projeto.id} item={editandoItem} itens={itens} deps={deps} pxs={pxs} areas={areas} partida={partida} onFechar={() => setEditando(null)}
          onSalvo={async () => { await recarregarCrono(); setEditando(null); }} onExcluir={() => excluir(editandoItem.id)} />
      )}
    </div>
  );
}

// ------------------------------------------------------------------ cabeçalho do tempo
interface Faixa { dia: number; fim: number; rot: string }
function faixasDoTempo(partida: string, dias: number, modo: 'meses' | 'trimestres'): { anos: Faixa[]; meses: Faixa[] } {
  const [y0, m0] = partida.split('-').map(Number);
  const iso = (k: number) => `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}-01`;
  const passo = modo === 'meses' ? 1 : 3;
  let k = y0 * 12 + (m0 - 1);
  if (modo === 'trimestres') k -= (m0 - 1) % 3;
  const meses: Faixa[] = [];
  for (; ; k += passo) {
    const ini = diasEntre(partida, iso(k)), fim = diasEntre(partida, iso(k + passo));
    if (ini >= dias) break;
    meses.push({ dia: Math.max(ini, 0), fim: Math.min(fim, dias), rot: modo === 'meses' ? 'JFMAMJJASOND'[k % 12] : `T${Math.floor((k % 12) / 3) + 1}` });
  }
  const anos: Faixa[] = [];
  for (let y = y0; diasEntre(partida, `${y}-01-01`) < dias; y++) {
    anos.push({ dia: Math.max(diasEntre(partida, `${y}-01-01`), 0), fim: Math.min(diasEntre(partida, `${y + 1}-01-01`), dias), rot: String(y) });
  }
  return { anos, meses };
}

// ------------------------------------------------------------------ campos que gravam ao sair
function Texto({ valor, onSalvar }: { valor: string; onSalvar: (v: string) => void }) {
  const [v, setV] = useState(valor);
  useEffect(() => setV(valor), [valor]);
  return <input value={v} aria-label="Nome" onChange={e => setV(e.target.value)} onClick={e => e.stopPropagation()} onBlur={() => { if (v !== valor) onSalvar(v); }}
    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLElement).blur(); if (e.key === 'Escape') { setV(valor); (e.target as HTMLElement).blur(); } }} />;
}
function Duracao({ valor, editavel, onSalvar }: { valor: number; editavel: boolean; onSalvar: (v: number) => void }) {
  const [v, setV] = useState(String(valor));
  useEffect(() => setV(String(valor)), [valor]);
  if (!editavel) return <span style={{ padding: '0 6px' }}>{valor}</span>;
  return <input className="numi" value={v} aria-label="Duração em dias" onChange={e => setV(e.target.value)} onClick={e => e.stopPropagation()}
    onBlur={() => { const x = Math.round(parseNum(v)); if (Number.isNaN(x) || x < 0 || x > 36500) { setV(String(valor)); return; } if (x !== valor) onSalvar(x); }}
    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLElement).blur(); if (e.key === 'Escape') { setV(String(valor)); (e.target as HTMLElement).blur(); } }} />;
}

// ------------------------------------------------------------------ formulário de uma linha da EAP
interface PredRascunho { id: string; predecessora: string; defasagem: string }

function EditarLinha({ projetoId, item, itens, deps, pxs, areas, partida, onFechar, onSalvo, onExcluir }: {
  projetoId: string; item: ItemCrono; itens: ItemCrono[]; deps: DepCrono[]; pxs: Px[]; areas: AreasDosMapas; partida: string;
  onFechar: () => void; onSalvo: () => void; onExcluir: () => void;
}) {
  const { empresa } = useSessao();
  const acao = useAcao();
  const pac = item.tipo === 'pacote';
  const [nome, setNome] = useState(item.nome);
  const [tipo, setTipo] = useState<TipoCrono>(item.tipo);
  const [duracao, setDuracao] = useState(String(item.duracao));
  const [modo, setModo] = useState(item.custoModo);
  const [valor, setValor] = useState(item.custoValor === null ? '' : nf(item.custoValor, 2));
  const [mapaId, setMapaId] = useState(item.mapaId ?? pxs[0]?.id ?? '');
  const [area, setArea] = useState(item.area);
  const [pctIn, setPctIn] = useState(nf(item.pct * 100, 1));
  const [preds, setPreds] = useState<PredRascunho[]>(() => deps.filter(x => x.atividade === item.id).map(x => ({ id: x.id, predecessora: x.predecessora, defasagem: String(x.defasagem) })));
  const [apagar, setApagar] = useState(false);

  const dur = tipo === 'marco' ? 0 : Math.max(0, Math.round(parseNum(duracao)) || 0);
  const defNum = (s: string) => { const x = Math.round(parseNum(s)); return Number.isNaN(x) ? 0 : Math.max(-3650, Math.min(3650, x)); };
  const depsRasc: DepCrono[] = preds.filter(p => p.predecessora).map(p => ({ id: p.id, atividade: item.id, predecessora: p.predecessora, defasagem: defNum(p.defasagem) }));
  // todas as dependências do projeto, com as desta linha trocadas pelas do formulário (para o cálculo ao vivo e para barrar ciclos)
  const todasDeps = [...deps.filter(x => x.atividade !== item.id), ...depsRasc];
  const prev = useMemo(() => calcularCronograma(
    itens.map(i => (i.id === item.id ? { ...i, tipo, duracao: dur } : i)),
    todasDeps,
  ), [itens, deps, item.id, tipo, dur, preds]); // eslint-disable-line react-hooks/exhaustive-deps
  const est = prev.estrutura, eu = prev.linhas.get(item.id);
  const paiId = est.pai.get(item.id), pai = paiId ? itens.find(i => i.id === paiId) : null;
  const candidatas = est.ordem.filter(i => i.tipo !== 'pacote' && i.id !== item.id);
  const nivelDe = (id: string) => est.codigo.get(id) ?? '';

  const areasDoMapa = Object.keys(areas[mapaId] ?? {}).sort();
  const totalArea = areas[mapaId]?.[area] ?? 0;
  const pctNum = Math.max(0, Math.min(100, parseNum(pctIn) || 0)) / 100;
  // quanto da mesma área já está com outras atividades
  const outrasNaArea = itens.filter(i => i.id !== item.id && i.custoModo === 'mapa' && i.mapaId === mapaId && i.area === area).reduce((s, i) => s + i.pct, 0);
  const distribuido = outrasNaArea + pctNum;

  async function salvar() {
    if (!empresa || !nome.trim()) return;
    const campos: Partial<ItemCrono> = pac ? { nome: nome.trim() } : {
      nome: nome.trim(), tipo, duracao: dur, custoModo: modo,
      custoValor: modo === 'valor' ? Math.max(0, parseNum(valor) || 0) : null,
      mapaId: modo === 'mapa' ? mapaId || null : null, area: modo === 'mapa' ? area : '', pct: modo === 'mapa' ? pctNum : 1,
    };
    const ok = await acao(async () => {
      await atualizarItemCrono(item.id, campos);
      if (pac) return;
      const antes = deps.filter(x => x.atividade === item.id);
      const removidas = antes.filter(a => !depsRasc.some(n => n.id === a.id && n.predecessora === a.predecessora));
      if (removidas.length) await excluirDepsCrono(removidas.map(x => x.id));
      for (const n of depsRasc) {
        const a = antes.find(x => x.id === n.id);
        if (!a || a.predecessora !== n.predecessora) await inserirDepCrono(empresa.id, projetoId, n);
        else if (a.defasagem !== n.defasagem) await atualizarDepCrono(a.id, n.defasagem);
      }
    }, 'Salvo.');
    if (ok) onSalvo();
  }

  return (
    <Dialogo titulo={`Editar ${NOME_TIPO[item.tipo]} ${est.codigo.get(item.id) ?? ''}`} onFechar={onFechar}>
      <label className="fld">Nome
        <input className="in" autoFocus value={nome} maxLength={200} aria-label="Nome da linha" onChange={e => setNome(e.target.value)} style={{ maxWidth: 'none' }} /></label>
      <div className="estudo-campos">
        <div className="fld fld-texto"><span>Dentro do pacote</span><span style={{ padding: '7px 0', color: 'var(--ink)' }}>{pai ? `${nivelDe(pai.id)} ${pai.nome}` : 'nível 1 da EAP (sem pacote)'}</span></div>
        {!pac && (
          <label className="fld">Tipo
            <select value={tipo} onChange={e => setTipo(e.target.value as TipoCrono)} aria-label="Tipo da linha">
              <option value="atividade">Atividade</option><option value="marco">Marco (duração 0)</option></select></label>
        )}
        {!pac && tipo === 'atividade' && (
          <label className="fld">Duração (dias corridos)
            <input className="in num" value={duracao} aria-label="Duração em dias da atividade" onChange={e => setDuracao(e.target.value)} /></label>
        )}
      </div>
      {!pac && (
        <>
          <div>
            <h3 style={{ marginBottom: 6 }}>Predecessoras <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}>— só Término → Início</span></h3>
            <table className="cg-pred">
              <thead><tr><th>Atividade anterior</th><th style={{ width: 150 }}>Tipo</th><th style={{ width: 130 }}>Defasagem (dias)</th><th style={{ width: 200 }}>Início resultante</th><th style={{ width: 40 }} /></tr></thead>
              <tbody>
                {preds.map(p => {
                  const outras = todasDeps.filter(x => x.id !== p.id);
                  const opcoes = candidatas.filter(c => c.id === p.predecessora || (!outras.some(o => o.atividade === item.id && o.predecessora === c.id) && !criaCiclo(outras, item.id, c.id)));
                  const lp = prev.linhas.get(p.predecessora);
                  const inicio = lp ? lp.ef + defNum(p.defasagem) : null;
                  const define = inicio !== null && eu && Math.max(inicio, 0) === eu.es && eu.es > 0;
                  return (
                    <tr key={p.id}>
                      <td><select value={p.predecessora} aria-label="Atividade anterior" onChange={e => setPreds(l => l.map(x => (x.id === p.id ? { ...x, predecessora: e.target.value } : x)))}>
                        {!p.predecessora && <option value="">escolher…</option>}
                        {opcoes.map(c => <option key={c.id} value={c.id}>{nivelDe(c.id)} {c.nome}</option>)}</select></td>
                      <td className="note">Término → Início</td>
                      <td><input className="in num" style={{ width: 90 }} value={p.defasagem} aria-label="Defasagem em dias" onChange={e => setPreds(l => l.map(x => (x.id === p.id ? { ...x, defasagem: e.target.value } : x)))} /></td>
                      <td>{inicio === null ? '—' : <>{dataBr(somarDias(partida, Math.max(inicio, 0)))}{define && <b style={{ color: 'var(--err)' }}> ← define o início</b>}</>}</td>
                      <td><button className="btn small danger" aria-label="Remover predecessora" onClick={() => setPreds(l => l.filter(x => x.id !== p.id))}>×</button></td>
                    </tr>
                  );
                })}
                {!preds.length && <tr><td colSpan={5} className="note">Sem predecessoras: começa no dia 0 (data de partida).</td></tr>}
              </tbody>
            </table>
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn" onClick={() => {
                const usadas = new Set(preds.map(p => p.predecessora));
                const c = candidatas.find(x => !usadas.has(x.id) && !criaCiclo(todasDeps, item.id, x.id));
                if (c) setPreds(l => [...l, { id: crypto.randomUUID(), predecessora: c.id, defasagem: '0' }]);
              }} disabled={!candidatas.some(x => !preds.some(p => p.predecessora === x.id) && !criaCiclo(todasDeps, item.id, x.id))}>+ Predecessora</button>
              <span className="note">O sistema impede dependências em círculo (A depende de B, que depende de A).</span>
            </div>
          </div>

          <div>
            <h3 style={{ marginBottom: 6 }}>Custo (CapEx) desta {tipo === 'marco' ? 'marco' : 'atividade'}</h3>
            <div className="stack" style={{ gap: 8 }}>
              <div className={'cg-opcao' + (modo === 'mapa' ? ' on' : '')} onClick={() => setModo('mapa')}>
                <input type="radio" name="custo" checked={modo === 'mapa'} onChange={() => setModo('mapa')} aria-label="Custo vem de uma área do Mapa" />
                <span><b>Vem de uma Área de um Mapa de Preços</b>
                  <span className="note">Usa o Total geral da Área e acompanha o Mapa quando ele muda. Várias atividades podem dividir a mesma Área (em %).</span>
                  {modo === 'mapa' && (
                    <span style={{ display: 'flex', gap: 10, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }} onClick={e => e.stopPropagation()}>
                      {pxs.length ? (
                        <>
                          <select value={mapaId} aria-label="Mapa de Preços" onChange={e => { setMapaId(e.target.value); setArea(''); }}>
                            {pxs.map(x => <option key={x.id} value={x.id}>{x.codigo} · {x.nome}</option>)}</select>
                          <select value={area} aria-label="Área do Mapa" onChange={e => setArea(e.target.value)}>
                            <option value="">escolher a Área…</option>
                            {areasDoMapa.map(a => <option key={a} value={a}>{a}</option>)}
                            {area && !areasDoMapa.includes(area) && <option value={area}>{area} (não existe mais)</option>}</select>
                          <label className="row" style={{ gap: 4 }}>Parte desta atividade
                            <input className="in num" style={{ width: 70 }} value={pctIn} aria-label="Parte da Área (%)" onChange={e => setPctIn(e.target.value)} />%</label>
                          {area && <span>{pctTxt(pctNum, 1)} de {brl(totalArea)} = <b>{brl(totalArea * pctNum)}</b></span>}
                        </>
                      ) : <span className="note">Este projeto ainda não tem Mapas de Preços.</span>}
                    </span>
                  )}
                  {modo === 'mapa' && area && (
                    <span className={'note' + (Math.abs(distribuido - 1) > 0.0005 ? ' estudo-aviso' : '')}>
                      {Math.abs(distribuido - 1) <= 0.0005 ? `A Área "${area}" fica 100% distribuída.` : `A Área "${area}" fica ${pctTxt(distribuido, 1)} distribuída entre as atividades (${distribuido < 1 ? 'faltam' : 'sobram'} ${pctTxt(Math.abs(1 - distribuido), 1)}).`}</span>
                  )}
                </span>
              </div>
              <div className={'cg-opcao' + (modo === 'valor' ? ' on' : '')} onClick={() => setModo('valor')}>
                <input type="radio" name="custo" checked={modo === 'valor'} onChange={() => setModo('valor')} aria-label="Valor digitado" />
                <span><b>Valor digitado</b><span className="note">Para custos fora dos Mapas (ex.: licenças, terreno).</span>
                  {modo === 'valor' && <input className="in num" style={{ width: 180, marginTop: 6 }} value={valor} placeholder="0,00" aria-label="Valor do custo (R$)" onChange={e => setValor(e.target.value)} onClick={e => e.stopPropagation()} />}</span>
              </div>
              <div className={'cg-opcao' + (modo === 'nenhum' ? ' on' : '')} onClick={() => setModo('nenhum')}>
                <input type="radio" name="custo" checked={modo === 'nenhum'} onChange={() => setModo('nenhum')} aria-label="Sem custo" />
                <span><b>Sem custo</b><span className="note">Só prazo (ex.: aprovações, esperas).</span></span>
              </div>
            </div>
          </div>

          <div>
            <h3 style={{ marginBottom: 6 }}>Resultado do cálculo <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}>— automático, com o que está no formulário</span></h3>
            {prev.ciclo || !eu ? <p className="note">Sem cálculo (dependências em círculo).</p> : (
              <div className="cg-res">
                <div><span>Início mais cedo</span><b>{dataBr(somarDias(partida, eu.es))}</b></div>
                <div><span>Término mais cedo</span><b>{dataBr(somarDias(partida, tipo === 'marco' ? eu.ef : Math.max(eu.es, eu.ef - 1)))}</b></div>
                <div><span>Folga total</span><b className={eu.folga === 0 ? 'c' : ''}>{eu.folga} dias</b></div>
                <div><span>Situação</span><b className={eu.critico ? 'c' : ''}>{eu.critico ? 'Crítica' : 'Com folga'}</b></div>
              </div>
            )}
            {eu?.critico && !prev.ciclo && <p className="cg-aviso" style={{ marginTop: 10 }}>Atrasar esta {tipo === 'marco' ? 'marco' : 'atividade'} em 1 dia atrasa a <b>partida da operação</b> em 1 dia (caminho crítico).</p>}
          </div>
        </>
      )}
      <div className="row">
        {apagar
          ? <Confirmar msg={pac ? <>Excluir o pacote <b>{item.nome}</b> e as {(est.filhos.get(item.id) ?? []).length} linhas dentro dele?</> : <>Excluir <b>{item.nome}</b>? As dependências dela também saem.</>}
              sim="Excluir" onSim={onExcluir} onNao={() => setApagar(false)} />
          : <button className="btn danger" onClick={() => setApagar(true)}>Excluir {NOME_TIPO[item.tipo]}</button>}
        <span className="spacer" />
        <button className="btn" onClick={onFechar}>Cancelar</button>
        <button className="btn primary" disabled={!nome.trim() || (modo === 'mapa' && !pac && !!pxs.length && !area)} onClick={salvar}>Salvar</button>
      </div>
    </Dialogo>
  );
}
