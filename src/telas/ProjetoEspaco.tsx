import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSessao } from '../app/Sessao';
import { AjudaLink, brlCurto, Confirmar, dataHora, Dialogo, nf, plural, useAcao } from '../app/ui';
import type { ChaveAjuda } from '../app/ajudaContextual';
import {
  atualizarProjeto, excluirPx, lerDatasDoMapa, listarClientes, listarCronograma, listarEstudos, listarItens, listarLinhasOpex, listarOrcamentosOpex, listarProjetos, listarPxs, listarRevisoes, revisoesDaEmpresa,
  type Cliente, type Estudo, type Projeto, type Px, type Revisao,
} from '../dados/api';
import { calcular, totais, type Totais } from '../dominio/calculo';
import { datasDaRevisao, moedasDaRevisao, parametrosDaRevisao } from '../dominio/revisoes';
import { baixarMapa } from './exportarMapa';
import { calcularMaturidade, CLASSES, faixaTxt, pctTxt, aderencia, ROTULO_ADERENCIA, type Maturidade } from '../dominio/maturidade';
import { calcularCronograma, emMeses } from '../dominio/cronograma';
import { calcularEstudo, normalizarCapex, opexAnualBase } from '../dominio/viabilidade';
import { PaginaBdi } from './Bdi';
import { CopiarDeProjeto } from './CopiarDeProjeto';
import { entradaCompleta, escalacaoSeNominal, resumoDoCronograma, totaisDosMapas } from './estudoDados';
import { PaginaMaturidade } from './Maturidade';
import { NovaPx } from './NovaPx';
import { AbaCronograma } from './Cronograma';
import { AbaOpex } from './Opex';
import { Parametros } from './Parametros';
import { PaginaCpu } from './Cpu';
import { PaginaEscalation } from './Escalation';
import { SeletorClasse } from './Projetos';
import { RenomearPx } from './RenomearPx';
import { Viabilidade } from './Viabilidade';

export type AbaProjeto = 'visao' | 'capex' | 'opex' | 'cronograma' | 'bdi' | 'cpu' | 'escalation' | 'parametros' | 'maturidade' | 'negocio';
const AJUDA_ABA: Record<AbaProjeto, ChaveAjuda> = { visao: 'projetoVisao', capex: 'projetoCapex', opex: 'projetoOpex', cronograma: 'projetoCronograma',
  bdi: 'projetoBdi', cpu: 'projetoCpu', escalation: 'projetoEscalation', parametros: 'projetoParametros', maturidade: 'projetoMaturidade', negocio: 'projetoNegocio' };
const ABAS: [AbaProjeto, string][] = [['visao', 'Visão geral'], ['capex', 'CapEx'], ['opex', 'OpEx'], ['cronograma', 'Cronograma'],
  ['bdi', 'BDI'], ['cpu', 'CPU'], ['escalation', 'Escalation'], ['parametros', 'Parâmetros'], ['maturidade', 'Maturidade'], ['negocio', 'Modelo de Negócio']];

/** Espaço de trabalho de um projeto: abas com CapEx, OpEx, Cronograma, BDI, CPU, Escalation, Parâmetros, Maturidade e Modelo de Negócio. */
export function ProjetoEspaco() {
  const { id = '', aba: abaUrl } = useParams();
  const aba = (ABAS.some(([k]) => k === abaUrl) ? abaUrl : 'visao') as AbaProjeto;
  const { empresa, podeEditarProjeto, parametrosDe, recarregarParametros } = useSessao();
  const podeEditar = podeEditarProjeto(id);   // papel DESTE projeto (quem tem acesso restrito pode ser leitura num e orçamentista noutro)
  const ir = useNavigate();
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [projetos, setProjetos] = useState<Projeto[]>([]);
  const [pxs, setPxs] = useState<Px[]>([]);
  const [revs, setRevs] = useState<Revisao[]>([]);
  const [estudos, setEstudos] = useState<Estudo[]>([]);
  const [resumo, setResumo] = useState<Record<string, { t: Totais; m: Maturidade }>>({});
  const [vplMelhor, setVplMelhor] = useState<{ vpl: number; tir: number | null } | null>(null);
  const [opexResumo, setOpexResumo] = useState<{ n: number; anual: number }>({ n: 0, anual: 0 });
  const [cronoResumo, setCronoResumo] = useState<{ n: number; dias: number }>({ n: 0, dias: 0 });
  const [carregado, setCarregado] = useState(false);

  const projeto = projetos.find(p => p.id === id) ?? null;
  const meus = useMemo(() => pxs.filter(x => x.projeto_id === id), [pxs, id]);

  const carregar = useCallback(async () => {
    if (!empresa) return;
    const [cl, pj, px, rv, es] = await Promise.all([listarClientes(empresa.id), listarProjetos(empresa.id), listarPxs(empresa.id), revisoesDaEmpresa(empresa.id), listarEstudos(empresa.id)]);
    const p = pj.find(x => x.id === id);
    setProjetos(pj); setPxs(px); setRevs(rv); setEstudos(es.filter(e => e.projeto_id === id)); setCliente(cl.find(c => c.id === p?.cliente_id) ?? null);
    const orcs = (await listarOrcamentosOpex(empresa.id)).filter(o => o.projeto_id === id);
    const ls = await listarLinhasOpex(orcs.map(o => o.id));
    const cambio = parametrosDe(id)?.p.cambio ?? { BRL: 1 };
    setOpexResumo({ n: orcs.length, anual: opexAnualBase(Object.values(ls).flat(), cambio).total });
    const cr = await listarCronograma(id), rc = calcularCronograma(cr.itens, cr.deps);
    setCronoResumo({ n: cr.itens.filter(i => i.tipo === 'atividade').length, dias: rc.total });
    setCarregado(true);
  }, [empresa, id, parametrosDe]);
  useEffect(() => { carregar(); }, [carregar]);

  // totais e maturidade de cada Mapa (revisão em edição) e VPL do melhor estudo
  useEffect(() => {
    const par = parametrosDe(id)?.p;
    if (!par) return;
    let vivo = true;
    (async () => {
      const pares = await Promise.all(meus.map(async x => {
        const r = revs.find(v => v.px_id === x.id && !v.emitida_em);
        if (!r) return null;
        const itens = await listarItens(r.id), cols = new Set(x.colunas);
        const res = new Map(itens.map(i => [i.id, calcular(i, par, cols)]));
        return [x.id, { t: totais(itens, par, cols), m: calcularMaturidade(itens, res) }] as const;
      }));
      if (vivo) setResumo(Object.fromEntries(pares.filter((q): q is NonNullable<typeof q> => !!q)));
      if (estudos.length) {
        const tot = await totaisDosMapas(meus, revs, parametrosDe);
        const crono = projeto && estudos.some(e => normalizarCapex(e.capex).vinculoCronograma) ? await resumoDoCronograma(projeto, meus, revs, parametrosDe) : null;
        const escal = await escalacaoSeNominal(estudos, meus, revs, parametrosDe);
        const rs = await Promise.all(estudos.map(async e => calcularEstudo(await entradaCompleta(e, tot, par, crono, escal))));
        const melhor = rs.sort((a, b) => b.vpl - a.vpl)[0];
        if (vivo) setVplMelhor({ vpl: melhor.vpl, tir: melhor.tir });
      } else if (vivo) setVplMelhor(null);
    })().catch(() => {});
    return () => { vivo = false; };
  }, [meus, revs, estudos, id, parametrosDe, projeto]);

  // projeto aberto direto pelo link (ou criado agora): garante que os parâmetros dele estão carregados
  const semParametros = !parametrosDe(id);
  useEffect(() => { if (semParametros && carregado) recarregarParametros(); }, [semParametros, carregado]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!empresa) return null;
  if (carregado && !projeto) return <div className="banner">Projeto não encontrado. <Link to="/">Voltar aos projetos</Link></div>;
  if (!projeto) return <p className="note">Carregando…</p>;
  const params = parametrosDe(id);
  const irAba = (a: AbaProjeto) => ir(`/projeto/${id}${a === 'visao' ? '' : '/' + a}`);

  return (
    <div className="projeto-espaco">
      <header className="projeto-cab">
        <nav className="trilha" aria-label="Trilha">
          <Link to="/">Projetos</Link>{cliente && <><span className="sep">›</span><Link to={`/?cliente=${cliente.id}`}>{cliente.nome}</Link></>}
        </nav>
        <div className="row"><h1>{projeto.nome}</h1><AjudaLink de={AJUDA_ABA[aba]} /></div>
        <div className="estudo-chips">
          <span className="chip estudo-tipo-chip">{projeto.fase || 'fase não informada'}{projeto.classe ? ` · Classe ${projeto.classe}` : ' · sem classe'}</span>
          <span className="chip">{plural(meus.length, 'Mapa de Preços', 'Mapas de Preços')}</span>
          <span className="chip">{plural(estudos.length, 'estudo', 'estudos')}</span>
        </div>
      </header>
      <nav className="estudo-abas" role="tablist">
        {ABAS.map(([k, n]) => <button key={k} role="tab" aria-selected={aba === k} className={aba === k ? 'on' : ''} onClick={() => irAba(k)}>{n}</button>)}
      </nav>
      <div className="estudo-corpo">
        {!params ? <p className="note">Carregando parâmetros…</p> : (
          <>
            {aba === 'visao' && <VisaoGeral projeto={projeto} pxs={meus} resumo={resumo} estudos={estudos} vpl={vplMelhor} opex={opexResumo} crono={cronoResumo} podeEditar={podeEditar} onAba={irAba} onSalvo={carregar} />}
            {aba === 'capex' && <AbaCapex projeto={projeto} cliente={cliente} pxs={meus} revs={revs} resumo={resumo} podeEditar={podeEditar} onMudou={carregar} />}
            {aba === 'opex' && <AbaOpex projeto={projeto} podeEditar={podeEditar} onMudou={carregar} />}
            {aba === 'cronograma' && <AbaCronograma projeto={projeto} podeEditar={podeEditar} onMudou={carregar} />}
            {aba === 'bdi' && <Cadastro projeto={projeto} projetos={projetos} partes={['bdis']} podeEditar={podeEditar}><PaginaBdi projetoId={id} /></Cadastro>}
            {aba === 'cpu' && <Cadastro projeto={projeto} projetos={projetos} partes={['cpus']} podeEditar={podeEditar}><PaginaCpu projetoId={id} /></Cadastro>}
            {aba === 'escalation' && <Cadastro projeto={projeto} projetos={projetos} partes={['escalations']} podeEditar={podeEditar}><PaginaEscalation projetoId={id} /></Cadastro>}
            {aba === 'parametros' && <Cadastro projeto={projeto} projetos={projetos} partes={['moedas', 'tributos', 'fretes']} podeEditar={podeEditar}><Parametros projetoId={id} /></Cadastro>}
            {aba === 'maturidade' && (
              <Cadastro projeto={projeto} projetos={projetos} partes={['maturidade']} podeEditar={podeEditar}>
                <div className="stack pag-padrao">
                  <FaseEClasse projeto={projeto} podeEditar={podeEditar} onSalvo={carregar} />
                  <PaginaMaturidade key={`${projeto.fase}|${projeto.classe}`} projetoId={id} />
                </div>
              </Cadastro>
            )}
            {aba === 'negocio' && <Viabilidade projetoId={id} />}
          </>
        )}
      </div>
    </div>
  );
}

/** Cabeçalho com o botão "Copiar de outro projeto" + a tela de cadastro. */
function Cadastro({ projeto, projetos, partes, podeEditar, children }: {
  projeto: Projeto; projetos: Projeto[]; partes: Parameters<typeof CopiarDeProjeto>[0]['partes']; podeEditar: boolean; children: React.ReactNode;
}) {
  const [copiar, setCopiar] = useState(false);
  return (
    <div className="stack">
      {podeEditar && (
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn" onClick={() => setCopiar(true)}>Copiar de outro projeto…</button>
        </div>
      )}
      {children}
      {copiar && <CopiarDeProjeto destino={projeto} projetos={projetos} partes={partes} onFechar={() => setCopiar(false)} />}
    </div>
  );
}

function FaseEClasse({ projeto, podeEditar, onSalvo }: { projeto: Projeto; podeEditar: boolean; onSalvo: () => void }) {
  const acao = useAcao();
  const [fase, setFase] = useState(projeto.fase);
  const [classe, setClasse] = useState<number | null>(projeto.classe);
  useEffect(() => { setFase(projeto.fase); setClasse(projeto.classe); }, [projeto]);
  const mudou = fase !== projeto.fase || classe !== projeto.classe;
  return (
    <section className="card estudo-bloco">
      <h2>Fase e classe do projeto</h2>
      <div className="row linha-campos" style={{ alignItems: 'flex-end' }}>
        <label className="fld" style={{ flex: 1 }}>Fase (texto livre)
          <input className="in" value={fase} disabled={!podeEditar} maxLength={120} placeholder="ex.: FEL 2, Projeto Básico" onChange={e => setFase(e.target.value)} /></label>
        <label className="fld">Classe AACE<SeletorClasse valor={classe} onMudar={setClasse} /></label>
        {podeEditar && <button className="btn primary" disabled={!mudou}
          onClick={async () => { if (await acao(() => atualizarProjeto(projeto.id, { fase, classe }), 'Projeto salvo.')) onSalvo(); }}>Salvar</button>}
      </div>
      {projeto.classe && <span className="note">Classe {projeto.classe}: maturidade do projeto {faixaTxt(CLASSES[projeto.classe].maturidade)} · meta de cotações firmes {faixaTxt(CLASSES[projeto.classe].meta)}.</span>}
    </section>
  );
}

function VisaoGeral({ projeto, pxs, resumo, estudos, vpl, opex, crono, podeEditar, onAba, onSalvo }: {
  projeto: Projeto; pxs: Px[]; resumo: Record<string, { t: Totais; m: Maturidade }>; estudos: Estudo[]; opex: { n: number; anual: number }; crono: { n: number; dias: number };
  vpl: { vpl: number; tir: number | null } | null; podeEditar: boolean; onAba: (a: AbaProjeto) => void; onSalvo: () => void;
}) {
  const itens = Object.values(resumo);
  const capex = itens.reduce((s, r) => s + r.t.ger, 0);
  const pend = itens.reduce((s, r) => s + r.t.inc + r.t.err, 0);
  const firme = itens.reduce((s, r) => s + r.m.firme, 0), total = itens.reduce((s, r) => s + r.m.total, 0);
  const pctFirme = total > 0 ? firme / total : null;
  const ad = aderencia(pctFirme, projeto.classe);
  const linha = (rot: string, qtd: string, aba: AbaProjeto, sit: React.ReactNode) => (
    <tr><td><b>{rot}</b></td><td>{sit}</td><td className="num">{qtd}</td><td><button className="btn small primary" onClick={() => onAba(aba)}>Abrir</button></td></tr>
  );
  return (
    <div className="stack visao-geral pag-padrao">
      <div className="kpis visao-kpis" style={{ background: 'none', border: 0, padding: 0 }}>
        <div className="kpi moldura brl"><small>CapEx</small><b>{brlCurto(capex)}</b><span className="kpi-sub">{plural(pxs.length, 'Mapa de Preços', 'Mapas de Preços')}</span></div>
        <div className="kpi moldura neutro"><small>Itens com pendência</small><b>{pend}</b><span className="kpi-sub">incompletos ou com erro</span></div>
        <div className="kpi moldura usd"><small>Modelo de Negócio</small><b>{vpl ? brlCurto(vpl.vpl) : '—'}</b><span className="kpi-sub">{vpl ? `VPL · TIR ${vpl.tir === null ? '—' : nf(vpl.tir * 100, 1) + '%'}` : 'nenhum estudo ainda'}</span></div>
        <div className={'kpi moldura maturidade ' + (ad ?? 'sem')}><small>Maturidade · {projeto.fase || 'fase não informada'}</small>
          <b>{pctFirme === null ? '—' : `${pctTxt(pctFirme)} firme`}</b><span className="mat-selo">{ad ? ROTULO_ADERENCIA[ad] : projeto.classe ? 'sem valores' : 'informe a classe'}</span></div>
      </div>
      <div className="estudo-premissas visao-meio">
        <section className="card estudo-bloco">
          <h2>Montadores deste projeto</h2>
          <table className="t">
            <thead><tr><th>Montador</th><th>Situação</th><th className="num">Itens</th><th /></tr></thead>
            <tbody>
              {linha('CapEx — Mapas de Preços', plural(pxs.length, 'Mapa', 'Mapas'), 'capex', <>{itens.reduce((s, r) => s + r.t.ok, 0)} ok · {pend} pendentes</>)}
              {linha('OpEx — custos de operação', plural(opex.n, 'orçamento', 'orçamentos'), 'opex', opex.n ? <>{brlCurto(opex.anual)} / ano</> : <span className="note">nenhum orçamento</span>)}
              {linha('Cronograma — EAP', plural(crono.n, 'atividade', 'atividades'), 'cronograma', crono.n ? <>{nf(emMeses(crono.dias), 1)} meses até a partida</> : <span className="note">nenhuma atividade</span>)}
              {linha('Modelo de Negócio', plural(estudos.length, 'estudo', 'estudos'), 'negocio', vpl ? <>VPL {brlCurto(vpl.vpl)}</> : <span className="note">sem estudos</span>)}
            </tbody>
          </table>
        </section>
        <section className="card estudo-bloco">
          <h2>Configuração própria do projeto</h2>
          <p className="note">Valem só para este projeto. A cópia de outro projeto é independente.</p>
          <div className="cfg-botoes">
            {([['BDI', 'bdi'], ['Parâmetros', 'parametros'], ['Maturidade', 'maturidade']] as const).map(([rot, aba]) => (
              <button key={rot} className="btn" onClick={() => onAba(aba)}>{rot}</button>
            ))}
          </div>
          <span className="note">Projeto novo já nasce com uma cópia dos padrões da empresa.</span>
        </section>
      </div>
      <EditarProjeto projeto={projeto} podeEditar={podeEditar} onSalvo={onSalvo} />
    </div>
  );
}

function EditarProjeto({ projeto, podeEditar, onSalvo }: { projeto: Projeto; podeEditar: boolean; onSalvo: () => void }) {
  const acao = useAcao();
  const [nome, setNome] = useState(projeto.nome);
  const [partida, setPartida] = useState(projeto.data_partida);
  useEffect(() => { setNome(projeto.nome); setPartida(projeto.data_partida); }, [projeto.nome, projeto.data_partida]);
  if (!podeEditar) return null;
  const mudou = (nome.trim() && nome !== projeto.nome) || (partida && partida !== projeto.data_partida);
  return (
    <section className="card estudo-bloco visao-nome">
      <h2>Nome e data de partida</h2>
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <label className="fld" style={{ flex: 1 }}>Nome do projeto
          <input className="in" aria-label="Nome do projeto" value={nome} maxLength={120} onChange={e => setNome(e.target.value)} style={{ maxWidth: 'none' }} /></label>
        <label className="fld">Data de partida
          <input className="in" type="date" aria-label="Data de partida do projeto" value={partida} onChange={e => setPartida(e.target.value)} /></label>
        <button className="btn primary" disabled={!mudou || !nome.trim() || !partida}
          onClick={async () => { if (await acao(() => atualizarProjeto(projeto.id, { nome, data_partida: partida }), 'Projeto salvo.')) onSalvo(); }}>Salvar</button></div>
      <span className="note">A data de partida é o início da obra: dia 0 do cronograma e base dos anos de obra e do orçamento por ano-calendário da Carteira.</span>
    </section>
  );
}

/** Aba CapEx: os Mapas de Preços do projeto. */
function AbaCapex({ projeto, cliente, pxs, revs, resumo, podeEditar, onMudou }: {
  projeto: Projeto; cliente: Cliente | null; pxs: Px[]; revs: Revisao[]; resumo: Record<string, { t: Totais; m: Maturidade }>; podeEditar: boolean; onMudou: () => void;
}) {
  const acao = useAcao();
  const ir = useNavigate();
  const [novaPx, setNovaPx] = useState(false);
  const [renomear, setRenomear] = useState<string | null>(null);
  const [perguntar, setPerguntar] = useState<string | null>(null);
  const [verRevisoes, setVerRevisoes] = useState<Px | null>(null);
  const nRevs = (pxId: string) => revs.filter(r => r.px_id === pxId).length;
  const revAtual = (pxId: string) => revs.filter(r => r.px_id === pxId).reduce((m, r) => Math.max(m, r.numero), 0);
  return (
    <div className="stack">
      <div className="row"><h2 style={{ margin: 0 }}>Mapas de Preços (CapEx)</h2><span className="spacer" />
        {podeEditar && <button className="btn primary" onClick={() => setNovaPx(true)}>Novo Mapa de Preços</button>}</div>
      <div className="cards">
        {pxs.map(x => {
          const t = resumo[x.id]?.t;
          return (
            <article className="card px-card" key={x.id}>
              {renomear === x.id
                ? <RenomearPx compacto px={x} onCancelar={() => setRenomear(null)} onSalvo={() => { setRenomear(null); onMudou(); }} />
                : <div><strong>{x.nome}</strong><div className="note mono">{x.codigo} · Rev {revAtual(x.id)}</div></div>}
              <div className="tot">{t ? brlCurto(t.ger) : '—'}</div>
              <div className="meta">
                <span className="pill p-mut">{x.modelo_nome}</span>
                {t && t.ok > 0 && <span className="pill p-ok"><i />{t.ok} ok</span>}
                {t && t.inc > 0 && <span className="pill p-warn"><i />{t.inc} incompleta{t.inc === 1 ? '' : 's'}</span>}
                {t && t.err > 0 && <span className="pill p-err"><i />{t.err} com erro</span>}
                {t && !t.ok && !t.inc && !t.err && <span className="pill p-mut">Sem itens</span>}
              </div>
              {perguntar === 'x:' + x.id
                ? <Confirmar msg={<>Excluir o Mapa <b>{x.codigo}</b> e todas as revisões dele?</>} sim="Excluir Mapa"
                    onNao={() => setPerguntar(null)} onSim={async () => { setPerguntar(null); if (await acao(() => excluirPx(x.id), `Mapa ${x.codigo} excluído.`)) onMudou(); }} />
                : <>
                    <span className="note">Atualizada {dataHora(x.atualizado_em)}</span>
                    <div className="row acoes-card"><span className="spacer" />
                      <button className="btn small" disabled={nRevs(x.id) < 2} onClick={() => ir(`/px/${x.id}/comparar`)}
                        title={nRevs(x.id) < 2 ? 'Só há uma revisão: emita uma nova revisão para poder comparar' : 'Comparar revisões deste Mapa'}>Comparar</button>
                      <button className="btn small" onClick={() => setVerRevisoes(x)} title="Abrir ou baixar as revisões deste Mapa">Revisões</button>
                      {podeEditar && <button className="btn small" onClick={() => setRenomear(x.id)}>Renomear</button>}
                      {podeEditar && <button className="btn small danger" onClick={() => setPerguntar('x:' + x.id)}>Excluir</button>}
                      <button className="btn small primary" onClick={() => ir(`/px/${x.id}`)}>{podeEditar ? 'Editar' : 'Abrir'}</button></div>
                  </>}
            </article>
          );
        })}
        {!pxs.length && <span className="note">Nenhum Mapa neste projeto.</span>}
      </div>
      {verRevisoes && <RevisoesDoMapa px={verRevisoes} projeto={projeto} cliente={cliente} podeEditar={podeEditar} onFechar={() => setVerRevisoes(null)} />}
      {novaPx && <NovaPx projetos={[projeto]} pxs={pxs} projetoInicial={projeto.id} onFechar={() => setNovaPx(false)} onCriada={id => ir(`/px/${id}`)} />}
    </div>
  );
}

/** Revisões de um Mapa: as emitidas ficam guardadas e podem ser abertas (somente leitura) ou baixadas em Excel. */
function RevisoesDoMapa({ px, projeto, cliente, podeEditar, onFechar }: { px: Px; projeto: Projeto; cliente: Cliente | null; podeEditar: boolean; onFechar: () => void }) {
  const { empresa, parametrosDe, podeBaixar } = useSessao();
  const acao = useAcao();
  const ir = useNavigate();
  const [lista, setLista] = useState<Revisao[] | null>(null);
  const [baixando, setBaixando] = useState<number | null>(null);
  useEffect(() => { listarRevisoes(px.id).then(setLista); }, [px.id]);

  async function baixar(r: Revisao) {
    const par = parametrosDe(projeto.id);
    if (!par || !empresa || !podeBaixar) return;
    setBaixando(r.numero);
    await acao(async () => {
      const itens = await listarItens(r.id);
      await baixarMapa({
        empresa: empresa.nome, cliente: cliente ?? undefined, projeto, px, revisao: r.numero, emEdicao: !r.emitida_em, itens,
        parametros: r.emitida_em ? parametrosDaRevisao(par.p, r.bdis_congelados, r.parametros_congelados) : par.p,
        moedas: r.emitida_em ? moedasDaRevisao(par.moedas, r.parametros_congelados) : par.moedas,
        datas: r.emitida_em ? datasDaRevisao(await lerDatasDoMapa(px.id), r.parametros_congelados) : await lerDatasDoMapa(px.id),
      });
    }, 'Planilha exportada.');
    setBaixando(null);
  }

  return (
    <Dialogo titulo={`Revisões · ${px.codigo}`} onFechar={onFechar}>
      <div className="stack">
        {lista === null && <span className="note">Carregando…</span>}
        {lista && [...lista].reverse().map(r => (
          <div className="row" key={r.id}>
            <span className="mono">Rev {r.numero}</span>
            {r.emitida_em
              ? <span className="note">{dataHora(r.emitida_em)} · {r.total !== null ? brlCurto(r.total) : '—'}</span>
              : <span className="pill p-info">em edição</span>}
            <span className="spacer" />
            <button className="btn small" onClick={() => ir(r.emitida_em ? `/px/${px.id}?rev=${r.numero}` : `/px/${px.id}`)}>{!r.emitida_em && podeEditar ? 'Editar' : 'Abrir'}</button>
            <button className="btn small" disabled={baixando !== null || !podeBaixar} title={podeBaixar ? undefined : 'Empresa congelada: não é possível baixar'} onClick={() => baixar(r)}>{baixando === r.numero ? 'Gerando…' : 'Baixar Excel'}</button>
          </div>
        ))}
        <span className="note">As revisões emitidas ficam guardadas e podem ser abertas (somente leitura) ou baixadas a qualquer momento. Câmbio, tributos e fretes usados no cálculo são os de hoje: se mudaram desde a emissão, o total pode diferir do total emitido.</span>
      </div>
    </Dialogo>
  );
}
