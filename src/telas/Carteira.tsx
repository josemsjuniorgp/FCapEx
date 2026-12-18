import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSessao } from '../app/Sessao';
import { AjudaLink, brlCurto, nf, plural, useAcao, Vazio } from '../app/ui';
import { lerCarteira, listarPxs, salvarCarteira, type Carteira as CarteiraDb } from '../dados/api';
import {
  decisoesDaCombinacao, melhorCombinacao, porIL, selecionarPorIL, type Candidato, type Decisao, type Situacao,
} from '../dominio/carteira';
import { pctTxt } from '../dominio/maturidade';
import { calcularEstudo, indiceLucratividade, type ResultadoEstudo } from '../dominio/viabilidade';
import { carregarCarteira, type DadosCarteira, type EstudoCarteira } from './carteiraDados';
import { NovoEstudo } from './Viabilidade';
import type { Px } from '../dados/api';

const PALETA = ['#0b6b73', '#58a9b1', '#3d6b99', '#a7ccd0', '#7b8fb8', '#c9a86a', '#8a6bb0', '#6b9a6b'];
const mi = (v: number, d = 1) => nf(v / 1e6, d);
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const mesCurto = (iso: string) => `${MES[Number(iso.slice(5, 7)) - 1]}/${iso.slice(2, 4)}`;

interface Linha { ec: EstudoCarteira; r: ResultadoEstudo; il: number | null; taxa: number }

/**
 * Carteira de estudos (menu Carteira de Investimentos): ranking por índice de lucratividade (IL = VPL ÷ VP do CapEx), orçamento disponível
 * por ano-calendário e o que cabe nele. Uma carteira por empresa; as decisões "forçar"/"excluir" e o orçamento ficam salvos.
 */
export function Carteira() {
  const { empresa, parametrosDe, adminEdita: podeEditar, podeBaixar } = useSessao();  // só o Administrador altera a Carteira; a Gerência consulta
  const acao = useAcao();
  const ir = useNavigate();
  const [dados, setDados] = useState<DadosCarteira | null>(null);
  const [cart, setCart] = useState<CarteiraDb>({ orcamento: {}, taxaUnica: null, decisoes: {} });
  const [pxs, setPxs] = useState<Px[]>([]);
  const [cliente, setCliente] = useState('');
  const [novo, setNovo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [taxaTxt, setTaxaTxt] = useState('');

  const carregar = useCallback(async () => {
    if (!empresa || !parametrosDe(null)) return;
    try {
      const [d, c, px] = await Promise.all([carregarCarteira(empresa.id, parametrosDe), lerCarteira(empresa.id), listarPxs(empresa.id)]);
      setDados(d); setCart(c); setPxs(px); setTaxaTxt(c.taxaUnica === null ? '' : nf(c.taxaUnica * 100, 1));
    } catch (e) { setErro(e instanceof Error ? e.message : String(e)); }
  }, [empresa, parametrosDe]);
  useEffect(() => { carregar(); }, [carregar]);

  const unica = cart.taxaUnica;
  const linhas: Linha[] = useMemo(() => (dados?.estudos ?? [])
    .filter(ec => !cliente || ec.projeto.cliente_id === cliente)
    .map(ec => {
      const r = unica === null ? ec.r : calcularEstudo(ec.entrada, { taxa: unica - ec.taxa });
      return { ec, r, il: indiceLucratividade(r), taxa: unica ?? ec.taxa };
    }), [dados, cliente, unica]);
  const cands: Candidato[] = useMemo(() => linhas.map(l => ({
    id: l.ec.estudo.id, projeto: l.ec.projeto.id, vpl: l.r.vpl, il: l.il, capex: l.r.capexTotal, porAno: l.ec.calendario,
  })), [linhas]);
  const existentes = useMemo(() => new Set((dados?.estudos ?? []).map(x => x.estudo.id)), [dados]);
  const decisoes = useMemo(() => Object.fromEntries(Object.entries(cart.decisoes).filter(([id]) => existentes.has(id))) as Record<string, Decisao>, [cart.decisoes, existentes]);
  const sel = useMemo(() => selecionarPorIL(cands, cart.orcamento, decisoes), [cands, cart.orcamento, decisoes]);
  const otimo = useMemo(() => melhorCombinacao(cands, cart.orcamento, decisoes), [cands, cart.orcamento, decisoes]);
  const anos = useMemo(() => {
    const s = new Set<number>(Object.keys(cart.orcamento).map(Number));
    for (const c of cands) for (const a of Object.keys(c.porAno)) s.add(Number(a));
    return [...s].sort((a, b) => a - b);
  }, [cands, cart.orcamento]);

  if (!empresa) return null;
  if (erro) return <div className="banner">Não foi possível abrir a carteira: {erro}</div>;
  if (!dados) return <p className="note">Carregando…</p>;

  const ordem = [...linhas].sort((a, b) => porIL(cands.find(c => c.id === a.ec.estudo.id)!, cands.find(c => c.id === b.ec.estudo.id)!));
  const porId = new Map(linhas.map(l => [l.ec.estudo.id, l]));
  const nome = (id: string) => { const l = porId.get(id); return l ? `${l.ec.projeto.nome} · ${l.ec.estudo.nome}` : id; };
  const cor = new Map(sel.financiados.map((id, i) => [id, PALETA[i % PALETA.length]]));
  const orcTotal = anos.reduce((s, a) => s + (cart.orcamento[a] ?? 0), 0);
  const usoTotal = anos.reduce((s, a) => s + (sel.uso[a] ?? 0), 0);
  const vpFin = sel.financiados.reduce((s, id) => s + (porId.get(id)?.r.vpCapex ?? 0), 0);
  const foraPorOrcamento = ordem.filter(l => sel.situacao[l.ec.estudo.id]?.tipo === 'sem-orcamento');
  // VPL que ficou de fora: a melhor alternativa de cada projeto sem nenhum estudo financiado (alternativas são excludentes: não soma as duas)
  const projetosFinanciados = new Set(sel.financiados.map(id => porId.get(id)?.ec.projeto.id));
  const melhorFora = new Map<string, Linha>();
  for (const l of foraPorOrcamento) {
    const pid = l.ec.projeto.id, cur = melhorFora.get(pid);
    if (!projetosFinanciados.has(pid) && (!cur || l.r.vpl > cur.r.vpl)) melhorFora.set(pid, l);
  }
  const vplFora = [...melhorFora.values()].reduce((s, l) => s + l.r.vpl, 0);
  const temDecisoes = Object.keys(decisoes).length > 0;
  const saem = sel.financiados.filter(id => !otimo.ids.includes(id)), entram = otimo.ids.filter(id => !sel.financiados.includes(id));
  const melhora = otimo.vpl - sel.vpl > 1e-6 && (saem.length > 0 || entram.length > 0);

  // ------------------------------------------------------------ gravação
  async function salvar(campos: Partial<CarteiraDb>, msg?: string) {
    const antes = cart, novo = { ...cart, ...campos };
    setCart(novo);
    if (!(await acao(() => salvarCarteira(empresa!.id, campos), msg))) setCart(antes);
  }
  const salvarOrcamento = (ano: number, txt: string) => {
    const v = txt.trim() === '' ? 0 : Number(txt.replace(/\./g, '').replace(',', '.'));
    if (!Number.isFinite(v) || v < 0 || v * 1e6 === (cart.orcamento[ano] ?? 0)) return;
    salvar({ orcamento: { ...cart.orcamento, [ano]: Math.round(v * 1e6) } });
  };
  const mudarDecisao = (id: string, d: Decisao | 'auto') => {
    const n = { ...decisoes }; if (d === 'auto') delete n[id]; else n[id] = d;
    salvar({ decisoes: n });
  };
  const salvarTaxa = (txt: string) => {
    if (txt.trim() === '') return;
    const v = Number(txt.replace('%', '').replace(',', '.')) / 100;
    if (!Number.isFinite(v) || v <= -0.9 || v >= 5) { setTaxaTxt(unica === null ? '' : nf(unica * 100, 1)); return; }
    if (v !== unica) salvar({ taxaUnica: v });
  };
  async function exportar() {
    if (!podeBaixar) return;
    await acao(async () => {
      const { gerarExcelCarteira, nomeArquivoCarteira } = await import('../dominio/exportarCarteira');
      const buf = await gerarExcelCarteira({
        empresa: empresa!.nome, anos, orcamento: cart.orcamento, taxaUnica: unica, uso: sel.uso,
        linhas: ordem.map((l, i) => {
          const id = l.ec.estudo.id, s = sel.situacao[id];
          return { posicao: i + 1, projeto: l.ec.projeto.nome, estudo: l.ec.estudo.nome, tipo: l.ec.estudo.tipo, capex: l.r.capexTotal, vpCapex: l.r.vpCapex, vpl: l.r.vpl, il: l.il,
            tir: l.r.tir, taxa: l.taxa, classe: l.ec.classe, pctFirme: l.ec.pctFirme, partida: l.ec.projeto.data_partida, situacao: rotuloSituacao(s, nome), calendario: l.ec.calendario,
            regime: l.ec.entrada.capex.regime === 'nominal' ? 'nominal' as const : 'real' as const, escalacao: l.ec.escalacao.esc + l.ec.escalacao.cam,
            areas: Object.entries(l.ec.escalacao.areas).map(([area, a]) => ({ area, ...a })) };
        }),
        vpl: sel.vpl, capex: sel.capex,
      });
      const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      const a = document.createElement('a'); a.href = url; a.download = nomeArquivoCarteira();
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    }, 'Carteira exportada.');
  }

  return (
    <div className="stack" style={{ maxWidth: 1480 }}>
      <div className="row"><h1>Carteira de Investimentos</h1><AjudaLink de="carteira" /><span className="spacer" />
        {podeEditar && <button className="btn primary" onClick={() => setNovo(true)} disabled={!dados.projetos.length}
          title={dados.projetos.length ? '' : 'Crie um projeto em Projetos primeiro'}>Novo estudo</button>}
        <button className="btn" onClick={exportar} disabled={!linhas.length || !podeBaixar} title={podeBaixar ? undefined : 'Empresa congelada: não é possível baixar'}>Exportar Excel</button></div>
      <p className="note" style={{ margin: 0 }}>
        Compare os estudos de todos os projetos, ordene por <b>índice de lucratividade</b> (VPL por real investido) e veja o que cabe no <b>orçamento disponível</b>,
        ano a ano, usando as datas dos cronogramas. Cada projeto entra com uma só alternativa.
      </p>
      <div className="row" style={{ gap: 14, flexWrap: 'wrap' }}>
        <label className="row" style={{ gap: 6 }}><span className="note">Cliente</span>
          <select value={cliente} aria-label="Cliente" onChange={e => setCliente(e.target.value)}>
            <option value="">Todos os clientes</option>{dados.clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label className="row" style={{ gap: 6 }}><span className="note">Taxa de comparação</span>
          <select value={unica === null ? 'cada' : 'unica'} aria-label="Taxa de comparação" disabled={!podeEditar}
            onChange={e => { if (e.target.value === 'cada') { setTaxaTxt(''); salvar({ taxaUnica: null }); } else { setTaxaTxt('10,0'); salvar({ taxaUnica: 0.10 }); } }}>
            <option value="cada">A de cada estudo</option><option value="unica">Uma taxa única para todos</option></select></label>
        {unica !== null && (
          <label className="row" style={{ gap: 4 }}><input className="in num" style={{ width: 70 }} value={taxaTxt} disabled={!podeEditar} aria-label="Taxa única (% a.a.)"
            onChange={e => setTaxaTxt(e.target.value)} onBlur={() => salvarTaxa(taxaTxt)} onKeyDown={e => e.key === 'Enter' && (e.target as HTMLElement).blur()} />% a.a.</label>
        )}
        <span className="spacer" /><span className="chip">{plural(linhas.length, 'estudo', 'estudos')} · {plural(new Set(linhas.map(l => l.ec.projeto.id)).size, 'projeto', 'projetos')}</span>
      </div>

      {!linhas.length ? (
        <Vazio>Nenhum estudo ainda. {podeEditar ? 'Use "Novo estudo" ou crie um na aba Modelo de Negócio de um projeto.' : ''}</Vazio>
      ) : (
        <>
          <div className="kpis estudo-kpis kpi-fit">
            <div className="kpi moldura estudo-kpi"><small>Investimento da carteira</small><b>{brlCurto(sel.capex)}</b><span className="kpi-sub">{sel.financiados.length} de {linhas.length} estudos financiados</span></div>
            <div className={'kpi moldura estudo-kpi ' + (sel.vpl >= 0 ? 'bom' : 'ruim')}><small>VPL da carteira</small><b>{brlCurto(sel.vpl)}</b><span className="kpi-sub">soma dos estudos financiados</span></div>
            <div className="kpi moldura estudo-kpi"><small>IL da carteira</small><b>{vpFin > 0 ? nf(sel.vpl / vpFin, 2) : '—'}</b><span className="kpi-sub">VPL por R$ 1 de CapEx</span></div>
            <div className="kpi moldura estudo-kpi"><small>Orçamento usado</small><b>{orcTotal > 0 ? `${nf(usoTotal / orcTotal * 100, 0)}%` : '—'}</b><span className="kpi-sub">{orcTotal > 0 ? `R$ ${mi(usoTotal)} de ${mi(orcTotal)} mi · ${anos[0]}–${anos[anos.length - 1]}` : 'informe o orçamento de cada ano'}</span></div>
            <div className={'kpi moldura estudo-kpi ' + (vplFora > 0 ? 'aviso' : '')}><small>VPL positivo ficou de fora</small><b>{brlCurto(vplFora)}</b><span className="kpi-sub">{melhorFora.size ? `${[...melhorFora.values()].map(l => l.ec.projeto.nome).join(', ')}: sem orçamento` : 'nada fora por falta de orçamento'}</span></div>
          </div>

          <div className="ct-duas">
            <section className="card estudo-bloco">
              <h2>Orçamento disponível <small className="note">por ano-calendário · CapEx distribuído pelo cronograma de cada projeto</small></h2>
              <div className="ct-orc">
                <div>
                  <table className="ct-t">
                    <thead><tr><th>Ano</th><th>Orçamento (R$ mi)</th><th>Usado</th><th>Folga</th></tr></thead>
                    <tbody>
                      {anos.map(a => {
                        const o = cart.orcamento[a] ?? 0, u = sel.uso[a] ?? 0;
                        return (
                          <tr key={a}><td>{a}</td>
                            <td><OrcInput valor={o} editavel={podeEditar} ano={a} onSalvar={t => salvarOrcamento(a, t)} /></td>
                            <td className="n">{mi(u)}</td><td className={'n' + (o - u < -1e-6 ? ' neg' : '')}>{mi(o - u)}</td></tr>
                        );
                      })}
                      <tr className="tot"><td>Total</td><td className="n">{mi(orcTotal)}</td><td className="n">{mi(usoTotal)}</td><td className="n">{mi(orcTotal - usoTotal)}</td></tr>
                    </tbody>
                  </table>
                </div>
                <div><GraficoOrcamento anos={anos} orcamento={cart.orcamento} sel={sel.financiados} cor={cor} linhas={porId}
                  fora={[...melhorFora.values()].map(l => l.ec.estudo.id)} nome={nome} /></div>
                <ul className="note ct-regras">
                  <li>Estudos com VPL negativo ficam de fora (a menos que você force a entrada).</li>
                  <li>Só uma alternativa por projeto; as demais são alternativas excludentes.</li>
                  <li>Só o CapEx inicial conta no orçamento (reinvestimentos não entram).</li>
                  <li>Ano sem orçamento informado = nada disponível nesse ano.</li>
                </ul>
              </div>
            </section>

            <section className={'card estudo-bloco ' + (melhora ? 'ct-sug' : '')}>
              {melhora ? (
                <>
                  <h2>💡 Existe uma combinação melhor <small className="note">maximiza o VPL dentro do orçamento</small></h2>
                  <p className="note" style={{ margin: '2px 0 6px' }}>A ordem por IL é um bom guia, mas pode deixar passar uma combinação de maior valor. O sistema testa as combinações possíveis (uma alternativa por projeto).</p>
                  <div className="ct-troca">
                    {saem.length > 0 && <><b className="s">Sai</b><span>{saem.map(nome).join(' + ')}</span></>}
                    {entram.length > 0 && <><b className="e">Entra</b><span>{entram.map(nome).join(' + ')}</span></>}
                  </div>
                  <table className="ct-t"><thead><tr><th /><th>Ordem por IL</th><th>Melhor combinação</th></tr></thead><tbody>
                    <tr><td>VPL da carteira</td><td className="n">{brlCurto(sel.vpl)}</td><td className="n bom"><b>{brlCurto(otimo.vpl)} (+{mi(otimo.vpl - sel.vpl)})</b></td></tr>
                    <tr><td>Estudos financiados</td><td className="n">{sel.financiados.length}</td><td className="n">{otimo.ids.length}</td></tr>
                    {anos.filter(a => (cart.orcamento[a] ?? 0) > 0).map(a => (
                      <tr key={a}><td>Uso em {a}</td><td className="n">{mi(sel.uso[a] ?? 0)} de {mi(cart.orcamento[a] ?? 0)}</td>
                        <td className="n">{mi(otimo.ids.reduce((s, id) => s + (porId.get(id)?.ec.calendario[a] ?? 0), 0))} de {mi(cart.orcamento[a] ?? 0)}</td></tr>
                    ))}</tbody></table>
                  {otimo.limitada && <p className="note estudo-aviso">Carteira grande: a busca foi limitada; esta é a melhor combinação encontrada.</p>}
                  {podeEditar && <div className="row" style={{ marginTop: 12 }}>
                    <button className="btn primary" onClick={() => salvar({ decisoes: decisoesDaCombinacao(cands, otimo.ids) }, 'Combinação aplicada.')}>Aplicar esta combinação</button>
                    {temDecisoes && <button className="btn" onClick={() => salvar({ decisoes: {} }, 'Voltou para a ordem por IL.')}>Manter a ordem por IL</button>}</div>}
                  <p className="note" style={{ marginTop: 8 }}>“Aplicar” fixa as decisões abaixo como <b>Forçar entrada</b> / <b>Excluir</b>; você pode desfazer a qualquer momento.</p>
                </>
              ) : (
                <>
                  <h2>✓ A seleção atual é a melhor <small className="note">maximiza o VPL dentro do orçamento</small></h2>
                  <p className="note" style={{ margin: '2px 0 6px' }}>O sistema testou as combinações possíveis (uma alternativa por projeto) e nenhuma dá VPL maior que {brlCurto(sel.vpl)} dentro do orçamento
                    {temDecisoes ? ', respeitando as decisões que você fixou' : ''}.</p>
                  {temDecisoes && podeEditar && <div className="row"><button className="btn" onClick={() => salvar({ decisoes: {} }, 'Voltou para a ordem por IL.')}>Voltar ao automático</button></div>}
                </>
              )}
            </section>
          </div>

          <section className="card ct-rank">
            <div style={{ padding: '12px 16px 8px' }}><h2>Ranking por índice de lucratividade <small className="note">IL = VPL ÷ VP do CapEx · financia de cima para baixo enquanto couber no orçamento de cada ano</small></h2></div>
            <div style={{ overflowX: 'auto' }}>
              <table className="ct-rk">
                <thead>
                  <tr className="g"><th /><th>Estudo</th><th /><th colSpan={3}>Valor (R$ mi)</th><th>Retorno</th><th>Risco</th><th>Prazo</th><th colSpan={3}>Decisão</th></tr>
                  <tr className="h"><th>#</th><th style={{ textAlign: 'left' }}>Projeto · alternativa</th><th>Tipo</th><th>CapEx</th><th>VPL</th><th>IL</th>
                    <th title={unica !== null ? `TIR à taxa única de ${nf(unica * 100, 1)}%` : 'TIR · taxa de desconto de cada estudo'}>TIR</th><th>Maturidade</th><th>Partida</th><th>Decisão</th><th style={{ textAlign: 'left' }}>Situação</th><th /></tr>
                </thead>
                <tbody>
                  {ordem.map((l, i) => {
                    const id = l.ec.estudo.id, s = sel.situacao[id] ?? { tipo: 'excluido' } as Situacao;
                    const fin = s.tipo === 'financiado' || s.tipo === 'forcado';
                    const maxIL = Math.max(...ordem.map(x => x.il ?? 0), 0.0001);
                    return (
                      <tr key={id} className={fin ? 'fin' : 'fora'}>
                        <td className="c"><span className="ct-rk-n">{i + 1}</span></td>
                        <td><b>{l.ec.projeto.nome}</b><br /><span className="note">{l.ec.estudo.nome}{l.ec.cliente && dados.clientes.length > 1 ? ` · ${l.ec.cliente.nome}` : ''}</span></td>
                        <td className="c"><span className="pill p-mut" title={l.ec.estudo.tipo === 'economia' ? 'Redução de custo' : 'Com receita'}>{l.ec.estudo.tipo === 'economia' ? 'Redução' : 'Receita'}</span></td>
                        <td className="n" title={l.r.escalacaoCapex ? `CapEx nominal: inclui escalation e câmbio de R$ ${mi(l.r.escalacaoCapex)} mi` : (l.ec.escalacao.esc + l.ec.escalacao.cam) !== 0 ? `CapEx em moeda de hoje: os Mapas têm R$ ${mi(l.ec.escalacao.esc + l.ec.escalacao.cam)} mi de escalation e câmbio que ficam de fora (quadro por Área no Excel)` : undefined}>{mi(l.r.capexTotal)}{l.r.escalacaoCapex ? <sup data-testid="capex-nominal"> nom.</sup> : null}</td>
                        <td className={'n' + (l.r.vpl < 0 ? ' neg' : '')}><b>{mi(l.r.vpl)}</b></td>
                        <td className="n"><span className="ct-ilbar"><span className="b" style={{ width: Math.max(0, (l.il ?? 0) / maxIL * 56) }} /><b className={(l.il ?? 0) < 0 ? 'neg' : ''}>{l.il === null ? '—' : nf(l.il, 2)}</b></span></td>
                        <td className="n">{l.r.tir === null ? '—' : <>{nf(l.r.tir * 100, 1)}% <span style={{ color: l.r.tir >= l.taxa ? 'var(--ok)' : 'var(--err)' }}>{l.r.tir >= l.taxa ? '▲' : '▼'}</span></>}</td>
                        <td className="c">{maturidadeChip(l.ec)}</td>
                        <td className="c">{mesCurto(l.ec.projeto.data_partida)}{l.ec.vinculado && <span title="Estudo ligado ao cronograma do projeto"> 🔗</span>}</td>
                        <td className="c">
                          <select className="ct-sel" value={decisoes[id] ?? 'auto'} disabled={!podeEditar} aria-label={`Decisão para ${l.ec.estudo.nome}`}
                            onChange={e => mudarDecisao(id, e.target.value as Decisao | 'auto')}>
                            <option value="auto">Automática</option><option value="forcar">🔒 Forçar entrada</option><option value="excluir">Excluir</option></select></td>
                        <td><SituacaoCelula s={s} nome={nome} l={l} estouros={sel.estouros} /></td>
                        <td><button className="btn small" onClick={() => ir(`/estudo/${id}`)} aria-label={`Abrir ${l.ec.estudo.nome}`}>Abrir</button></td>
                      </tr>
                    );
                  })}
                  <tr className="total"><td /><td><b>Carteira financiada</b></td><td /><td className="n"><b>{mi(sel.capex)}</b></td><td className="n"><b>{mi(sel.vpl)}</b></td>
                    <td className="n"><b>{vpFin > 0 ? nf(sel.vpl / vpFin, 2) : '—'}</b></td>
                    <td colSpan={6} className="note">{plural(sel.financiados.length, 'estudo', 'estudos')}{sel.financiados.length ? ` · ${sel.financiados.map(nome).join('; ')}` : ''}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
      {novo && <NovoEstudo clientes={dados.clientes} projetos={dados.projetos} pxs={pxs} onFechar={() => setNovo(false)} onCriado={id => ir(`/estudo/${id}`)} />}
    </div>
  );
}

export function rotuloSituacao(s: Situacao | undefined, nome: (id: string) => string): string {
  if (!s) return '';
  switch (s.tipo) {
    case 'financiado': return 'Financiado';
    case 'forcado': return 'Entra (forçado)';
    case 'sem-orcamento': return 'Sem orçamento: ' + Object.entries(s.excede).map(([a, v]) => `estoura ${a} em R$ ${mi(v)} mi`).join(' e ');
    case 'alternativa': return `Alternativa: ${nome(s.entrou)} já entrou`;
    case 'vpl-negativo': return 'VPL negativo';
    case 'excluido': return 'Excluído';
  }
}

function SituacaoCelula({ s, nome, l, estouros }: { s: Situacao; nome: (id: string) => string; l: Linha; estouros: Record<number, number> }) {
  const exc = (e: Record<number, number>) => Object.entries(e).map(([a, v]) => `${a} em R$ ${mi(v)} mi`).join(' e ');
  switch (s.tipo) {
    case 'financiado': return <span className="pill p-ok"><i />✓ Financiado</span>;
    case 'forcado': return <><span className="pill p-info"><i />🔒 Entra (forçado)</span>{Object.keys(estouros).length > 0 && <><br /><span className="note estudo-aviso">carteira estoura {exc(estouros)}</span></>}</>;
    case 'sem-orcamento': return <><span className="pill p-warn"><i />Sem orçamento</span><br /><span className="note">estoura {exc(s.excede)}</span></>;
    case 'alternativa': return <><span className="pill p-mut"><i />Alternativa</span><br /><span className="note">{nome(s.entrou)} já entrou: só uma alternativa por projeto</span></>;
    case 'vpl-negativo': return <><span className="pill p-err"><i />VPL negativo</span>{l.r.tir !== null && l.r.tir < l.taxa && <><br /><span className="note">TIR {nf(l.r.tir * 100, 1)}% abaixo da taxa de {nf(l.taxa * 100, 1)}%</span></>}</>;
    case 'excluido': return <span className="pill p-mut"><i />Excluído (decisão)</span>;
  }
}

function maturidadeChip(ec: EstudoCarteira) {
  if (!ec.classe) return <span className="pill p-mut"><i />sem classe</span>;
  if (ec.pctFirme === null) return <span className="pill p-mut"><i />Cl. {ec.classe} · sem Mapas</span>;
  const tom = ec.ader === 'muito_abaixo' ? 'p-err' : ec.ader === 'abaixo' ? 'p-warn' : 'p-ok';
  return <span className={'pill ' + tom} title="Classe AACE do projeto · % do CapEx com preço firme"><i />Cl. {ec.classe} · {pctTxt(ec.pctFirme)} firme</span>;
}

/** Campo de R$ mi que grava ao sair. */
function OrcInput({ valor, editavel, ano, onSalvar }: { valor: number; editavel: boolean; ano: number; onSalvar: (txt: string) => void }) {
  const mostra = mi(valor);
  const [v, setV] = useState(mostra);
  useEffect(() => setV(mostra), [mostra]);
  if (!editavel) return <span className="n" style={{ display: 'block' }}>{mostra}</span>;
  return <input className="in num ct-in" value={v} aria-label={`Orçamento ${ano} (R$ mi)`} onChange={e => setV(e.target.value)}
    onBlur={() => { onSalvar(v); setV(mostra); }} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLElement).blur(); }} />;
}

// ------------------------------------------------------------------ gráfico: CapEx da carteira por ano × orçamento
function GraficoOrcamento({ anos, orcamento, sel, cor, linhas, fora, nome }: {
  anos: number[]; orcamento: Record<number, number>; sel: string[]; cor: Map<string, string>; linhas: Map<string, Linha>; fora: string[]; nome: (id: string) => string;
}) {
  const W = 760, H = 270, x0 = 46, yb = 222, ht = 172;
  const usoAno = (a: number, ids: string[]) => ids.reduce((s, id) => s + (linhas.get(id)?.ec.calendario[a] ?? 0), 0);
  const topo = Math.max(1, ...anos.map(a => Math.max(orcamento[a] ?? 0, usoAno(a, sel) + usoAno(a, fora)))) / 1e6;
  const passo = topo <= 20 ? 5 : topo <= 60 ? 10 : topo <= 150 ? 25 : topo <= 400 ? 50 : 100;
  const max = Math.ceil(topo * 1.08 / passo) * passo;
  const y = (v: number) => yb - (v / 1e6) / max * ht;
  const n = Math.max(anos.length, 1), slot = (W - x0 - 16) / n, bw = Math.min(96, slot * 0.6);
  const ticks = Array.from({ length: Math.floor(max / passo) + 1 }, (_, i) => i * passo);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="CapEx da carteira por ano comparado ao orçamento" className="ct-graf">
        <text x={10} y={18} className="tx">R$ mi</text>
        {ticks.map(t => <g key={t}><line x1={x0} x2={W - 8} y1={y(t * 1e6)} y2={y(t * 1e6)} className="gl" /><text x={x0 - 8} y={y(t * 1e6) + 4} textAnchor="end" className="tx">{t}</text></g>)}
        {anos.map((a, k) => {
          const bx = x0 + slot * k + (slot - bw) / 2;
          let acc = 0;
          const o = orcamento[a] ?? 0;
          return (
            <g key={a}>
              {sel.map(id => {
                const v = linhas.get(id)?.ec.calendario[a] ?? 0;
                if (v <= 0) return null;
                const r = <g key={id}><rect x={bx} y={y(acc + v)} width={bw} height={(v / 1e6) / max * ht} fill={cor.get(id)} stroke="var(--surface)"><title>{nome(id)}: R$ {mi(v)} mi</title></rect>
                  {(v / 1e6) / max * ht > 15 && <text x={bx + bw / 2} y={y(acc + v) + ((v / 1e6) / max * ht) / 2 + 4} textAnchor="middle" className="tb">{mi(v)}</text>}</g>;
                acc += v; return r;
              })}
              {fora.map(id => {
                const v = linhas.get(id)?.ec.calendario[a] ?? 0;
                if (v <= 0) return null;
                const h = (v / 1e6) / max * ht;
                const r = <g key={id}><rect x={bx} y={y(acc + v)} width={bw} height={h} className="fantasma"><title>{nome(id)} (não cabe): R$ {mi(v)} mi</title></rect>
                  {h > 15 && <text x={bx + bw / 2} y={y(acc + v) + 13} textAnchor="middle" className="tf">{linhas.get(id)?.ec.projeto.nome.slice(0, 14)} {mi(v)}</text>}</g>;
                acc += v; return r;
              })}
              <line x1={bx - 10} x2={bx + bw + 10} y1={y(o)} y2={y(o)} className="orc" />
              <text x={bx + bw + 12} y={y(o) + 4} className="to">{mi(o)}</text>
              <text x={bx + bw / 2} y={yb + 18} textAnchor="middle" className="ta">{a}</text>
              <text x={bx + bw / 2} y={yb + 33} textAnchor="middle" className="tx">usa {mi(usoAno(a, sel))}{o > 0 ? ` (${nf(usoAno(a, sel) / o * 100, 0)}%)` : ''}</text>
            </g>
          );
        })}
      </svg>
      <div className="ct-leg">
        {sel.map(id => <span key={id}><i style={{ background: cor.get(id) }} />{nome(id)}</span>)}
        {fora.length > 0 && <span><i className="fant" />{fora.map(id => linhas.get(id)?.ec.projeto.nome).join(', ')} (não cabe)</span>}
        <span><b>- - -</b> Orçamento do ano</span>
      </div>
    </div>
  );
}

