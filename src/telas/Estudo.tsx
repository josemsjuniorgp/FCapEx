import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSessao } from '../app/Sessao';
import { AjudaLink, brl, brlCurto, Confirmar, nf, useAcao } from '../app/ui';
import type { ChaveAjuda } from '../app/ajudaContextual';
import { GraficoFluxo, GraficoTornado } from '../app/graficos';
import {
  atualizarEstudo, atualizarLinhaEstudo, excluirEstudo, excluirLinhasEstudo, inserirLinhasEstudo, lerEstudo, listarClientes,
  listarEstudos, listarLinhasEstudo, listarLinhasOpex, listarOrcamentosOpex, listarProjetos, listarPxs, revisoesDaEmpresa,
  type Cliente, type Estudo as EstudoDb, type OrcamentoOpex, type Projeto, type Px, type Revisao,
} from '../dados/api';
import { parseNum } from '../dominio/normalizacao';
import {
  calcularEstudo, capexIniPorAno, cenario, indiceLucratividade, normalizarCapex, normalizarOpex, normalizarPremissas, opexAnualBase, tornado,
  type AjusteCenario, type CapexEstudo, type LinhaEstudo, type OpexEstudo, type Premissas, type ResultadoEstudo, type Secao,
} from '../dominio/viabilidade';
import { GradeEstudo } from './GradeEstudo';
import { QuadroCusto } from './QuadroCusto';
import { IncentivoPremissas, IncentivoResultados } from './IncentivoIR';
import { Reinvestimentos } from './Reinvestimentos';
import { ParadasResultados, type ParadasComparacao } from './ParadasResultados';
import { comCronograma, entradaCompleta, entradaDoEstudo, escalacaoSeNominal, resumoDoCronograma, totaisDosMapas, type EscalacaoMapas } from './estudoDados';
import { capexPorAnoCalendario, dataBrCompleta, somarDias, type ResumoCrono } from '../dominio/cronograma';

type Aba = 'premissas' | 'capex' | 'opex' | 'receitas' | 'resultados' | 'risco' | 'relatorio';
const AJUDA_ABA: Record<Aba, ChaveAjuda> = { premissas: 'estudoPremissas', capex: 'estudoCapex', opex: 'estudoOpex', receitas: 'estudoReceitas',
  resultados: 'estudoResultados', risco: 'estudoRisco', relatorio: 'estudoRelatorio' };
const pct = (f: number | null | undefined, d = 1) => (f === null || f === undefined ? '—' : nf(f * 100, d) + '%');

/** Tela de um Estudo de Viabilidade: premissas, CapEx, OpEx, Receitas/Economias, Resultados, Risco e Relatório. */
export function Estudo() {
  const { id = '' } = useParams();
  const { empresa, parametrosDe, podeEditarProjeto, veCarteira, podeBaixar, motivoSemDownload } = useSessao();
  const acao = useAcao();
  const ir = useNavigate();
  const [estudo, setEstudo] = useState<EstudoDb | null>(null);
  // parâmetros do PROJETO deste estudo
  const par = estudo ? parametrosDe(estudo.projeto_id) : null;
  const parametros = par?.p ?? null;
  const moedas = par?.moedas ?? [];
  const [linhas, setLinhas] = useState<LinhaEstudo[]>([]);
  const [projeto, setProjeto] = useState<Projeto | null>(null);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [mapas, setMapas] = useState<Px[]>([]);
  const [crono, setCrono] = useState<ResumoCrono | null>(null);
  const [orcs, setOrcs] = useState<OrcamentoOpex[]>([]);
  const [linhasOrc, setLinhasOrc] = useState<Record<string, LinhaEstudo[]>>({});
  const [totaisMapas, setTotaisMapas] = useState<Record<string, number>>({});
  const [revs, setRevs] = useState<Revisao[]>([]);
  const [escalacao, setEscalacao] = useState<EscalacaoMapas>({});
  const [outros, setOutros] = useState<EstudoDb[]>([]);
  const [aba, setAba] = useState<Aba>('resultados');
  const [erro, setErro] = useState<string | null>(null);
  const [apagar, setApagar] = useState(false);

  const carregar = useCallback(async () => {
    if (!empresa || !parametrosDe(null)) return;
    try {
      const e = await lerEstudo(id);
      const [l, pj, cl, px, revs, est] = await Promise.all([listarLinhasEstudo(id), listarProjetos(empresa.id), listarClientes(empresa.id),
        listarPxs(empresa.id), revisoesDaEmpresa(empresa.id), listarEstudos(empresa.id)]);
      const p = pj.find(x => x.id === e.projeto_id) ?? null;
      const doProjeto = px.filter(x => x.projeto_id === e.projeto_id);
      setEstudo(e); setLinhas(l); setProjeto(p); setCliente(cl.find(c => c.id === p?.cliente_id) ?? null);
      const orcsProj = (await listarOrcamentosOpex(empresa.id)).filter(o => o.projeto_id === e.projeto_id);
      setCrono(p && normalizarCapex(e.capex).vinculoCronograma ? await resumoDoCronograma(p, doProjeto, revs, parametrosDe) : null);
      setOrcs(orcsProj); setLinhasOrc(await listarLinhasOpex(orcsProj.map(o => o.id)));
      setMapas(doProjeto); setOutros(est.filter(x => x.projeto_id === e.projeto_id && x.id !== e.id));
      setTotaisMapas(await totaisDosMapas(doProjeto, revs, parametrosDe)); setRevs(revs);
    } catch (x) { setErro(x instanceof Error ? x.message : String(x)); }
  }, [id, empresa, parametrosDe]);
  useEffect(() => { carregar(); }, [carregar]);
  // regime nominal do CapEx (do estudo ou dos outros do projeto, na comparação): lê o escalation dos Mapas; no regime real nem lê os itens
  const regimeNominal = estudo ? normalizarCapex(estudo.capex).regime === 'nominal' : false;
  const outrosNominais = outros.some(o => normalizarCapex(o.capex).regime === 'nominal');
  const precisaEscalacao = !!estudo && (regimeNominal || outrosNominais);
  useEffect(() => {
    if (!estudo || !precisaEscalacao) return;
    let vivo = true;
    escalacaoSeNominal([estudo, ...outros], mapas, revs, parametrosDe).then(x => { if (vivo) setEscalacao(x); }).catch(() => { if (vivo) setEscalacao({}); });
    return () => { vivo = false; };
  }, [estudo, precisaEscalacao, outros, mapas, revs, parametrosDe]);
  const escalacaoEfetiva = useMemo<EscalacaoMapas>(() => (precisaEscalacao ? escalacao : {}), [precisaEscalacao, escalacao]);

  // premissas e CapEx gravados no estudo; os "efetivos" trocam anos de obra, ano 1 e desembolso pelos do cronograma quando vinculado
  const premissasBase = useMemo(() => normalizarPremissas(estudo?.premissas), [estudo]);
  const capexBase = useMemo(() => normalizarCapex(estudo?.capex), [estudo]);
  const efetivo = useMemo(() => (estudo ? comCronograma(estudo, crono) : null), [estudo, crono]);
  const premissas = efetivo?.premissas ?? premissasBase;
  const capex = efetivo?.capex ?? capexBase;
  const vinculado = !!efetivo?.vinculado;
  const opexSel = useMemo(() => normalizarOpex(estudo?.opex).orcamentos.filter(id => orcs.some(o => o.id === id)), [estudo, orcs]);
  const linhasOrcSel = useMemo(() => opexSel.flatMap(id => linhasOrc[id] ?? []), [opexSel, linhasOrc]);
  const entrada = useMemo(() => (estudo && parametros ? entradaDoEstudo(estudo, linhas, totaisMapas, parametros, linhasOrcSel, crono, escalacaoEfetiva) : null), [estudo, linhas, totaisMapas, parametros, linhasOrcSel, crono, escalacaoEfetiva]);
  const r = useMemo(() => (entrada ? calcularEstudo(entrada) : null), [entrada]);
  // CapEx por ano-calendário: exato (atividade a atividade) quando vinculado ao cronograma; senão, proporcional aos dias a partir da partida
  const calendario = useMemo(() => {
    if (!entrada || !r || !projeto) return {} as Record<number, number>;
    if (vinculado && crono && crono.custoTotal > 0) return Object.fromEntries(Object.entries(crono.calendario).map(([a, v]) => [Number(a), v * r.capexTotal / crono.custoTotal])) as Record<number, number>;
    return capexPorAnoCalendario(capexIniPorAno(entrada), projeto.data_partida);
  }, [entrada, r, projeto, vinculado, crono]);
  // VPL do outro modo (com ↔ sem ano de transição), para mostrar o que a data de partida da operação muda
  const vplOutro = useMemo(() => (entrada && vinculado && crono && crono.fracaoTransicao > 0
    ? calcularEstudo({ ...entrada, fracaoTransicao: entrada.fracaoTransicao ? 0 : crono.fracaoTransicao }).vpl : null), [entrada, vinculado, crono]);

  // com × sem o incentivo de IR (só quando há incentivo configurado), para mostrar o que ele muda
  const incentivoPar = useMemo(() => {
    const inc = entrada?.premissas.incentivoIR;
    if (!entrada || !inc) return null;
    const roda = (ativo: boolean) => calcularEstudo({ ...entrada, premissas: { ...entrada.premissas, incentivoIR: { ...inc, ativo } } });
    return { com: roda(true), sem: roda(false) };
  }, [entrada]);

  // paradas de manutenção: sem as paradas, todas como CapEx de sustentação e todas como despesa (para mostrar o que o tratamento muda)
  const paradasCmp = useMemo<ParadasComparacao | null>(() => {
    const ps = entrada?.capex.paradas ?? [];
    if (!entrada || !ps.length || !r) return null;
    const roda = (lista: typeof ps) => calcularEstudo({ ...entrada, capex: { ...entrada.capex, paradas: lista } });
    return { sem: roda([]), capex: roda(ps.map(x => ({ ...x, tratamento: 'capex' as const }))), despesa: roda(ps.map(x => ({ ...x, tratamento: 'despesa' as const }))), atual: r };
  }, [entrada, r]);

  if (erro) return <div className="banner">Não foi possível abrir o estudo: {erro}</div>;
  if (!estudo || !entrada || !r || !parametros) return <p className="note">Carregando…</p>;
  const editavel = podeEditarProjeto(estudo.projeto_id);
  const secaoReceita: Secao = estudo.tipo === 'economia' ? 'economia' : 'receita';

  // --------------------------------------------------------------- gravação
  async function salvarEstudo(campos: Partial<Pick<EstudoDb, 'nome' | 'tipo' | 'premissas' | 'capex' | 'opex' | 'observacoes'>>) {
    const antes = estudo!;
    setEstudo({ ...antes, ...campos });
    if (!(await acao(() => atualizarEstudo(antes.id, campos)))) setEstudo(antes);
  }
  const salvarPremissas = (m: Partial<Premissas>) => salvarEstudo({ premissas: { ...premissasBase, ...m } });
  const salvarCapex = (m: Partial<CapexEstudo>) => salvarEstudo({ capex: { ...capexBase, ...m } });
  // desvincular do cronograma: o que vinha dele passa a ser o valor digitado (parte dali, depois é só editar)
  const desvincular = () => salvarEstudo({
    capex: { ...capexBase, vinculoCronograma: false, desembolso: capex.desembolso },
    premissas: { ...premissasBase, anosObra: premissas.anosObra, anoBase: premissas.anoBase },
  });
  const salvarOpex = (m: Partial<OpexEstudo>) => salvarEstudo({ opex: { orcamentos: opexSel, ...m } });

  async function salvarLinha(lid: string, c: Partial<LinhaEstudo>) {
    const antes = linhas.find(l => l.id === lid);
    if (!antes) return false;
    setLinhas(ls => ls.map(l => (l.id === lid ? { ...l, ...c } : l)));
    if (!(await acao(() => atualizarLinhaEstudo(lid, c)))) { setLinhas(ls => ls.map(l => (l.id === lid ? antes : l))); return false; }
    return true;
  }
  async function inserirLinha(secao: Secao, depoisDe: string | null) {
    if (!empresa) return;
    const daSecao = linhas.filter(l => l.secao === secao);
    const idx = depoisDe ? daSecao.findIndex(l => l.id === depoisDe) : daSecao.length - 1;
    const a = daSecao[idx]?.posicao ?? 0, b = daSecao[idx + 1]?.posicao;
    const nova: LinhaEstudo = {
      id: crypto.randomUUID(), secao, posicao: b === undefined ? a + 1 : (a + b) / 2, titulo: false, item: '', descricao: '',
      comportamento: secao === 'opex' ? 'fixo' : 'variavel', unidade: '', quantidade: null, preco: null, moeda: 'BRL',
      anoInicio: null, anoFim: null, reajuste: 0, deducao: 0, origem: '',
    };
    if (await acao(() => inserirLinhasEstudo(empresa.id, estudo!.id, [nova]))) setLinhas(ls => [...ls, nova].sort((x, y) => x.posicao - y.posicao));
  }
  async function excluirLinha(lid: string) {
    if (await acao(() => excluirLinhasEstudo([lid]))) setLinhas(ls => ls.filter(l => l.id !== lid));
  }

  const opNoAno = r.payback ? r.payback - premissas.anosObra : null;
  const ABAS: [Aba, string][] = [['premissas', 'Premissas'], ['capex', 'CapEx'], ['opex', 'OpEx'],
    ['receitas', estudo.tipo === 'economia' ? 'Economias' : 'Receitas'], ['resultados', 'Resultados'], ['risco', 'Risco e cenários'], ['relatorio', 'Relatório']];

  return (
    <div className="estudo">
      <header className="px-cab">
        <button className="voltar" title="Voltar ao Modelo de Negócio do projeto" aria-label="Voltar ao Modelo de Negócio do projeto" onClick={() => ir(`/projeto/${estudo.projeto_id}/negocio`)}>
          <svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
        <div className="px-cab-txt">
          <nav className="trilha" aria-label="Trilha">
            {veCarteira ? <Link to="/negocio">Carteira de Investimentos</Link> : <Link to="/">Projetos</Link>}
            {cliente && <><span className="sep">›</span><span>{cliente.nome}</span></>}
            {projeto && <><span className="sep">›</span><Link to={`/projeto/${projeto.id}/negocio`} className="atual">{projeto.nome}</Link></>}
          </nav>
          <div className="px-cab-linha"><h1>Modelo de Negócio · {estudo.nome}</h1><AjudaLink de={AJUDA_ABA[aba]} /></div>
          <div className="estudo-chips">
            <span className="chip estudo-tipo-chip">{estudo.tipo === 'economia' ? 'Redução de custo' : 'Com receita'}</span>
            <span className="chip">Horizonte {premissas.anosObra + premissas.anosOperacao} anos ({premissas.anosObra} obra + {premissas.anosOperacao} operação)</span>
            <span className="chip">Valores reais · R$</span>
            {vinculado && crono && projeto && <span className="chip estudo-tipo-chip" title="Anos de obra, ano 1 e desembolso vêm do Cronograma do projeto">🔗 Cronograma · partida {dataBrCompleta(projeto.data_partida)} → operação {dataBrCompleta(somarDias(projeto.data_partida, crono.totalDias))}</span>}
            <span className="chip">Taxa {pct(premissas.taxa)} a.a.</span>
            <span className="chip">IR+CSLL {pct(premissas.ir, 0)} · depreciação linear {premissas.depreciacaoAnos} anos</span>
          </div>
        </div>
      </header>

      <div className="kpis estudo-kpis kpi-grade-7">
        <Kpi rot="VPL" val={`R$ ${nf(r.vpl / 1e6, 1)} mi`} sub={r.vpl >= 0 ? '▲ cria valor (VPL > 0)' : '▼ destrói valor (VPL < 0)'} tom={r.vpl >= 0 ? 'bom' : 'ruim'} />
        <Kpi rot="TIR" val={r.tir === null ? '—' : `${pct(r.tir)} a.a.`} sub={r.tir === null ? 'fluxo sem TIR' : r.tir >= premissas.taxa ? `▲ acima da taxa de ${pct(premissas.taxa)}` : `▼ abaixo da taxa de ${pct(premissas.taxa)}`} tom={r.tir !== null && r.tir >= premissas.taxa ? 'bom' : 'ruim'} />
        <Kpi rot="Payback" val={r.payback ? `ano ${r.payback}` : 'não paga'} sub={opNoAno ? `${opNoAno} anos após a partida` : 'no horizonte do estudo'} tom={r.payback ? 'bom' : 'ruim'} />
        <Kpi rot="CapEx" val={`R$ ${nf(r.capexTotal / 1e6, 1)} mi`} sub={`${capex.mapas.length} ${capex.mapas.length === 1 ? 'Mapa de Preços' : 'Mapas de Preços'}${capex.adicional ? ' + adicional' : ''}`} />
        <Kpi rot="OpEx anual (ano cheio)" val={`R$ ${nf(r.opexAnoCheio / 1e6, 1)} mi`} sub={estudo.tipo === 'economia' ? `economia R$ ${nf(r.receitaAnoCheio / 1e6, 1)} mi/ano` : `receita R$ ${nf(r.receitaAnoCheio / 1e6, 1)} mi/ano`} />
        <Kpi rot="Índice de lucratividade" val={indiceLucratividade(r) === null ? '—' : nf(indiceLucratividade(r)!, 2)} sub={`VPL ÷ VP do CapEx (R$ ${nf(r.vpCapex / 1e6, 1)} mi)${veCarteira ? ' · ver na Carteira' : ''}`} />
        <Kpi rot="Custo do ciclo de vida" val={`R$ ${nf(r.lcc / 1e6, 0)} mi`} sub={`CapEx + OpEx em ${premissas.anosObra + premissas.anosOperacao} anos`} />
      </div>

      <nav className="estudo-abas" role="tablist">
        {ABAS.map(([k, n]) => <button key={k} role="tab" aria-selected={aba === k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{n}</button>)}
      </nav>

      <div className="estudo-corpo pag-padrao">
        {aba === 'premissas' && (
          <AbaPremissas estudo={estudo} p={premissas} r={r} vinculado={vinculado} editavel={editavel} onEstudo={salvarEstudo} onPremissas={salvarPremissas}
            apagar={apagar} setApagar={setApagar}
            onExcluir={async () => { if (await acao(() => excluirEstudo(estudo.id), 'Estudo excluído.')) ir(`/projeto/${estudo.projeto_id}/negocio`); }} />
        )}
        {aba === 'capex' && <AbaCapex c={capex} p={premissas} vinculado={vinculado} onDesvincular={desvincular} mapas={mapas} totais={totaisMapas} r={r} editavel={editavel} onCapex={salvarCapex} />}
        {aba === 'opex' && (
          <div className="stack">
            <section className="card estudo-bloco">
              <h2>Orçamentos de OpEx do projeto</h2>
              <p className="note">Marque os orçamentos que formam o OpEx deste estudo. Eles são montados na aba OpEx do projeto{projeto ? <> (<Link to={`/projeto/${projeto.id}/opex`}>abrir o montador de OpEx</Link>)</> : ''}.</p>
              <table className="t">
                <thead><tr><th /><th>Orçamento</th><th className="num">Linhas</th><th className="num">Ano cheio (R$)</th></tr></thead>
                <tbody>
                  {orcs.map(o => {
                    const ls = linhasOrc[o.id] ?? [];
                    return (
                      <tr key={o.id}>
                        <td><input type="checkbox" checked={opexSel.includes(o.id)} disabled={!editavel} aria-label={`Usar ${o.nome}`}
                          onChange={e => salvarOpex({ orcamentos: e.target.checked ? [...opexSel, o.id] : opexSel.filter(x => x !== o.id) })} /></td>
                        <td>{o.nome}</td><td className="num">{ls.filter(l => !l.titulo).length}</td><td className="num">{brl(opexAnualBase(ls, parametros.cambio).total)}</td>
                      </tr>
                    );
                  })}
                  {!orcs.length && <tr><td colSpan={4} className="note">Este projeto ainda não tem orçamentos de OpEx. Use o OpEx adicional abaixo ou crie um orçamento na aba OpEx do projeto.</td></tr>}
                </tbody>
              </table>
            </section>
            <section className="card estudo-bloco" style={{ padding: '14px 0 0' }}>
              <h2 style={{ padding: '0 16px' }}>OpEx adicional deste estudo</h2>
              <p className="note" style={{ padding: '0 16px' }}>Custos que valem só para esta alternativa. Somam-se aos orçamentos marcados acima.</p>
              <GradeEstudo secao="opex" linhas={linhas.filter(l => l.secao === 'opex')} premissas={premissas} moedas={moedas} cambio={parametros.cambio}
                editavel={editavel} onSalvar={salvarLinha} onInserir={d => inserirLinha('opex', d)} onExcluir={excluirLinha} recuo />
            </section>
          </div>
        )}
        {aba === 'receitas' && (
          <>
            <p className="note" style={{ marginTop: 0 }}>{estudo.tipo === 'economia'
              ? 'Projeto de redução de custo: liste aqui os custos de hoje que deixam de existir com o projeto (sem o projeto). Os custos novos, com o projeto, ficam na aba OpEx.'
              : 'Projeto com receita: liste os produtos ou serviços vendidos. "Variável" acompanha a rampa de partida; a dedução é o imposto sobre a venda.'}</p>
            <GradeEstudo secao={secaoReceita} linhas={linhas.filter(l => l.secao === secaoReceita)} premissas={premissas} moedas={moedas} cambio={parametros.cambio}
              editavel={editavel} onSalvar={salvarLinha} onInserir={d => inserirLinha(secaoReceita, d)} onExcluir={excluirLinha} />
          </>
        )}
        {aba === 'resultados' && <AbaResultados r={r} p={premissas} tipo={estudo.tipo} torn={tornado(entrada)} editavel={editavel} calendario={calendario}
          ligacao={vinculado && crono && projeto ? { partida: projeto.data_partida, dias: crono.totalDias, fracaoCrono: crono.fracaoTransicao, ativa: !!entrada.fracaoTransicao, vplOutro, capexTransicao: r.anos.find(a => a.fase === 'transicao')?.capex ?? null } : null}
          onTransicao={usar => salvarCapex({ semTransicao: !usar })}
          paradas={paradasCmp ? <ParadasResultados cmp={paradasCmp} p={premissas} c={capex} /> : null}
          incentivo={incentivoPar ? <IncentivoResultados p={premissas} com={incentivoPar.com} sem={incentivoPar.sem} editavel={editavel}
            onLigar={ativo => salvarPremissas({ incentivoIR: { ...premissas.incentivoIR!, ativo } })} /> : null}
          quadro={<QuadroCusto paradaDespesaAnual={r.anos.reduce((s, a) => s + a.paradaDespesa, 0) / Math.max(1, premissas.anosOperacao)} linhas={[...linhas.filter(l => l.secao === 'opex'), ...linhasOrcSel]} cambio={parametros.cambio} producao={premissas.producaoRef ?? 0}
            unidade={premissas.unidadeProducao ?? 't'} editavel={editavel} onProducao={(producaoRef, unidadeProducao) => salvarPremissas({ producaoRef, unidadeProducao })} />} />}
        {aba === 'risco' && (
          <AbaRisco base={r} entrada={entrada} p={premissas} editavel={editavel} nome={estudo.nome} outros={outros} totaisMapas={totaisMapas} crono={crono} escalacao={escalacaoEfetiva}
            onCenarios={c => salvarPremissas({ cenarios: c })} />
        )}
        {aba === 'relatorio' && (
          <AbaRelatorio podeBaixar={podeBaixar} motivo={motivoSemDownload} onExportar={() => podeBaixar && acao(async () => {
            const { gerarExcelEstudo, nomeArquivoEstudo } = await import('../dominio/exportarEstudo');
            const buf = await gerarExcelEstudo({
              empresa: empresa?.nome ?? '', cliente: cliente?.nome ?? '', projeto: projeto?.nome ?? '', nome: estudo.nome, tipo: estudo.tipo,
              entrada, mapas: mapas.filter(m => capex.mapas.includes(m.id)).map(m => ({ codigo: m.codigo, nome: m.nome, total: totaisMapas[m.id] ?? 0 })),
            });
            const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
            const a = document.createElement('a'); a.href = url; a.download = nomeArquivoEstudo(estudo.nome);
            document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
          }, 'Estudo exportado.')} />
        )}
      </div>
    </div>
  );
}

function Kpi({ rot, val, sub, tom }: { rot: string; val: string; sub: string; tom?: 'bom' | 'ruim' }) {
  return <div className={'kpi moldura estudo-kpi ' + (tom ?? '')}><small>{rot}</small><b>{val}</b><span className="kpi-sub">{sub}</span></div>;
}

// ------------------------------------------------------------------ campos de formulário que gravam ao sair
function CampoNum({ rot, valor, pct: emPct, dec = 0, ano, editavel, ajuda, onSalvar }: {
  rot: string; valor: number; pct?: boolean; dec?: number; ano?: boolean; editavel: boolean; ajuda?: string; onSalvar: (v: number) => void;
}) {
  const mostra = emPct ? nf(valor * 100, dec || 1) : ano ? String(Math.round(valor)) : nf(valor, dec);   // ano-calendário sem separador de milhar
  const [v, setV] = useState(mostra);
  useEffect(() => setV(mostra), [mostra]);
  return (
    <label className="fld estudo-fld">{rot}
      <span className="row" style={{ gap: 4 }}>
        <input className="in num" value={v} disabled={!editavel} aria-label={rot} onChange={e => setV(e.target.value)}
          onBlur={() => { const x = parseNum(v.replace('%', '')); if (!Number.isNaN(x) && v !== mostra) onSalvar(emPct ? x / 100 : x); else setV(mostra); }}
          onKeyDown={e => e.key === 'Enter' && (e.target as HTMLElement).blur()} />
        {emPct && <span className="note">%</span>}
      </span>
      {ajuda && <span className="note">{ajuda}</span>}
    </label>
  );
}

function AbaPremissas({ estudo, p, r, vinculado, editavel, onEstudo, onPremissas, apagar, setApagar, onExcluir }: {
  estudo: EstudoDb; p: Premissas; r: ResultadoEstudo; vinculado: boolean; editavel: boolean;
  onEstudo: (c: Partial<Pick<EstudoDb, 'nome' | 'tipo' | 'observacoes'>>) => void; onPremissas: (m: Partial<Premissas>) => void;
  apagar: boolean; setApagar: (b: boolean) => void; onExcluir: () => void;
}) {
  const [nome, setNome] = useState(estudo.nome);
  const [obs, setObs] = useState(estudo.observacoes);
  const rampaTxt = p.rampa.map(x => nf(x * 100, 0)).join('; ');
  const [rampa, setRampa] = useState(rampaTxt);
  useEffect(() => setRampa(rampaTxt), [rampaTxt]);
  return (
    <div className="estudo-premissas">
      <section className="card estudo-bloco">
        <h2>Estudo</h2>
        <label className="fld">Nome da alternativa
          <input className="in" value={nome} disabled={!editavel} maxLength={120} onChange={e => setNome(e.target.value)}
            onBlur={() => { if (nome.trim() && nome !== estudo.nome) onEstudo({ nome: nome.trim() }); }} /></label>
        <label className="fld">Tipo de projeto
          <select value={estudo.tipo} disabled={!editavel} onChange={e => onEstudo({ tipo: e.target.value as EstudoDb['tipo'] })}>
            <option value="receita">Com receita (vende produto ou serviço)</option>
            <option value="economia">Redução de custo (economia sem × com o projeto)</option>
          </select></label>
        <label className="fld">Observações
          <textarea className="in" value={obs} disabled={!editavel} onChange={e => setObs(e.target.value)} onBlur={() => { if (obs !== estudo.observacoes) onEstudo({ observacoes: obs }); }} /></label>
      </section>
      <section className="card estudo-bloco">
        <h2>Horizonte</h2>
        {vinculado && <p className="note estudo-aviso" style={{ marginTop: 0 }}>Ano 1 e anos de obra vêm do <b>Cronograma</b> do projeto. Para digitar à mão, desvincule na aba CapEx.</p>}
        <div className="estudo-campos">
          <CampoNum rot="Ano 1 do projeto (calendário)" valor={p.anoBase} ano editavel={editavel && !vinculado} onSalvar={v => onPremissas({ anoBase: Math.round(v) })} />
          <CampoNum rot="Anos de obra" valor={p.anosObra} editavel={editavel && !vinculado} onSalvar={v => onPremissas({ anosObra: Math.max(0, Math.min(15, Math.round(v))) })} />
          <CampoNum rot="Anos de operação" valor={p.anosOperacao} editavel={editavel} onSalvar={v => onPremissas({ anosOperacao: Math.max(1, Math.min(60, Math.round(v))) })} />
        </div>
        <label className="fld">Rampa de partida (% da capacidade nos primeiros anos de operação)
          <input className="in" value={rampa} disabled={!editavel} placeholder="ex.: 70; 90" onChange={e => setRampa(e.target.value)}
            onBlur={() => {
              const lista = rampa.split(/[;\s]+/).map(x => parseNum(x)).filter(x => !Number.isNaN(x)).map(x => Math.max(0, Math.min(100, x)) / 100);
              if (lista.join() !== p.rampa.join()) onPremissas({ rampa: lista });
            }} />
          <span className="note">Só afeta linhas "Variável". Vazio = produção plena desde o primeiro ano.</span></label>
      </section>
      <section className="card estudo-bloco">
        <h2>Finanças</h2>
        <div className="estudo-campos">
          <CampoNum rot="Taxa de desconto real" pct dec={1} valor={p.taxa} editavel={editavel} ajuda="TMA ou WACC, a.a." onSalvar={v => onPremissas({ taxa: v })} />
          <CampoNum rot="IR + CSLL" pct dec={1} valor={p.ir} editavel={editavel} ajuda="sobre o lucro; 0 = antes dos impostos" onSalvar={v => onPremissas({ ir: v })} />
          <CampoNum rot="Depreciação (anos)" valor={p.depreciacaoAnos} editavel={editavel} ajuda="linear, a partir da operação" onSalvar={v => onPremissas({ depreciacaoAnos: Math.max(1, Math.round(v)) })} />
          <CampoNum rot="Valor residual" pct dec={1} valor={p.valorResidual} editavel={editavel} ajuda="% do CapEx no último ano" onSalvar={v => onPremissas({ valorResidual: v })} />
        </div>
        <label className="fld">Desconto do CapEx inicial
          <select className="in" aria-label="Desconto do CapEx" value={p.descontoNaData ? 'data' : 'fim'} disabled={!editavel} onChange={e => onPremissas({ descontoNaData: e.target.value === 'data' })}>
            <option value="fim">No fim de cada ano do projeto (padrão)</option>
            <option value="data">Na data média do gasto</option>
          </select>
          <span className="note" data-testid="capex-tempo">{p.descontoNaData
            ? `O CapEx inicial é descontado quando é gasto, não no fim do ano: pelo Cronograma (se o estudo está vinculado a ele) e pela data do gasto de cada linha dos Mapas (escalation); sem datas, no meio do ano. VPL, TIR, VP do CapEx e payback descontado seguem essa regra.${r.tempoMedioCapex !== null ? ` Momento médio do gasto: ${nf(r.tempoMedioCapex, 2)} ano(s) após o início do ano 1.` : ''}`
            : 'O fluxo de cada ano é descontado no fim do ano, como o CapEx. Escolha "na data média do gasto" para descontar o CapEx quando ele sai.'}</span></label>
        <span className="note">Valores reais (moeda de hoje, sem inflação geral). Use o reajuste real de cada linha para custos que sobem acima da inflação.</span>
      </section>
      <IncentivoPremissas p={p} r={r} editavel={editavel} onPremissas={onPremissas} />
      {editavel && (apagar
        ? <Confirmar msg={<>Excluir o estudo <b>{estudo.nome}</b> e todas as linhas dele? Os Mapas de Preços não são afetados.</>} sim="Excluir estudo" onSim={onExcluir} onNao={() => setApagar(false)} />
        : <div className="estudo-exclui"><button className="btn danger" onClick={() => setApagar(true)}>Excluir estudo</button></div>)}
    </div>
  );
}

function AbaCapex({ c, p, vinculado, onDesvincular, mapas, totais, r, editavel, onCapex }: {
  c: CapexEstudo; p: Premissas; vinculado: boolean; onDesvincular: () => void; mapas: Px[]; totais: Record<string, number>; r: ResultadoEstudo; editavel: boolean; onCapex: (m: Partial<CapexEstudo>) => void;
}) {
  const [adicional, setAdicional] = useState(nf(c.adicional, 2));
  const [desc, setDesc] = useState(c.adicionalDescricao);
  useEffect(() => { setAdicional(nf(c.adicional, 2)); setDesc(c.adicionalDescricao); }, [c.adicional, c.adicionalDescricao]);
  const fr = Array.from({ length: p.anosObra }, (_, i) => c.desembolso[i] ?? 0);
  const soma = fr.reduce((a, b) => a + b, 0);
  const marcar = (id: string, sim: boolean) => onCapex({ mapas: sim ? [...c.mapas, id] : c.mapas.filter(x => x !== id) });
  return (
    <div className="estudo-premissas">
      <section className="card estudo-bloco">
        <h2>Mapas de Preços do projeto</h2>
        <p className="note">Marque os Mapas que formam o CapEx deste estudo. Vale o Total geral da revisão em edição de cada Mapa.</p>
        <table className="t">
          <thead><tr><th /><th>Código</th><th>Nome</th><th className="num">Total geral</th></tr></thead>
          <tbody>
            {mapas.map(m => (
              <tr key={m.id}>
                <td><input type="checkbox" checked={c.mapas.includes(m.id)} disabled={!editavel} aria-label={`Usar ${m.codigo}`} onChange={e => marcar(m.id, e.target.checked)} /></td>
                <td className="mono">{m.codigo}</td><td>{m.nome}</td><td className="num">{brl(totais[m.id] ?? 0)}</td>
              </tr>
            ))}
            {!mapas.length && <tr><td colSpan={4} className="note">Este projeto ainda não tem Mapas de Preços. Use o CapEx adicional abaixo ou crie um Mapa em Projetos.</td></tr>}
          </tbody>
        </table>
        <div className="estudo-campos" style={{ marginTop: 10 }}>
          <label className="fld">CapEx adicional (R$, fora dos Mapas)
            <input className="in num" value={adicional} disabled={!editavel} aria-label="CapEx adicional"
              onChange={e => setAdicional(e.target.value)} onBlur={() => { const x = parseNum(adicional); if (!Number.isNaN(x) && x !== c.adicional) onCapex({ adicional: x }); }} /></label>
          <label className="fld" style={{ flex: 2 }}>Descrição do adicional
            <input className="in" value={desc} disabled={!editavel} placeholder="ex.: contingência, licenças, terreno"
              onChange={e => setDesc(e.target.value)} onBlur={() => { if (desc !== c.adicionalDescricao) onCapex({ adicionalDescricao: desc }); }} /></label>
        </div>
        <div className="estudo-campos" style={{ marginTop: 10 }}>
          <label className="fld" style={{ flex: 2 }}>Custo do CapEx dos Mapas
            <select className="in" aria-label="Regime do CapEx" value={c.regime === 'nominal' ? 'nominal' : 'real'} disabled={!editavel} onChange={e => onCapex({ regime: e.target.value === 'nominal' ? 'nominal' : 'real' })}>
              <option value="real">Real: Total geral, preços da data-base</option>
              <option value="nominal">Nominal: com escalation e câmbio previstos até a data do gasto</option>
            </select></label>
        </div>
        <p className="note">{c.regime === 'nominal'
          ? 'No regime nominal, o escalation e o efeito cambial de cada linha dos Mapas entram no CapEx no ano da data do gasto (a depreciação, o desconto e o VPL já os incluem). Use uma taxa de desconto nominal.'
          : 'No regime real o CapEx é o Total geral dos Mapas, sem reajuste de preços; a taxa de desconto do estudo é real.'}</p>
        <div className="estudo-total-capex">CapEx total: <b>{brl(r.capexTotal)}</b>{c.regime === 'nominal' && <span className="note" data-testid="capex-escalacao"> · inclui escalation e câmbio de {brl(r.escalacaoCapex)}</span>}</div>
      </section>
      <section className="card estudo-bloco">
        <h2>Cronograma de desembolso</h2>
        {p.anosObra === 0
          ? <p className="note">Sem anos de obra: o CapEx sai todo no ano 1. Ajuste em Premissas.</p>
          : (
            <>
              <p className="note">Quanto do CapEx sai em cada ano de obra. Se a soma não der 100%, o sistema proporcionaliza.</p>
              {vinculado && (
                <p className="note estudo-aviso">Vinculado ao <b>Cronograma</b> do projeto: o desembolso, os anos de obra e o ano 1 acompanham as atividades.
                  {editavel && <> <button className="btn small" onClick={onDesvincular}>Desvincular e digitar à mão</button></>}</p>
              )}
              <div className="estudo-campos">
                {fr.map((f, i) => (
                  <CampoNum key={i} rot={`Ano ${i + 1} (${p.anoBase + i})`} pct dec={0} valor={f} editavel={editavel && !vinculado}
                    onSalvar={v => { const n = [...fr]; n[i] = v; onCapex({ desembolso: n }); }} />
                ))}
              </div>
              <span className={'note' + (Math.abs(soma - 1) > 0.001 ? ' estudo-aviso' : '')}>Soma: {pct(soma, 0)}</span>
            </>
          )}
      </section>
      <Reinvestimentos c={c} p={p} editavel={editavel} onCapex={onCapex} />
    </div>
  );
}

interface LigacaoCrono { partida: string; dias: number; fracaoCrono: number; ativa: boolean; vplOutro: number | null; capexTransicao: number | null }

function AbaResultados({ r, p, tipo, torn, editavel, calendario, ligacao, onTransicao, quadro, incentivo, paradas }: {
  r: ResultadoEstudo; p: Premissas; tipo: string; torn: ReturnType<typeof tornado>; editavel: boolean; calendario: Record<number, number>;
  ligacao: LigacaoCrono | null; onTransicao: (usar: boolean) => void; quadro: React.ReactNode; incentivo: React.ReactNode; paradas: React.ReactNode;
}) {
  const { veCarteira } = useSessao();
  const m = (v: number) => (Math.abs(v) < 0.5 ? '' : nf(v / 1e6, 2));
  const anosCal = Object.keys(calendario).map(Number).sort((a, b) => a - b);
  const vplCom = ligacao ? (ligacao.ativa ? r.vpl : ligacao.vplOutro) : null, vplSem = ligacao ? (ligacao.ativa ? ligacao.vplOutro : r.vpl) : null;
  return (
    <div className="estudo-resultados resultados-coluna">
      {quadro}
      {paradas}
      {incentivo}
      {ligacao && <LinhaDoTempo l={ligacao} p={p} />}
      {ligacao && ligacao.fracaoCrono > 0 && vplCom !== null && vplSem !== null && (
        <section className="card estudo-bloco">
          <h2>Partida no meio do ano <small className="note">o que muda com o cronograma</small></h2>
          <p className="aviso-transicao">A operação começa em <b>{dataBrCompleta(somarDias(ligacao.partida, ligacao.dias))}</b>, com <b>{nf(ligacao.fracaoCrono * 100, 0)}%</b> do ano {p.anosObra} ainda pela frente.
            O ano {p.anosObra} vira um <b>ano de transição</b>: ainda recebe CapEx{ligacao.capexTransicao !== null ? ` (R$ ${nf(ligacao.capexTransicao / 1e6, 1)} mi)` : ''} e já opera {nf(ligacao.fracaoCrono * 100, 0)}% do ano (receita e OpEx proporcionais, com a rampa de partida).</p>
          <table className="t estudo-comp">
            <tbody>
              <tr><td>Modelo sem transição: obra em anos inteiros (a operação só começa no ano {p.anosObra + 1})</td><td className="num"><b>VPL {brlCurto(vplSem)}</b></td></tr>
              <tr><td><b>Com a data real da partida (ano de transição)</b></td><td className="num"><b>VPL {brlCurto(vplCom)}</b></td></tr>
              <tr><td>Diferença</td><td className={'num' + (vplCom - vplSem < 0 ? ' neg' : '')}><b>{vplCom - vplSem >= 0 ? '+ ' : '− '}{brlCurto(Math.abs(vplCom - vplSem))}</b></td></tr>
            </tbody>
          </table>
          <label className="note" style={{ display: 'flex', gap: 6, marginTop: 8 }}>
            <input type="checkbox" checked={ligacao.ativa} disabled={!editavel} aria-label="Usar a data de partida da operação" onChange={e => onTransicao(e.target.checked)} />
            Usar a data de partida da operação do cronograma (recomendado). Desmarcado: a operação só começa no 1º ano inteiro depois da obra.</label>
        </section>
      )}
      {anosCal.length > 0 && (
        <section className="card estudo-bloco">
          <h2>CapEx por ano-calendário {veCarteira && <small className="note">alimenta o orçamento da Carteira</small>}</h2>
          <table className="t estudo-comp"><tbody>
            {anosCal.map(a => <tr key={a}><td>{a}</td><td className="num"><b>R$ {nf(calendario[a] / 1e6, 2)} mi</b></td></tr>)}
          </tbody></table>
          <span className="note">{ligacao ? 'Exato: vem das atividades do cronograma, na escala do CapEx do estudo.' : 'Proporcional aos dias: o desembolso de cada ano de obra é espalhado pelo calendário a partir da data de partida do projeto.'}</span>
        </section>
      )}
      <div className="graficos-par">
      <section className="card estudo-bloco">
        <h2>Fluxo de caixa do projeto</h2>
        <p className="note">Barras = caixa de cada ano (vermelho = investimento) · linha = caixa acumulado. Valores reais, R$ milhões.</p>
        <GraficoFluxo anos={r.anos} payback={r.payback} />
      </section>
      <section className="card estudo-bloco">
        <h2>O que mais mexe no VPL</h2>
        <p className="note">Cada premissa variando sozinha (gráfico tornado). VPL em R$ milhões.</p>
        <GraficoTornado base={torn.base} itens={torn.itens} />
      </section>
      </div>
      <section className="card estudo-bloco estudo-largo">
        <h2>Fluxo ano a ano</h2>
        <p className="note">R$ milhões. VPL {brlCurto(r.vpl)} · payback descontado {r.paybackDescontado ? `ano ${r.paybackDescontado}` : 'fora do horizonte'}.</p>
        <div className="scroll-x">
          <table className="t estudo-fluxo">
            <thead><tr><th>Ano</th><th>Fase</th><th className="num">{tipo === 'economia' ? 'Economia' : 'Receita líquida'}</th><th className="num">OpEx</th>
              <th className="num">EBITDA</th><th className="num">Depreciação</th>{p.incentivoIR?.ativo && <th className="num" title="Alíquota de IR + CSLL do ano">Alíq. IR</th>}<th className="num">IR+CSLL</th><th className="num">CapEx</th>
              <th className="num">Caixa do ano</th><th className="num">Acumulado</th><th className="num">Acum. descontado</th></tr></thead>
            <tbody>
              {r.anos.map(a => (
                <tr key={a.ano} className={(a.ano === r.payback ? 'sel' : '') + (p.incentivoIR?.ativo && a.aliquotaIr < p.ir - 1e-9 ? ' inc' : '') + (a.paradaCapex > 0 || a.paradaDespesa > 0 ? ' par' : '')}>
                  <td>{a.ano} <span className="note">({p.anoBase + a.ano - 1})</span></td><td>{a.fase === 'obra' ? 'Obra' : a.fase === 'transicao' ? `Transição (${nf(a.fracaoOperacao * 100, 0)}% em operação)` : 'Operação'}</td>
                  <td className="num">{m(a.receita + a.economia)}</td><td className="num">{m(-a.opex)}{a.paradaDespesa > 0 && <> <span className="pill p-warn" style={{ fontSize: 10.5 }} title="Parada de manutenção como despesa"><i />parada</span></>}</td><td className="num">{m(a.ebitda)}</td>
                  <td className="num">{m(a.depreciacao)}</td>{p.incentivoIR?.ativo && <td className="num">{a.fase === 'obra' ? '' : nf(a.aliquotaIr * 100, a.aliquotaIr < p.ir - 1e-9 ? 2 : 1) + '%'}</td>}<td className="num">{m(-a.ir)}</td><td className="num">{m(-a.capex)}{a.paradaCapex > 0 && <> <span className="pill p-warn" style={{ fontSize: 10.5 }} title="Parada de manutenção como CapEx de sustentação"><i />parada</span></>}</td>
                  <td className={'num' + (a.caixa < 0 ? ' neg' : '')}><b>{m(a.caixa)}</b></td><td className="num">{m(a.acumulado)}</td><td className="num">{m(a.acumuladoDescontado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function AbaRisco({ base, entrada, p, editavel, nome, outros, totaisMapas, crono, escalacao, onCenarios }: {
  base: ResultadoEstudo; entrada: ReturnType<typeof entradaDoEstudo>; p: Premissas; editavel: boolean; nome: string;
  outros: EstudoDb[]; totaisMapas: Record<string, number>; crono: ResumoCrono | null; escalacao: EscalacaoMapas; onCenarios: (c: Premissas['cenarios']) => void;
}) {
  const { parametrosDe } = useSessao();
  const pess = cenario(entrada, p.cenarios.pessimista), otim = cenario(entrada, p.cenarios.otimista);
  const [comp, setComp] = useState<{ nome: string; r: ResultadoEstudo }[]>([]);
  useEffect(() => {
    Promise.all(outros.map(async e => {
      const p = parametrosDe(e.projeto_id)?.p;
      return p ? { nome: e.nome, r: calcularEstudo(await entradaCompleta(e, totaisMapas, p, crono, escalacao)) } : null;
    })).then(l => setComp(l.filter((x): x is NonNullable<typeof x> => !!x))).catch(() => setComp([]));
  }, [outros, totaisMapas, parametrosDe, crono, escalacao]);
  const ajuste = (qual: 'pessimista' | 'otimista', k: keyof AjusteCenario, v: number) =>
    onCenarios({ ...p.cenarios, [qual]: { ...p.cenarios[qual], [k]: v } });
  const card = (rot: string, r: ResultadoEstudo, cls = '') => (
    <div className={'estudo-cenario ' + cls}><small>{rot}</small><b>R$ {nf(r.vpl / 1e6, 1)} mi</b>
      <span>TIR {pct(r.tir)} · payback {r.payback ? `ano ${r.payback}` : '—'}</span></div>
  );
  const linhasComp = [{ nome, r: base }, ...comp];
  return (
    <div className="estudo-resultados">
      <section className="card estudo-bloco">
        <h2>Cenários</h2>
        <p className="note">Mesma estrutura, premissas diferentes. Ajuste as variações de cada cenário (em % sobre o caso base).</p>
        <div className="estudo-cenarios">{card('Pessimista', pess)}{card('Base', base, 'base')}{card('Otimista', otim)}</div>
        <table className="t" style={{ marginTop: 10 }}>
          <thead><tr><th>Variação</th><th className="num">Pessimista</th><th className="num">Otimista</th></tr></thead>
          <tbody>
            {([['preco', entrada.tipo === 'economia' ? 'Economia gerada' : 'Preço do produto'], ['volume', 'Volume'], ['capex', 'CapEx'], ['opex', 'OpEx']] as [keyof AjusteCenario, string][]).map(([k, n]) => (
              <tr key={k}><td>{n}</td>
                {(['pessimista', 'otimista'] as const).map(q => (
                  <td key={q} className="num"><Pct valor={p.cenarios[q][k]} editavel={editavel} rot={`${n} no cenário ${q}`} onSalvar={v => ajuste(q, k, v)} /></td>
                ))}</tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card estudo-bloco">
        <h2>Comparar alternativas</h2>
        <p className="note">Os outros estudos do mesmo projeto, lado a lado. Crie outra alternativa em Modelo de Negócio → Novo estudo.</p>
        <div className="scroll-x">
          <table className="t">
            <thead><tr><th /> {linhasComp.map(c => <th key={c.nome} className="num">{c.nome}</th>)}</tr></thead>
            <tbody>
              <tr><td>CapEx</td>{linhasComp.map(c => <td key={c.nome} className="num">{brlCurto(c.r.capexTotal)}</td>)}</tr>
              <tr><td>OpEx anual</td>{linhasComp.map(c => <td key={c.nome} className="num">{brlCurto(c.r.opexAnoCheio)}</td>)}</tr>
              <tr><td>VPL</td>{linhasComp.map(c => <td key={c.nome} className="num"><b>{brlCurto(c.r.vpl)}</b></td>)}</tr>
              <tr><td>TIR</td>{linhasComp.map(c => <td key={c.nome} className="num">{pct(c.r.tir)}</td>)}</tr>
              <tr><td>Payback</td>{linhasComp.map(c => <td key={c.nome} className="num">{c.r.payback ? `ano ${c.r.payback}` : '—'}</td>)}</tr>
              <tr><td>Custo do ciclo de vida</td>{linhasComp.map(c => <td key={c.nome} className="num">{brlCurto(c.r.lcc)}</td>)}</tr>
            </tbody>
          </table>
        </div>
        {!comp.length && <p className="note">Ainda não há outra alternativa neste projeto.</p>}
      </section>
    </div>
  );
}

function Pct({ valor, editavel, rot, onSalvar }: { valor: number; editavel: boolean; rot: string; onSalvar: (v: number) => void }) {
  const mostra = (valor > 0 ? '+' : '') + nf(valor * 100, 0) + '%';
  const [v, setV] = useState(mostra);
  useEffect(() => setV(mostra), [mostra]);
  if (!editavel) return <>{mostra}</>;
  return <input className="in num" style={{ width: 80 }} aria-label={rot} value={v} onChange={e => setV(e.target.value)}
    onBlur={() => { const x = parseNum(v.replace(/[%+]/g, '')); if (!Number.isNaN(x) && v !== mostra) onSalvar(x / 100); else setV(mostra); }}
    onKeyDown={e => e.key === 'Enter' && (e.target as HTMLElement).blur()} />;
}

function AbaRelatorio({ onExportar, podeBaixar, motivo }: { onExportar: () => void; podeBaixar: boolean; motivo: string | null }) {
  return (
    <section className="card estudo-bloco">
      <h2>Relatório de viabilidade</h2>
      <p className="note">Planilha Excel com resumo e indicadores, premissas, CapEx, OpEx, receitas ou economias, fluxo de caixa ano a ano, sensibilidade e cenários — pronta para o comitê de investimento.</p>
      <div><button className="btn primary" onClick={onExportar} disabled={!podeBaixar} title={motivo ?? undefined}>Exportar Excel</button></div>
      <p className="note">Relatório em PDF: próxima etapa.</p>
    </section>
  );
}

/** Linha do tempo do projeto (vem do cronograma): obra, partida da operação e os anos do estudo. */
function LinhaDoTempo({ l, p }: { l: LigacaoCrono; p: Premissas }) {
  const span = Math.max(l.dias * 1.6, 3 * 365), pc = (d: number) => `${(d / span * 100).toFixed(2)}%`;
  const rampa = p.rampa.length ? `rampa ${p.rampa.map(x => nf(x * 100, 0) + '%').join(' → ')} → 100%` : 'produção plena';
  return (
    <section className="card estudo-bloco estudo-largo">
      <h2>Linha do tempo <small className="note">vem do Cronograma do projeto</small></h2>
      <div className="lt">
        {[0, 1, 2].map(i => <div key={i} className="lt-ano" style={{ left: pc(365 * i) }}>Ano {i + 1} · {dataBrCompleta(somarDias(l.partida, 365 * i)).slice(3)}</div>)}
        <div className="lt-faixa obra" style={{ left: 0, width: pc(l.dias) }}>Obra · {l.dias} dias ({nf(l.dias / 30.44, 1)} meses)</div>
        <div className="lt-faixa oper" style={{ left: pc(l.dias), width: pc(span - l.dias) }}>Operação · {rampa}</div>
        <div className="lt-marca" style={{ left: 0 }}><b>{dataBrCompleta(l.partida)}</b>partida do projeto</div>
        <div className="lt-marca" style={{ left: pc(l.dias) }}><b>{dataBrCompleta(somarDias(l.partida, l.dias))}</b>início da operação{l.fracaoCrono > 0 ? ` (dentro do ano ${p.anosObra})` : ''}</div>
      </div>
    </section>
  );
}
