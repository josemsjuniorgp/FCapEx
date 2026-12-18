import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useSessao } from '../app/Sessao';
import { AjudaLink, brl, brlCurto, Confirmar, dataHora, nf, plural, usdCurto, useAcao, useAviso } from '../app/ui';
import {
  atualizarItem, atualizarPx, emitirRevisao, gravarDatasDoMapa, gravarPrecosDeCpu, lerDatasDoMapa, excluirItem, excluirItens, excluirPx, inserirItens, lerPx, listarItens,
  listarClientes, listarProjetos, listarRevisoes, type Cliente, type ItemPos, type Projeto, type Px, type Revisao,
} from '../dados/api';
import { bdiFinal, calcular, detalheCheck, gruposPorTitulo, niveisTitulos, totais } from '../dominio/calculo';
import { CENTRALIZADAS, colunasCompletas, idDoTributo, OBRIGATORIAS, OPCOES, type Coluna } from '../dominio/colunas';
import { parseNum } from '../dominio/normalizacao';
import { calcularCpu, precoNaMoeda, precosDesatualizados, ROTULO_SITUACAO_CPU, statusCpuDoItem } from '../dominio/cpu';
import { escalationDaLinha, rotuloTaxa, ROTULO_SITUACAO_ESCALATION, type DatasPadrao, type Escalation, type PontoGasto } from '../dominio/escalation';
import { itemVazio } from '../dominio/pq';
import type { Bdi, Frete, Resultado } from '../dominio/tipos';
import type { Cpu } from '../dominio/cpu';
import { ImportarPq } from './ImportarPq';
import { ExcluirPq } from './ExcluirPq';
import { FichaItem } from './FichaItem';
import { RenomearPx } from './RenomearPx';
import { largurasAutomaticas } from '../app/larguras';
import { FiltroColuna } from './FiltroColuna';
import { motivoSemLinha } from '../dominio/planos';
import { datasDaRevisao, moedasDaRevisao, parametrosDaRevisao, revisaoDaUrl, totalDivergente } from '../dominio/revisoes';
import { baixarMapa } from './exportarMapa';
import { aderencia, calcularMaturidade, ORIGENS, pctTxt, ROTULO_ADERENCIA } from '../dominio/maturidade';
import { aplicarFiltros, colunaNumerica, resumoFiltro, valoresDaColuna, type FiltroColuna as DefFiltro, type Filtros } from '../dominio/filtros';

const ROTULO_CHK = { OK: ['p-ok', 'OK'], INCOMPLETO: ['p-warn', 'Incompleto'], ERRO: ['p-err', 'Erro de classificação'], TITULO: ['p-mut', 'Título'] } as const;
const ROT_CHECK = { OK: 'OK', INCOMPLETO: 'Incompleto', ERRO: 'Erro de classificação' } as const;

export function EditorPx() {
  const { id = '' } = useParams();
  const { empresa, parametrosDe, podeEditarProjeto, plano, podeBaixar } = useSessao();
  const acao = useAcao();
  const avisar = useAviso();
  const ir = useNavigate();
  const [sp, setSp] = useSearchParams();
  const revN = revisaoDaUrl(sp.get('rev'));                  // ?rev=N abre a revisão emitida N, somente leitura
  const [px, setPx] = useState<Px | null>(null);
  const podeEditar = podeEditarProjeto(px?.projeto_id);   // papel no projeto deste Mapa
  // parâmetros (moedas, tributos, fretes, BDIs) do PROJETO desta PX
  const par = px ? parametrosDe(px.projeto_id) : null;
  const parametrosBase = par?.p ?? null;
  const [revs, setRevs] = useState<Revisao[]>([]);
  /** Revisão emitida que está sendo consultada (somente leitura); nulo = a revisão em edição. */
  const revVista = revN !== null ? revs.find(v => v.emitida_em && v.numero === revN) : undefined;
  // revisão emitida: usa a foto da emissão (BDIs, câmbio, tributos, fretes, escalation e datas do Mapa); sem foto (emitida antes dela), vale o cadastro de hoje
  const fotoRev = revVista?.parametros_congelados ?? null;
  const parametros = useMemo(() => (parametrosBase && revVista ? parametrosDaRevisao(parametrosBase, revVista.bdis_congelados, fotoRev) : parametrosBase), [parametrosBase, revVista, fotoRev]);
  const moedas = useMemo(() => moedasDaRevisao(par?.moedas ?? [], fotoRev), [par, fotoRev]);
  const [itens, setItens] = useState<ItemPos[]>([]);
  /** datas padrão do Mapa para o escalation (valem para as linhas sem data própria) */
  const [datas, setDatas] = useState<DatasPadrao>({ base: null, gasto: null });
  const datasVista = useMemo(() => datasDaRevisao(datas, fotoRev), [datas, fotoRev]);
  const [projetos, setProjetos] = useState<Projeto[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [ocultas, setOcultas] = useState<Set<string>>(new Set());
  // filtros por coluna (como no Excel), guardados por PX neste navegador
  const [filtros, setFiltrosEstado] = useState<Filtros>({});
  useEffect(() => { setFiltrosEstado(JSON.parse(localStorage.getItem('fcapex:filtros:' + id) || '{}')); }, [id]);
  const setFiltros = useCallback((f: Filtros) => { setFiltrosEstado(f); localStorage.setItem('fcapex:filtros:' + id, JSON.stringify(f)); }, [id]);
  const filtrar = (k: string, f: DefFiltro | null) => { const n = { ...filtros }; if (f) n[k] = f; else delete n[k]; setFiltros(n); };
  const [sel, setSel] = useState<string | null>(null);
  const [ficha, setFicha] = useState<string | null>(null);      // id da linha aberta na ficha (janela com todos os campos)
  const [painel, setPainel] = useState<'dados' | 'colunas' | null>(null);
  const [importar, setImportar] = useState(false);
  const [excluirPq, setExcluirPq] = useState(false);
  const [editandoCab, setEditandoCab] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [perguntar, setPerguntar] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const revAtual = revs.find(r => !r.emitida_em);
  const emitidas = revs.filter(r => r.emitida_em);

  const carregar = useCallback(async () => {
    if (!empresa) return;
    try {
      const [x, r, pj, cl] = await Promise.all([lerPx(id), listarRevisoes(id), listarProjetos(empresa.id), listarClientes(empresa.id)]);
      setPx(x); setRevs(r); setProjetos(pj); setClientes(cl);
      setDatas(await lerDatasDoMapa(id));
      const alvo = (revN !== null ? r.find(v => v.emitida_em && v.numero === revN) : undefined) ?? r.find(v => !v.emitida_em);
      setItens(alvo ? await listarItens(alvo.id) : []);
      setOcultas(new Set(JSON.parse(localStorage.getItem('fcapex:ocultas:' + id) || '[]')));
    } catch (e) { setErro(e instanceof Error ? e.message : String(e)); }
  }, [id, empresa, revN]);
  useEffect(() => { carregar(); }, [carregar]);

  const modelo = useMemo(() => new Set(px?.colunas ?? []), [px]);
  const todas = useMemo(() => colunasCompletas(parametros?.tributos ?? []), [parametros]);
  const colunas = todas.filter(c => c.k === 'seq' || (modelo.has(c.k) && !ocultas.has(c.k)));
  const [largMan, setLargMan] = useState<Record<string, number>>({});
  useEffect(() => { setLargMan(JSON.parse(localStorage.getItem('fcapex:larguras:' + id) || '{}')); }, [id]);
  const res = useMemo(() => {
    const m = new Map<string, Resultado>();
    if (parametros) for (const it of itens) m.set(it.id, calcular(it, parametros, modelo, datasVista));
    return m;
  }, [itens, parametros, modelo, datasVista]);
  const t = useMemo(() => (parametros ? totais(itens, parametros, modelo, datasVista) : null), [itens, parametros, modelo, datasVista]);
  const grupos = useMemo(() => gruposPorTitulo(itens), [itens]);
  const niveis = useMemo(() => niveisTitulos(itens), [itens]);
  const titulos = itens.filter(i => i.titulo);
  /** O título e seus subníveis pela numeração do Item PQ (1.1 inclui 1.1.1, 1.1.1.1…). */
  const ramo = useCallback((id: string) => {
    const t0 = titulos.find(t => t.id === id);
    const pref = t0?.item.replace(/\.$/, '');
    return new Set([id, ...(pref ? titulos.filter(t => t.item.replace(/\.$/, '').startsWith(pref + '.')).map(t => t.id) : [])]);
  }, [titulos]);

  // --------------------------------------------------------------- filtros
  const colsModelo = useMemo(() => todas.filter(c => c.k === 'seq' || modelo.has(c.k)), [todas, modelo]);
  const ctxFiltro = useMemo(() => ({ res, moedas, fretes: parametros?.fretes ?? [], bdis: parametros?.bdis ?? [], cpus: parametros?.cpus ?? [], escalations: parametros?.escalations ?? [] }), [res, moedas, parametros]);
  const passa = useMemo(() => aplicarFiltros(itens, filtros, colsModelo, ctxFiltro), [itens, filtros, colsModelo, ctxFiltro]);
  const visiveis = passa ? itens.filter(i => passa.has(i.id)) : itens;
  const itensVis = visiveis.filter(i => !i.titulo);
  const tf = useMemo(() => (passa && parametros ? totais(itensVis, parametros, modelo, datasVista) : null), [passa, itensVis.length, parametros, modelo, res, datasVista]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Valores de uma coluna para a lista do filtro, considerando os filtros das outras colunas. */
  const valoresPara = (k: string) => () => {
    const outros = { ...filtros }; delete outros[k];
    const p2 = aplicarFiltros(itens, outros, colsModelo, ctxFiltro);
    return valoresDaColuna(colsModelo.find(c => c.k === k)!, p2 ? itens.filter(i => p2.has(i.id)) : itens, ctxFiltro);
  };
  /** Subtotal de cada título: soma dos itens visíveis dentro dele e dos subníveis. */
  const subtotais = useMemo(() => {
    const m = new Map<string, number>();
    const vis = passa;
    for (const ti of titulos) {
      const r = ramo(ti.id);
      m.set(ti.id, itens.reduce((s2, i) => (!i.titulo && (!vis || vis.has(i.id)) && r.has(grupos.get(i.id) ?? '') ? s2 + (res.get(i.id)?.ger || 0) : s2), 0));
    }
    return m;
  }, [itens, passa, res, grupos, ramo]); // eslint-disable-line react-hooks/exhaustive-deps
  const mat = useMemo(() => calcularMaturidade(itens, res), [itens, res]);
  const chkAtivo = filtros.chk?.tipo === 'valores' && filtros.chk.valores.length === 1 ? filtros.chk.valores[0] : null;
  const atalhoCheck = (k: keyof typeof ROT_CHECK) => filtrar('chk', chkAtivo === ROT_CHECK[k] ? null : { tipo: 'valores', valores: [ROT_CHECK[k]] });

  // --------------------------------------------------------------- edição
  // --------------------------------------------------------------- desfazer / refazer (até 3 ações)
  interface Passo { rotulo: string; desfazer: () => Promise<unknown>; refazer: () => Promise<unknown> }
  const [hist, setHist] = useState<{ antes: Passo[]; depois: Passo[] }>({ antes: [], depois: [] });
  const [ocupado, setOcupado] = useState(false);
  const LIMITE_HIST = 3;
  const registrar = (p: Passo) => setHist(h => ({ antes: [...h.antes, p].slice(-LIMITE_HIST), depois: [] }));
  useEffect(() => { setHist({ antes: [], depois: [] }); }, [id, revAtual?.id]);
  async function voltar(dir: 'desfazer' | 'refazer') {
    const pilha = dir === 'desfazer' ? hist.antes : hist.depois;
    const passo = pilha[pilha.length - 1];
    if (!passo || ocupado) return;
    setOcupado(true);
    const okk = await acao(() => passo[dir](), `${dir === 'desfazer' ? 'Desfeito' : 'Refeito'}: ${passo.rotulo}.`);
    setOcupado(false);
    if (!okk) return;
    setHist(h => dir === 'desfazer'
      ? { antes: h.antes.slice(0, -1), depois: [...h.depois, passo].slice(-LIMITE_HIST) }
      : { antes: [...h.antes, passo].slice(-LIMITE_HIST), depois: h.depois.slice(0, -1) });
    if (px) atualizarPx(px.id, {}).catch(() => {});
  }
  // Ctrl+Z / Ctrl+Y (fora dos campos de texto, que têm o próprio desfazer)
  const voltarRef = useRef(voltar); voltarRef.current = voltar;
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const alvo = e.target as HTMLElement;
      if (alvo.closest('input, textarea, select, [contenteditable]')) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); voltarRef.current('desfazer'); }
      else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); voltarRef.current('refazer'); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  const valorTxt = (k: string, v: unknown) => {
    if (['bdi', 'fnac', 'fint', 'tribLigados', 'origem', 'tipo', 'orig', 'moeda', 'cpu', 'esc'].includes(k)) return '';
    if (v === null || v === undefined || v === '') return 'vazio';
    if (typeof v === 'number') return nf(v, Number.isInteger(v) ? 0 : 2);
    const t = String(v); return t.length > 24 ? t.slice(0, 24) + '…' : t;
  };
  /** Grava um campo do item (tela + banco), sem registrar no histórico. */
  async function gravarCampo(itemId: string, k: string, v: unknown) {
    setItens(l => l.map(i => (i.id === itemId ? { ...i, [k]: v } : i)));
    await atualizarItem(itemId, { [k]: v });
  }
  async function salvarCampo(itemId: string, k: string, v: unknown) {
    const antes = itens.find(i => i.id === itemId);
    const velho = antes ? (antes as unknown as Record<string, unknown>)[k] : undefined;
    if (!antes || velho === v) return;
    setItens(l => l.map(i => (i.id === itemId ? { ...i, [k]: v } : i)));
    const okk = await acao(() => atualizarItem(itemId, { [k]: v }));
    if (!okk) { setItens(l => l.map(i => (i.id === itemId ? antes : i))); return; }
    if (px) atualizarPx(px.id, {}).catch(() => {});
    const nome = k === 'titulo' ? (v ? 'Virar título' : 'Virar item') : k === 'tribLigados' ? 'Tributo ligado/desligado' : todas.find(c => c.k === k)?.h ?? k;
    const de = valorTxt(k, velho), para = valorTxt(k, v);
    registrar({
      rotulo: `${nome} da linha ${antes.seq}${k !== 'titulo' && (de || para) ? ` (${de} → ${para})` : ''}`,
      desfazer: () => gravarCampo(itemId, k, velho), refazer: () => gravarCampo(itemId, k, v),
    });
  }

  /** Grava vários campos de uma linha de uma vez (tela + banco), sem registrar no histórico. */
  async function gravarCampos(itemId: string, campos: Partial<ItemPos>) {
    setItens(l => l.map(i => (i.id === itemId ? { ...i, ...campos } : i)));
    await atualizarItem(itemId, campos);
  }
  /** Salva as mudanças da ficha da linha numa só gravação; uma ação no desfazer. */
  async function salvarFicha(itemId: string, campos: Partial<ItemPos>, rotulo?: string, aviso?: string): Promise<boolean> {
    const antes = itens.find(i => i.id === itemId);
    const chaves = Object.keys(campos);
    if (!antes || !chaves.length) return false;
    const velho: Record<string, unknown> = {};
    for (const k of chaves) velho[k] = (antes as unknown as Record<string, unknown>)[k];
    setItens(l => l.map(i => (i.id === itemId ? { ...i, ...campos } : i)));
    const okk = await acao(() => atualizarItem(itemId, campos), aviso ?? `Linha ${antes.seq} salva.`);
    if (!okk) { setItens(l => l.map(i => (i.id === itemId ? antes : i))); return false; }
    if (px) atualizarPx(px.id, {}).catch(() => {});
    registrar({
      rotulo: rotulo ?? `Editar a linha ${antes.seq} na ficha (${plural(chaves.length, 'campo', 'campos')})`,
      desfazer: () => gravarCampos(itemId, velho as Partial<ItemPos>), refazer: () => gravarCampos(itemId, campos),
    });
    return true;
  }

  /** Liga a linha a uma CPU (preço, origem "CPU" e moeda numa só gravação) ou tira o vínculo (o preço fica como está). */
  async function vincularCpu(itemId: string, cpuId: string | null) {
    const it = itens.find(i => i.id === itemId);
    if (!it || !parametros) return;
    if (!cpuId) { await salvarFicha(itemId, { cpu: null }, `Tirar a CPU da linha ${it.seq}`, `CPU tirada da linha ${it.seq}: o preço ficou como estava.`); return; }
    const cpu = (parametros.cpus ?? []).find(c => c.id === cpuId);
    if (!cpu) return;
    const moeda = it.moeda || 'BRL';
    const res = calcularCpu(cpu, parametros.cambio);
    const preco = precoNaMoeda(res.total, moeda, parametros.cambio);
    if (preco === null) { avisar(res.total === null ? `A CPU "${cpu.nome}" está incompleta: ${res.problemas[0] ?? 'revise os insumos'}.` : `A moeda ${moeda} não tem câmbio cadastrado.`); return; }
    await salvarFicha(itemId, { cpu: cpuId, preco, origem: 'cpu', moeda }, `Usar a CPU "${cpu.nome}" na linha ${it.seq}`, `Linha ${it.seq}: preço vindo da CPU "${cpu.nome}".`);
  }
  /** Atualiza o preço das linhas ligadas a CPU que mudou (uma ação no desfazer). */
  async function atualizarPrecosCpu(lista: { id: string; de: number | null; para: number }[]) {
    setPerguntar(null);
    if (!lista.length) return;
    const okk = await acao(() => gravarPrecosDeCpu(lista), `${plural(lista.length, 'preço atualizado', 'preços atualizados')} pelas CPUs.`);
    if (!okk) return;
    const novo = new Map(lista.map(m => [m.id, m.para]));
    setItens(l => l.map(i => (novo.has(i.id) ? { ...i, preco: novo.get(i.id)! } : i)));
    if (px) atualizarPx(px.id, {}).catch(() => {});
    registrar({
      rotulo: `Atualizar preços das CPUs (${plural(lista.length, 'linha', 'linhas')})`,
      desfazer: async () => { await Promise.all(lista.map(m => gravarCampos(m.id, { preco: m.de }))); },
      refazer: async () => { await Promise.all(lista.map(m => gravarCampos(m.id, { preco: m.para }))); },
    });
  }

  const porPosicao = (l: ItemPos[]) => [...l].sort((a, b) => a.posicao - b.posicao);
  /** Recoloca itens (mesmo id e posição) na tela e no banco. */
  async function reporItens(lista: ItemPos[]) {
    if (!empresa || !revAtual) return;
    await inserirItens(empresa.id, revAtual.id, lista);
    const ids = new Set(lista.map(i => i.id));
    setItens(l => porPosicao([...l.filter(i => !ids.has(i.id)), ...lista]));
  }
  async function tirarItens(ids: string[]) {
    await excluirItens(ids);
    const s2 = new Set(ids);
    setItens(l => l.filter(i => !s2.has(i.id)));
  }

  async function inserirItem() {
    if (!empresa || !revAtual) return;
    const cheio = motivoSemLinha(plano, itens.length);          // limite de linhas do plano: avisa antes de tentar gravar
    if (cheio) { await acao(async () => { throw new Error(cheio); }); return; }
    const idx = sel ? itens.findIndex(i => i.id === sel) : itens.length - 1;
    const a = itens[idx]?.posicao ?? 0, b = itens[idx + 1]?.posicao;
    const novo: ItemPos = { ...itemVazio(crypto.randomUUID(), Math.max(0, ...itens.map(i => i.seq)) + 1), posicao: b === undefined ? a + 1 : (a + b) / 2 };
    if (await acao(() => inserirItens(empresa.id, revAtual.id, [novo]))) {
      setItens(l => [...l.slice(0, idx + 1), novo, ...l.slice(idx + 1)]); setSel(novo.id);
      registrar({ rotulo: `Inserir item (linha ${novo.seq})`, desfazer: () => tirarItens([novo.id]), refazer: () => reporItens([novo]) });
    }
  }

  async function apagarItem(itemId: string) {
    setPerguntar(null);
    const copia = itens.find(i => i.id === itemId);
    if (!copia) return;
    if (await acao(() => excluirItem(itemId))) {
      setItens(l => l.filter(i => i.id !== itemId));
      registrar({ rotulo: `Excluir a linha ${copia.seq}`, desfazer: () => reporItens([copia]), refazer: () => tirarItens([itemId]) });
    }
  }

  /** Depois de importar PQ: registra para poder desfazer (acrescentar: tira as novas; substituir: volta as anteriores). */
  function importado(novos: ItemPos[], anteriores: ItemPos[] | null) {
    setImportar(false);
    carregar();
    registrar({
      rotulo: `Importar PQ (${plural(novos.length, 'linha', 'linhas')})`,
      desfazer: async () => { await tirarItens(novos.map(i => i.id)); if (anteriores?.length) await reporItens(anteriores); },
      refazer: async () => { if (anteriores?.length) await tirarItens(anteriores.map(i => i.id)); await reporItens(novos); },
    });
  }

  /** Exclui de uma vez as linhas das PQs escolhidas (e os títulos que ficaram vazios). Uma ação no desfazer. */
  async function excluirPqs(docs: string[], ids: string[]) {
    const copias = itens.filter(i => ids.includes(i.id));
    if (await acao(() => tirarItens(ids), `${plural(docs.length, 'PQ excluída', 'PQs excluídas')} (${plural(copias.length, 'linha', 'linhas')}).`)) {
      setExcluirPq(false);
      if (px) atualizarPx(px.id, {}).catch(() => {});
      registrar({ rotulo: `Excluir PQ ${docs.join(', ')} (${plural(copias.length, 'linha', 'linhas')})`, desfazer: () => reporItens(copias), refazer: () => tirarItens(ids) });
    }
  }

  async function emitir() {
    if (!px || !t) return;
    setPerguntar(null);
    if (await acao(() => emitirRevisao(px.id, t.ger, datas.cronograma ? datas.gastoPorArea : undefined), `Rev ${revAtual?.numero} emitida. A edição continua na Rev ${(revAtual?.numero ?? 0) + 1}.`)) carregar();
  }

  /** Insere ou exclui uma coluna desta PX (para todos). Os valores dos itens ficam guardados. */
  async function gravarColunas(lista: string[]) {
    if (!px) return;
    setPx(x => (x ? { ...x, colunas: lista } : x));
    await atualizarPx(px.id, { colunas: lista });
  }
  async function mudarColuna(k: string, incluir: boolean) {
    if (!px) return;
    const nova = todas.map(c => c.k).filter(c => (c === k ? incluir : modelo.has(c)) || OBRIGATORIAS.includes(c));
    const antes = px;
    setPx({ ...px, colunas: nova });
    if (!(await acao(() => atualizarPx(px.id, { colunas: nova }), incluir ? 'Coluna inserida.' : 'Coluna excluída.'))) { setPx(antes); return; }
    const nome = todas.find(c => c.k === k)?.h ?? k;
    registrar({ rotulo: `${incluir ? 'Inserir' : 'Excluir'} a coluna ${nome}`, desfazer: () => gravarColunas(antes.colunas), refazer: () => gravarColunas(nova) });
  }

  async function exportar() {
    if (!px || !parametros || !empresa || !podeBaixar) return;
    setExportando(true);
    await acao(async () => {
      const projeto = projetos.find(p => p.id === px.projeto_id);
      await baixarMapa({
        empresa: empresa.nome, cliente: clientes.find(c => c.id === projeto?.cliente_id), projeto, px,
        revisao: revVista?.numero ?? revAtual?.numero ?? 0, emEdicao: !revVista && !!revAtual, itens, parametros, moedas, datas: datasVista,
      });
    }, 'Planilha exportada.');
    setExportando(false);
  }

  function ocultar(k: string, sim: boolean) {
    const s = new Set(ocultas); if (sim) s.add(k); else s.delete(k);
    setOcultas(s); localStorage.setItem('fcapex:ocultas:' + id, JSON.stringify([...s]));
  }

  const chaveColunas = colunas.map(c => c.k).join('|');
  const larguraAuto = useMemo(() => largurasAutomaticas(colunas, { itens, res, moedas, fretes: parametros?.fretes ?? [], bdis: parametros?.bdis ?? [], cpus: parametros?.cpus ?? [], escalations: parametros?.escalations ?? [] }),
    [chaveColunas, itens, res, moedas, parametros]); // eslint-disable-line react-hooks/exhaustive-deps
  const largura = (k: string) => largMan[k] ?? larguraAuto[k] ?? 120;
  function redimensionar(e: React.PointerEvent, k: string) {
    e.preventDefault(); e.stopPropagation();
    const x0 = e.clientX, w0 = largura(k);
    let atual = w0;
    const mover = (ev: PointerEvent) => { atual = Math.max(40, Math.round(w0 + ev.clientX - x0)); setLargMan(m => ({ ...m, [k]: atual })); };
    const soltar = () => {
      window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar);
      setLargMan(m => { const n = { ...m, [k]: atual }; localStorage.setItem('fcapex:larguras:' + id, JSON.stringify(n)); return n; });
    };
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', soltar);
  }
  function larguraAutomatica(k: string) {
    setLargMan(m => { const n = { ...m }; delete n[k]; localStorage.setItem('fcapex:larguras:' + id, JSON.stringify(n)); return n; });
  }
  if (erro) return <div className="banner">Não foi possível abrir o Mapa: {erro}</div>;
  if (!px || !parametros || !t) return <p className="note">Carregando…</p>;
  const editavel = podeEditar && !!revAtual && !revVista;
  const cpus = parametros.cpus ?? [];
  const cpusDesatualizadas = editavel && cpus.length ? precosDesatualizados(itens.filter(i => !i.titulo), cpus, parametros.cambio) : [];
  // revisão emitida antes de o sistema congelar câmbio, tributos e fretes: vale o cadastro de hoje, e o total pode divergir do emitido
  const divergente = !!revVista && !fotoRev && totalDivergente(revVista.total, t.ger);
  const usd = parametros.cambio.USD;
  const projeto = projetos.find(p => p.id === px.projeto_id);
  const cliente = clientes.find(c => c.id === projeto?.cliente_id);

  return (
    <div id="pxEdit">
      <header className="px-cab">
        <button className="voltar" title="Voltar ao CapEx do projeto" aria-label="Voltar ao CapEx do projeto" onClick={() => ir(projeto ? `/projeto/${projeto.id}/capex` : '/')}>
          <svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
        <div className="px-cab-txt">
          <nav className="trilha" aria-label="Trilha">
            <Link to="/">Projetos</Link>
            {cliente && <><span className="sep">›</span><Link to={`/?cliente=${cliente.id}`}>{cliente.nome}</Link></>}
            {projeto && <><span className="sep">›</span><Link to={`/projeto/${projeto.id}`}>{projeto.nome}</Link><span className="sep">›</span><Link to={`/projeto/${projeto.id}/capex`} className="atual">CapEx</Link></>}
          </nav>
          {editandoCab ? (
            <RenomearPx px={px} onCancelar={() => setEditandoCab(false)} onSalvo={() => { setEditandoCab(false); carregar(); }} />
          ) : (
          <div className="px-cab-linha">
            <h1>{px.nome}</h1><AjudaLink de="mapa" />
            {podeEditar && (
              <button className="lapis" title="Corrigir código e nome" aria-label="Corrigir código e nome" onClick={() => setEditandoCab(true)}>
                <svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" /></svg>
              </button>
            )}
            <span className="chip codigo" title="Código do Mapa">{px.codigo}
              <button aria-label="Copiar código" title="Copiar código"
                onClick={() => navigator.clipboard?.writeText(px.codigo).then(() => avisar('Código copiado.'), () => avisar('Não foi possível copiar.'))}>
                <svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg>
              </button>
            </span>
            <span className="chip rev"><i />Rev {revVista?.numero ?? revAtual?.numero ?? '—'}{revVista ? ' · emitida' : revAtual ? ' · em edição' : ''}</span>
            <span className="chip">{px.modelo_nome}</span>
          </div>
          )}
        </div>
        <div className="px-cab-data">Atualizada em<b>{dataHora(px.atualizado_em)}</b></div>
      </header>
      {revVista && (
        <div className="aviso-leitura" role="status">
          <div className="row">
            <span><b>Você está vendo a Rev {revVista.numero}</b>, emitida em {dataHora(revVista.emitida_em!)}. Somente leitura.</span>
            <span className="spacer" />
            <button className="btn small" onClick={() => ir(`/px/${px.id}/comparar?de=${revVista.numero}`)}>Comparar com a atual</button>
            {revAtual && <button className="btn small primary" onClick={() => setSp({})}>Voltar para a Rev {revAtual.numero} (em edição)</button>}
          </div>
          {divergente && (
            <span className="note">O câmbio, os tributos ou os fretes mudaram desde a emissão. Esta revisão foi emitida antes de o sistema congelar esses valores, então ela é recalculada com os de hoje: o total é <b>{brl(t.ger)}</b>; o total emitido foi <b>{brl(revVista.total ?? 0)}</b>.</span>
          )}
          {fotoRev && (
            <span className="note">Câmbio, tributos e fretes congelados na emissão{usd ? <> (dólar a <b>R$ {nf(usd, 4)}</b>)</> : ''}: mudanças posteriores nos parâmetros não alteram esta revisão.</span>
          )}
        </div>
      )}
      <div className="kpis">
        <div className="kpi moldura brl" title="Com BDI, tributos e provisão, convertido para R$"><small>Total Geral Bruto (R$)</small><b>{brlCurto(t.ger)}</b></div>
        <div className="kpi moldura brl" title="Somente quantidade × preço unitário, convertido para R$"><small>Total Geral Líquido (R$)</small><b>{brlCurto(t.liq)}</b></div>
        <div className="kpi moldura usd" title={usd ? `Total Geral Bruto ÷ câmbio do dólar (R$ ${nf(usd, 4)})` : 'Cadastre o câmbio do dólar em Parâmetros'}>
          <small>Total Geral Bruto (US$)</small><b>{usd ? usdCurto(t.ger / usd) : '—'}</b></div>
        <div className="kpi moldura usd" title={usd ? `Total Geral Líquido ÷ câmbio do dólar (R$ ${nf(usd, 4)})` : 'Cadastre o câmbio do dólar em Parâmetros'}>
          <small>Total Geral Líquido (US$)</small><b>{usd ? usdCurto(t.liq / usd) : '—'}</b></div>
        {(t.escv !== 0 || t.camv !== 0) && (
          <div className="kpi moldura brl" title={`Total Geral Bruto + escalation de ${brl(t.escv)}${t.camv !== 0 ? ` + efeito cambial de ${brl(t.camv)}` : ''} (reajuste de preços e câmbio previsto até a data do gasto)`}>
            <small>Total com Escalation (R$)</small><b>{brlCurto(t.totesc)}</b></div>
        )}
        <div className="kpi moldura neutro"><small>Itens</small><b>{itens.length - t.tit}</b></div>
        {(() => {
          const ad = aderencia(mat.pct, projeto?.classe);
          return (
            <Link to={`/projeto/${px.projeto_id}/maturidade?px=${px.id}`} className={'kpi moldura maturidade ' + (ad ?? 'sem')} title="Ver a maturidade em detalhe">
              <small>Maturidade · {projeto?.fase || 'fase não informada'}{projeto?.classe ? ` · Classe ${projeto.classe}` : ''}</small>
              <span className="mat-kpi-linha"><b>{mat.pct === null ? '—' : `${pctTxt(mat.pct)} firme`}</b>
                <span className="mat-selo">{ad ? ROTULO_ADERENCIA[ad] : projeto?.classe ? 'sem valores' : 'informe a classe'}</span></span>
            </Link>
          );
        })()}
        <div className="row">
          <button className="pill p-ok" aria-pressed={chkAtivo === ROT_CHECK.OK} title="Filtrar a coluna Check: OK" onClick={() => atalhoCheck('OK')}><i />{t.ok} ok</button>
          <button className="pill p-warn" aria-pressed={chkAtivo === ROT_CHECK.INCOMPLETO} title="Filtrar a coluna Check: Incompleto" onClick={() => atalhoCheck('INCOMPLETO')}><i />{t.inc} incompletas</button>
          <button className="pill p-err" aria-pressed={chkAtivo === ROT_CHECK.ERRO} title="Filtrar a coluna Check: Erro de classificação" onClick={() => atalhoCheck('ERRO')}><i />{t.err} com erro</button>
        </div>
        <span className="spacer" />
        <div className="cambio" aria-label="Câmbio">
          <span className="cambio-rot">Câmbio</span>
          {moedas.filter(m => m.codigo !== 'BRL').map(m => (
            <span key={m.codigo} className={'cambio-moeda' + (m.cambio_brl ? '' : ' sem')}
              title={m.cambio_brl ? `1 ${m.nome} = R$ ${nf(m.cambio_brl, 4)}` : `${m.nome} sem câmbio cadastrado: itens nessa moeda ficam com erro no Check`}>
              <b>{m.simbolo}</b><span className="cod">{m.codigo}</span><span className="val">{m.cambio_brl ? nf(m.cambio_brl, 4) : 'sem câmbio'}</span>
            </span>
          ))}
          {!moedas.some(m => m.codigo !== 'BRL') && <span className="note">só Real (R$)</span>}
          {podeEditar && (
            <Link to={`/projeto/${px.projeto_id}/parametros`} className="cambio-editar" title="Editar câmbio nos Parâmetros do projeto">
              <svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" /></svg>Editar câmbio
            </Link>
          )}
        </div>
      </div>
      {tf && (
        <div className="kpis kpis-filtro" role="region" aria-label="Indicadores das linhas filtradas">
          <span className="kpis-filtro-rot">Filtrado</span>
          {([
            ['Total Geral Bruto (R$)', brlCurto(tf.ger), tf.ger, t.ger, 'brl'],
            ['Total Geral Líquido (R$)', brlCurto(tf.liq), tf.liq, t.liq, 'brl'],
            ['Total Geral Bruto (US$)', usd ? usdCurto(tf.ger / usd) : '—', tf.ger, t.ger, 'usd'],
            ['Total Geral Líquido (US$)', usd ? usdCurto(tf.liq / usd) : '—', tf.liq, t.liq, 'usd'],
            ...(t.escv !== 0 || t.camv !== 0 ? [['Total com Escalation (R$)', brlCurto(tf.totesc), tf.totesc, t.totesc, 'brl'] as const] : []),
          ] as const).map(([rot, txt, v, tot]) => (
            <div key={rot} className="kpi moldura filtro"><small>{rot}</small><b>{txt}</b>
              <span className="kpi-pct">{tot ? `${nf((v / tot) * 100, 1)}% do projeto` : '—'}</span></div>
          ))}
          <div className="kpi moldura filtro neutro"><small>Itens</small><b>{itensVis.length}</b>
            <span className="kpi-pct">de {itens.length - t.tit}</span></div>
          <div className="row kpis-filtro-chk">
            <span className="pill p-ok"><i />{tf.ok} ok</span>
            <span className="pill p-warn"><i />{tf.inc} incompletas</span>
            <span className="pill p-err"><i />{tf.err} com erro</span>
          </div>
        </div>
      )}
      <div className="tools">
        {editavel && <button className="btn" onClick={inserirItem}>Inserir item</button>}
        {editavel && <button className="btn" onClick={() => setImportar(true)}>Importar PQ</button>}
        {editavel && cpusDesatualizadas.length > 0 && (
          <button className="btn cpu-atualizar" onClick={() => setPerguntar('cpus')} title="O preço de algumas linhas não bate mais com a CPU ligada a elas">
            Atualizar preços das CPUs <span className="cpu-qtd">{cpusDesatualizadas.length}</span></button>
        )}
        {editavel && <button className="btn" onClick={() => setExcluirPq(true)} title="Excluir de uma vez as linhas de uma ou mais PQs importadas">Excluir PQ</button>}
        {editavel && (
          <span className="desfazer-grupo">
            <button className="btn icone" aria-label="Desfazer" disabled={!hist.antes.length || ocupado} onClick={() => voltar('desfazer')}
              title={hist.antes.length ? `Desfazer: ${hist.antes[hist.antes.length - 1].rotulo} (Ctrl+Z)` : 'Nada para desfazer'}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></svg>
              {hist.antes.length > 0 && <small>{hist.antes.length}</small>}
            </button>
            <button className="btn icone" aria-label="Refazer" disabled={!hist.depois.length || ocupado} onClick={() => voltar('refazer')}
              title={hist.depois.length ? `Refazer: ${hist.depois[hist.depois.length - 1].rotulo} (Ctrl+Y)` : 'Nada para refazer'}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 14l5-5-5-5" /><path d="M20 9H9a5 5 0 0 0 0 10h3" /></svg>
              {hist.depois.length > 0 && <small>{hist.depois.length}</small>}
            </button>
          </span>
        )}
        <span className="spacer" />
        <button className="btn" aria-pressed={painel === 'colunas'} onClick={() => setPainel(painel === 'colunas' ? null : 'colunas')}>Gerenciar colunas</button>
        <button className="btn" onClick={exportar} disabled={exportando || !podeBaixar} title={podeBaixar ? 'Baixar o Mapa em Excel (.xlsx) com resumo e parâmetros' : 'Empresa congelada: não é possível baixar'}>
          {exportando ? 'Gerando…' : 'Exportar Excel'}</button>
        {editavel && <button className="btn primary" onClick={() => setPerguntar('emitir')}>Emitir nova revisão</button>}
        <button className="btn" aria-pressed={painel === 'dados'} onClick={() => setPainel(painel === 'dados' ? null : 'dados')}>Dados do Mapa</button>
      </div>
      {passa && (
        <div className="filtros-ativos" role="region" aria-label="Filtros ativos">
          <span className="note"><b>Filtros ativos</b></span>
          {Object.entries(filtros).map(([k, f]) => {
            const c = todas.find(x => x.k === k);
            return (
              <span key={k} className={'filtro-chip' + (colsModelo.some(x => x.k === k) ? '' : ' fora')} title={colsModelo.some(x => x.k === k) ? '' : 'Esta coluna não está no Mapa: o filtro não vale'}>
                {c?.h ?? k}: <b>{resumoFiltro(f)}</b>
                <button aria-label={`Tirar filtro de ${c?.h ?? k}`} onClick={() => filtrar(k, null)}>✕</button>
              </span>
            );
          })}
          <button className="linkbtn" onClick={() => setFiltros({})}>Limpar todos os filtros</button>
        </div>
      )}
      {perguntar === 'cpus' && cpusDesatualizadas.length > 0 && (
        <div style={{ padding: '0 20px' }}>
          <Confirmar sim="Atualizar preços" onNao={() => setPerguntar(null)} onSim={() => atualizarPrecosCpu(cpusDesatualizadas)}
            msg={<>{plural(cpusDesatualizadas.length, 'linha tem', 'linhas têm')} a CPU desatualizada. Atualizar o preço delas?
              <ul className="cpu-mudancas">
                {cpusDesatualizadas.slice(0, 6).map(m => {
                  const li = itens.find(i => i.id === m.id)!;
                  return <li key={m.id}>Linha {li.seq}: {m.de === null ? 'sem preço' : nf(m.de, 2)} → <b>{nf(m.para, 2)}</b></li>;
                })}
                {cpusDesatualizadas.length > 6 && <li>… e mais {cpusDesatualizadas.length - 6}</li>}
              </ul></>} />
        </div>
      )}
      {perguntar === 'emitir' && revAtual && (
        <div style={{ padding: '0 20px' }}>
          <Confirmar sim={`Emitir Rev ${revAtual.numero}`} onNao={() => setPerguntar(null)} onSim={emitir}
            msg={<>Emitir a <b>Rev {revAtual.numero}</b> ({plural(itens.length - t.tit, 'item', 'itens')}, total {brl(t.ger)}
              {t.inc + t.err ? `, ${t.inc + t.err} com pendência` : ''})? Ela fica congelada e a edição continua na Rev {revAtual.numero + 1}.</>} />
        </div>
      )}

      <div className="workspace">

        <div className="gridwrap">
          <table className="grid" style={{ tableLayout: 'fixed', width: colunas.reduce((t, c) => t + largura(c.k), 0) + (editavel ? 230 : 0) }}>
            <colgroup>
              {colunas.map(c => <col key={c.k} style={{ width: largura(c.k) }} />)}
              {editavel && <col style={{ width: 230 }} />}
            </colgroup>
            <thead>
              <tr className="g">{agruparCabecalho(colunas, editavel)}</tr>
              <tr className="h">
                {colunas.map(c => (
                  <th key={c.k} className={c.k === 'seq' ? 'sticky c1' : ''}
                    title={(c.t === 'calc' || c.t === 'tax') && c.f ? 'Fórmula: ' + c.f : ''}>
                    {c.h}{(c.t === 'calc' || c.t === 'tax') && <span className="fx">fx</span>}
                    <FiltroColuna c={c} numerica={colunaNumerica(c)} ativo={filtros[c.k]} valores={valoresPara(c.k)} onAplicar={f => filtrar(c.k, f)} />
                    {c.k !== 'seq' && (
                      <span className={'redim' + (largMan[c.k] ? ' manual' : '')} role="separator" aria-orientation="vertical"
                        aria-label={`Ajustar largura de ${c.h}`} title="Arraste para ajustar a largura · duplo clique volta ao automático"
                        onPointerDown={e => redimensionar(e, c.k)} onDoubleClick={() => larguraAutomatica(c.k)} />
                    )}
                  </th>
                ))}
                {editavel && <th />}
              </tr>
            </thead>
            <tbody>
              {visiveis.map(it => {
                const r = res.get(it.id)!;
                return (
                  <tr key={it.id} className={(it.titulo ? `title nv${niveis.get(it.id) ?? 1} ` : '') + (sel === it.id ? 'sel' : '')} onClick={() => setSel(it.id)}
                    onDoubleClick={e => { if (!(e.target as HTMLElement).closest('input, textarea, select, button, a, label')) setFicha(it.id); }}>
                    {colunas.map(c => (
                      <Celula key={c.k} c={c} it={it} r={r} editavel={editavel} onAbrir={() => setFicha(it.id)} fretes={parametros.fretes} bdis={parametros.bdis} cpus={cpus} cambio={parametros.cambio} onCpu={v => vincularCpu(it.id, v)} escalations={parametros.escalations ?? []} datas={datasVista}
                        moedas={moedas.map(m => [m.codigo, `${m.nome} (${m.simbolo})`] as [string, string])}
                        simbolo={moedas.find(m => m.codigo === it.moeda)?.simbolo ?? ''}
                        dica={c.k === 'chk' ? detalheCheck(it, r, parametros, modelo) : undefined}
                        subtotal={it.titulo && c.k === 'ger' ? subtotais.get(it.id) : undefined}
                        onSalvar={v => salvarCampo(it.id, c.t === 'tax' ? 'tribLigados' : c.k, v)} />
                    ))}
                    {editavel && (
                      <td className="rowdel">
                        {perguntar === 'del:' + it.id
                          ? <Confirmar msg="Excluir este item?" sim="Excluir" onSim={() => apagarItem(it.id)} onNao={() => setPerguntar(null)} />
                          : <div className="row-actions">
                              <button className="btn small" title={it.titulo ? 'Voltar a ser item: os valores guardados reaparecem' : 'Transformar em linha de título (agrupador)'}
                                onClick={e => { e.stopPropagation(); salvarCampo(it.id, 'titulo', !it.titulo); }}>{it.titulo ? 'Virar item' : 'Virar título'}</button>
                              <button className="btn small danger" onClick={e => { e.stopPropagation(); setPerguntar('del:' + it.id); }}>Excluir</button>
                            </div>}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!itens.length && <div style={{ padding: 24 }} className="note">Este Mapa ainda não tem itens. Use <b>Importar PQ</b> ou <b>Inserir item</b>.</div>}
          {!!itens.length && passa && !itensVis.length && (
            <div style={{ padding: 24 }} className="note">Nenhum item atende aos filtros. <button className="linkbtn" onClick={() => setFiltros({})}>Limpar todos os filtros</button></div>
          )}
        </div>

        <aside className={'side-panel' + (painel ? ' on' : '')}>
          {painel === 'colunas' && (
            <>
              <div className="panel-head"><h2>Gerenciar colunas</h2><button className="btn small" onClick={() => setPainel(null)}>Fechar</button></div>
              {podeEditar && (
                <>
                  <h3>Colunas deste Mapa</h3>
                  <span className="note">Inserir ou excluir colunas vale para todos que abrem este Mapa. Excluir não apaga os valores: ao inserir de novo, eles voltam.</span>
                  {[...new Set(todas.map(c => c.g))].map(g => (
                    <div className="group-box" key={'px-' + g}><strong>{g}</strong>
                      {todas.filter(c => c.g === g).map(c => {
                        const fixa = OBRIGATORIAS.includes(c.k);
                        return (
                          <label key={c.k}>
                            <input type="checkbox" disabled={fixa} checked={fixa || modelo.has(c.k)} onChange={e => mudarColuna(c.k, e.target.checked)} />
                            {c.h}{fixa && <span className="k">sempre</span>}
                          </label>
                        );
                      })}
                    </div>
                  ))}
                  <h3>Ocultar só na minha tela</h3>
                </>
              )}
              <span className="note">Ocultar uma coluna só muda a sua visualização, não o Mapa.</span>
              {[...new Set(todas.filter(c => modelo.has(c.k)).map(c => c.g))].map(g => (
                <div className="group-box" key={g}><strong>{g}</strong>
                  {todas.filter(c => c.g === g && modelo.has(c.k)).map(c => (
                    <label key={c.k}><input type="checkbox" disabled={c.lock} checked={!ocultas.has(c.k)} onChange={e => ocultar(c.k, !e.target.checked)} />{c.h}</label>
                  ))}
                </div>
              ))}
            </>
          )}
          {painel === 'dados' && (
            <DadosPx px={px} projetos={projetos} emitidas={emitidas} revAtual={revAtual} podeEditar={podeEditar}
              datas={datasVista} onDatas={setDatas} onSalvo={carregar} onComparar={i => ir(`/px/${px.id}/comparar?de=${i}`)} vista={revVista?.numero ?? null} onAbrir={i => setSp(i === null ? {} : { rev: String(i) })}
              onExcluir={async () => { if (await acao(() => excluirPx(px.id), `Mapa ${px.codigo} excluído.`)) ir('/'); }} />
          )}
        </aside>
      </div>

      {ficha && (() => {
        const itemFicha = itens.find(i => i.id === ficha);
        return itemFicha ? (
          <FichaItem key={itemFicha.id} it={itemFicha} colunas={todas} modelo={modelo} ocultas={ocultas} parametros={parametros} moedas={moedas}
            datas={datasVista} editavel={editavel} onSalvar={campos => salvarFicha(itemFicha.id, campos)} onFechar={() => setFicha(null)} />
        ) : null;
      })()}
      {excluirPq && editavel && (
        <ExcluirPq itens={itens} res={res} onFechar={() => setExcluirPq(false)} onExcluir={excluirPqs} />
      )}
      {importar && revAtual && empresa && (
        <ImportarPq empresaId={empresa.id} revisaoId={revAtual.id} modelo={modelo} itens={itens} bdis={parametros.bdis}
          onFechar={() => setImportar(false)} onImportado={importado} />
      )}
    </div>
  );
}

function agruparCabecalho(cols: Coluna[], extra: boolean): ReactNode[] {
  const out: ReactNode[] = [];
  for (let i = 0; i < cols.length;) {
    let j = i; while (j < cols.length && cols[j].g === cols[i].g) j++;
    out.push(<th key={i} colSpan={j - i} className={i === 0 ? 'sticky c1' : ''}>{cols[i].g}</th>);
    i = j;
  }
  if (extra) out.push(<th key="x" />);
  return out;
}

// ------------------------------------------------------------------ célula da grade
function Celula({ c, it, r, editavel, moedas, simbolo, dica, onSalvar, onAbrir, fretes, bdis, cpus, cambio, onCpu, escalations, datas, subtotal }: {
  c: Coluna; it: ItemPos; r: Resultado; editavel: boolean; moedas: [string, string][]; simbolo: string; fretes: Frete[]; bdis: Bdi[]; subtotal?: number;
  cpus: Cpu[]; cambio: Record<string, number | null>; onCpu: (id: string | null) => void; escalations: Escalation[]; datas: DatasPadrao;
  dica?: string; onSalvar: (v: unknown) => void; onAbrir: () => void;
}) {
  if (c.k === 'seq') {
    return (
      <td className="sticky c1 mono centro">
        <button className="seq-link" title="Abrir a ficha da linha, com todos os campos (ou dê dois cliques na linha)" aria-label={`Abrir a ficha da linha ${it.seq}`}
          onClick={e => { e.stopPropagation(); onAbrir(); }}>{it.seq}</button>
      </td>
    );
  }
  const centro = CENTRALIZADAS.includes(c.k) ? ' centro' : '';
  // linha de título: só Item PQ e Descrição, sem campo para preencher
  if (it.titulo) {
    if (c.k === 'item' || c.k === 'desc') {
      return editavel
        ? <td className={'in-c' + centro}><Entrada valor={(it as unknown as Record<string, string>)[c.k]} onSalvar={onSalvar} /></td>
        : <td className={'txt' + centro}>{(it as unknown as Record<string, string>)[c.k]}</td>;
    }
    if (subtotal !== undefined) return <td className="calc subtot" title="Subtotal do grupo (itens visíveis)">{nf(subtotal, 2)}</td>;
    return <td />;
  }
  if (c.t === 'tax') {
    const id = idDoTributo(c.k)!;
    const ligado = !!r.ligados[id];
    const manual = it.tribLigados?.[id] !== undefined;
    const v = r.tribs[id];
    const dicaTrib = `${ligado ? 'Ligado' : 'Desligado'} ${manual ? 'manualmente nesta linha' : 'pela regra do tributo'}`;
    return (
      <td className={'calc trib-cel' + (ligado ? '' : ' off')} title={dicaTrib}>
        <label className="trib-lig">
          <input type="checkbox" checked={ligado} disabled={!editavel} aria-label={`${c.h.replace(' (R$)', '')} ligado nesta linha`}
            onChange={e => onSalvar({ ...(it.tribLigados ?? {}), [id]: e.target.checked })} onClick={e => e.stopPropagation()} />
          {manual && <span className="trib-manual" aria-hidden="true">•</span>}
        </label>
        <span>{ligado ? (v === undefined ? '—' : nf(v, 2)) : '0,00'}</span>
      </td>
    );
  }
  if (c.t === 'calc') {
    if (c.k === 'chk') {
      const [cls, txt] = ROTULO_CHK[r.chk];
      return <td className="calc chk" title={dica}><span className={'pill ' + cls}><i />{txt}</span></td>;
    }
    const v = r[c.k as 'base' | 'trib' | 'parc' | 'ger' | 'fnacv' | 'fintv' | 'bdiv' | 'escv' | 'camv' | 'totesc'];
    const semFrete = (c.k === 'fnacv' || c.k === 'fintv' || c.k === 'bdiv' || c.k === 'escv') && v === null && r.base !== null;
    return (
      <td className="calc" title={c.f}>
        {semFrete ? '0,00' : v === null ? '—' : nf(v, 2)}
      </td>
    );
  }
  const valor = (it as unknown as Record<string, unknown>)[c.k];
  if (c.k === 'fnac' || c.k === 'fint') {
    const tipo = c.k === 'fnac' ? 'nacional' : 'internacional';
    const ops = fretes.filter(f => f.tipo === tipo);
    const id = (c.k === 'fnac' ? it.fnac : it.fint) ?? '';
    const atual = ops.find(f => f.id === id);
    const rot = (f: Frete) => `${f.nome}${f.local ? ` · ${f.local}` : ''}`;
    if (!editavel) return <td className="txt">{atual ? rot(atual) : ''}</td>;
    return (
      <td className="in-c">
        <select value={atual ? id : ''} onChange={e => onSalvar(e.target.value || null)} title={atual ? rot(atual) : 'Sem frete'}>
          <option value="">sem frete</option>
          {ops.map(f => <option key={f.id} value={f.id}>{rot(f)}</option>)}
        </select>
      </td>
    );
  }
  if (c.k === 'bdi') {
    const atual = bdis.find(b => b.id === it.bdi);
    if (!editavel) return <td className="txt">{atual ? rotuloBdi(atual) : '-'}</td>;
    return (
      <td className="in-c">
        <select value={atual ? atual.id : ''} onChange={e => onSalvar(e.target.value || null)} title={atual ? rotuloBdi(atual) : 'Sem BDI'} aria-label="BDI da linha">
          <option value="">-</option>
          {bdis.map(b => <option key={b.id} value={b.id}>{rotuloBdi(b)}</option>)}
        </select>
      </td>
    );
  }
  const cpuLigada = it.cpu ? cpus.find(x => x.id === it.cpu) : undefined;
  if (c.k === 'cpu') {
    const st = statusCpuDoItem({ id: it.id, cpu: it.cpu, preco: it.preco, moeda: it.moeda }, cpus, cambio);
    const alerta = st && st.situacao !== 'atual' ? ROTULO_SITUACAO_CPU[st.situacao] : '';
    if (!editavel) return <td className="txt" title={alerta}>{cpuLigada?.nome ?? ''}{alerta && <span className="cpu-alerta" aria-hidden="true"> ⚠</span>}</td>;
    return (
      <td className="in-c cpu-cel">
        <select value={cpuLigada ? cpuLigada.id : ''} onChange={e => onCpu(e.target.value || null)} aria-label="CPU da linha"
          title={alerta || (cpuLigada ? `${cpuLigada.nome}: o preço da linha vem desta CPU` : 'Sem CPU: o preço é digitado')}>
          <option value="">sem CPU</option>
          {cpus.map(x => <option key={x.id} value={x.id}>{x.nome}{x.unidade ? ` (${x.unidade})` : ''}</option>)}
        </select>
        {alerta && <span className={'cpu-alerta' + (st?.situacao === 'desatualizada' ? '' : ' grave')} title={alerta} role="img" aria-label={alerta}>⚠</span>}
      </td>
    );
  }
  if (c.k === 'esc' || c.k === 'dbase' || c.k === 'dgasto') {
    const e = escalationDaLinha(it, escalations, datas, { cpus, cambio });
    const alerta = (it.esc || e.porInsumo) && e.situacao !== 'ok' ? ROTULO_SITUACAO_ESCALATION[e.situacao] : '';
    if (c.k === 'esc') {
      const atual = escalations.find(x => x.id === it.esc);
      const rot = rotuloTaxa;
      if (!editavel) return <td className="txt" title={alerta}>{atual ? rot(atual) : e.porInsumo ? 'por insumo (CPU)' : ''}{alerta && <span className="cpu-alerta" aria-hidden="true"> ⚠</span>}</td>;
      return (
        <td className="in-c cpu-cel">
          <select value={atual ? atual.id : ''} onChange={ev => onSalvar(ev.target.value || null)} aria-label="Taxa de escalation da linha"
            title={alerta || (e.porInsumo ? 'Escalation por insumo da CPU' + (atual ? `; insumos sem taxa usam ${rot(atual)}` : '') : atual ? rot(atual) : 'Sem escalation')}>
            <option value="">{e.porInsumo ? 'por insumo (CPU)' : 'sem escalation'}</option>
            {escalations.map(x => <option key={x.id} value={x.id}>{rot(x)}</option>)}
          </select>
          {alerta && <span className="cpu-alerta grave" title={alerta} role="img" aria-label={alerta}>⚠</span>}
        </td>
      );
    }
    const propria = c.k === 'dbase' ? it.dbase : it.dgasto;
    const padrao = c.k === 'dbase' ? datas.base : e.gasto;
    const doCrono = c.k === 'dgasto' && !propria && e.origemGasto === 'cronograma';
    const br = (d: string) => d.split('-').reverse().join('/');
    const dica = propria ? undefined
      : doCrono ? `Em branco: usa a data do Cronograma para a Área ${it.area} (${br(e.gasto!)})`
      : padrao ? `Em branco: usa a data do Mapa (${br(padrao)})` : 'Em branco: sem data. Informe aqui ou em Dados do Mapa.';
    if (!editavel) return <td className="txt" title={dica}>{propria ? br(propria) : doCrono ? <span className="do-crono">{br(e.gasto!)} (Cronograma)</span> : ''}</td>;
    return (
      <td className={'in-c' + ((it.esc || e.porInsumo) && !propria && !padrao ? ' miss' : '') + (doCrono ? ' do-crono' : '')}>
        <input type="date" className="data-in" value={propria ?? (doCrono ? e.gasto! : '')} title={dica} aria-label={c.h}
          onChange={ev => onSalvar(ev.target.value || null)} />
      </td>
    );
  }
  if (c.k === 'origem') {
    const o = ORIGENS.find(x => x.k === it.origem);
    if (cpuLigada) return <td className="txt" title="A origem é CPU enquanto a linha estiver ligada a uma CPU">{o?.nome ?? 'CPU'}</td>;
    if (!editavel) return <td className="txt">{o?.nome ?? ''}</td>;
    return (
      <td className="in-c">
        <select value={o ? o.k : ''} onChange={e => onSalvar(e.target.value)} title={o?.nome ?? 'Origem do preço não informada'} aria-label="Origem do preço">
          <option value="">escolher</option>
          {ORIGENS.map(x => <option key={x.k} value={x.k}>{x.nome}</option>)}
        </select>
      </td>
    );
  }
  if (c.k === 'tipo' || c.k === 'orig' || c.k === 'moeda') {
    const ops: readonly (readonly [string, string])[] = c.k === 'moeda' ? moedas : OPCOES[c.k];
    const s = String(valor ?? '');
    const invalido = s && !ops.some(([v]) => v === s);
    if (!editavel) return <td className="txt">{s ? (ops.find(([v]) => v === s)?.[1] ?? s) : ''}</td>;
    return (
      <td className="in-c">
        <select value={s} onChange={e => onSalvar(e.target.value)}
          style={{ boxShadow: !s ? 'inset 0 0 0 2px var(--warn)' : invalido ? 'inset 0 0 0 2px var(--err)' : undefined }}>
          <option value="">escolher</option>
          {invalido && <option value={s}>({s}) inválido</option>}
          {ops.map(([v, n]) => <option key={v} value={v}>{c.k === 'moeda' ? n : `(${v}) ${n}`}</option>)}
        </select>
      </td>
    );
  }
  if (c.num) {
    const n = valor as number | null;
    const mostra = n === null ? '' : c.pct ? nf(n * 100, 1) : nf(n, c.dec ?? 2);
    if (!editavel) return <td className="calc" style={{ background: 'transparent' }}>{mostra}{c.pct && n !== null ? '%' : ''}</td>;
    if (c.k === 'preco' && cpuLigada) return <td className="calc cpu-preco" title={`Preço vindo da CPU "${cpuLigada.nome}". Para digitar o preço, tire a CPU da linha.`}>{simbolo && <span>{simbolo} </span>}{mostra}</td>;
    const salvarNum = (s: string) => {
      const x = parseNum(s.replace('%', ''));
      onSalvar(Number.isNaN(x) ? null : c.pct ? x / 100 : x);
    };
    return (
      <td className={'in-c' + (c.req && n === null ? ' miss' : '')}>
        {c.k === 'preco'
          ? <div className="cur">{simbolo && <span>{simbolo}</span>}<Entrada num valor={mostra} onSalvar={salvarNum} /></div>
          : <Entrada num valor={mostra} onSalvar={salvarNum} />}
      </td>
    );
  }
  if (!editavel) return <td className={'txt' + centro}>{String(valor ?? '')}</td>;
  return (
    <td className={'in-c' + centro + (c.req && !valor ? ' miss' : '')} title={c.k === 'desc' ? String(valor) : undefined}>
      <Entrada valor={String(valor ?? '')} onSalvar={onSalvar} />
    </td>
  );
}

/** "BDI Obras Civis (22,35%)" */
export const rotuloBdi = (b: Bdi) => `${b.nome} (${nf(bdiFinal(b) * 100, 2)}%)`;

/** Campo que salva ao sair (blur) ou com Enter; Esc desfaz. */
function Entrada({ valor, num, onSalvar }: { valor: string; num?: boolean; onSalvar: (v: string) => void }) {
  const [v, setV] = useState(valor);
  useEffect(() => setV(valor), [valor]);
  const ref = useRef<HTMLTextAreaElement>(null);
  // texto: quebra linha e a altura acompanha o conteúdo (nada fica cortado)
  useLayoutEffect(() => {
    const t = ref.current; if (!t) return;
    const ajustar = () => { t.style.height = '0px'; t.style.height = Math.max(33, t.scrollHeight) + 'px'; };
    ajustar();
    const ro = new ResizeObserver(ajustar); ro.observe(t);
    return () => ro.disconnect();
  }, [v]);
  const teclas = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLElement).blur(); }
    if (e.key === 'Escape') { setV(valor); (e.target as HTMLElement).blur(); }
  };
  if (num) return <input className="numi" value={v} onChange={e => setV(e.target.value)} onBlur={() => { if (v !== valor) onSalvar(v.trim()); }} onKeyDown={teclas} />;
  return <textarea ref={ref} rows={1} value={v} onChange={e => setV(e.target.value.replace(/\n/g, ' '))}
    onBlur={() => { if (v !== valor) onSalvar(v.trim()); }} onKeyDown={teclas} />;
}

// ------------------------------------------------------------------ painel Dados da PX
function DadosPx({ px, projetos, emitidas, revAtual, podeEditar, datas, onDatas, onSalvo, onComparar, vista, onAbrir, onExcluir }: {
  px: Px; projetos: Projeto[]; emitidas: Revisao[]; revAtual?: Revisao; podeEditar: boolean; datas: DatasPadrao; onDatas: (d: DatasPadrao) => void;
  onSalvo: () => void; onComparar: (i: number) => void; vista: number | null; onAbrir: (i: number | null) => void; onExcluir: () => void;
}) {
  const acao = useAcao();
  const { podeEditarProjeto } = useSessao();
  const [nome, setNome] = useState(px.nome);
  const [codigo, setCodigo] = useState(px.codigo);
  const [obs, setObs] = useState(px.observacoes);
  const [proj, setProj] = useState(px.projeto_id);
  const [apagar, setApagar] = useState(false);
  useEffect(() => { setNome(px.nome); setCodigo(px.codigo); setObs(px.observacoes); setProj(px.projeto_id); }, [px]);
  const mudou = nome !== px.nome || codigo !== px.codigo || obs !== px.observacoes || proj !== px.projeto_id;

  return (
    <>
      <div className="panel-head"><h2>Dados do Mapa</h2></div>
      <label className="fld">Código<input className="in mono" value={codigo} disabled={!podeEditar} onChange={e => setCodigo(e.target.value)} /></label>
      <label className="fld">Nome<input className="in" value={nome} disabled={!podeEditar} onChange={e => setNome(e.target.value)} /></label>
      <label className="fld">Projeto
        <select value={proj} disabled={!podeEditar} onChange={e => setProj(e.target.value)}>
          {projetos.filter(p => p.id === px.projeto_id || podeEditarProjeto(p.id)).map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
      </label>
      <label className="fld">Modelo<input className="in" value={`${px.modelo_nome} (${px.colunas.length} colunas)`} disabled /></label>
      <label className="fld">Observações<textarea className="in" value={obs} disabled={!podeEditar} onChange={e => setObs(e.target.value)} /></label>
      {podeEditar && <button className="btn primary" disabled={!mudou || !nome.trim() || !codigo.trim()}
        onClick={async () => { if (await acao(() => atualizarPx(px.id, { nome: nome.trim(), codigo: codigo.trim(), observacoes: obs, projeto_id: proj }), 'Dados salvos.')) onSalvo(); }}>Salvar</button>}
      <div className="group-box stack" style={{ gap: 8 }}>
        <strong>Escalation: datas padrão</strong>
        <span className="note">Valem para as linhas que não têm data própria (colunas Data-base do preço e Data do gasto).</span>
        <label className="fld">Data-base dos preços
          <input type="date" className="in" disabled={!podeEditar} value={datas.base ?? ''} aria-label="Data-base padrão do Mapa"
            onChange={async e => { const d = { ...datas, base: e.target.value || null }; if (await acao(() => gravarDatasDoMapa(px.id, d), 'Data-base salva.')) onDatas(d); }} /></label>
        <label className="fld">Data prevista do gasto
          <input type="date" className="in" disabled={!podeEditar} value={datas.gasto ?? ''} aria-label="Data do gasto padrão do Mapa"
            onChange={async e => { const d = { ...datas, gasto: e.target.value || null }; if (await acao(() => gravarDatasDoMapa(px.id, d), 'Data do gasto salva.')) onDatas(d); }} /></label>
        {datas.cronograma !== undefined && <>
          <label className="fld">Data do gasto pelo Cronograma
            <select className="in" disabled={!podeEditar} value={datas.cronograma ?? ''} aria-label="Data do gasto pelo Cronograma"
              onChange={async e => {
                const d = { ...datas, cronograma: (e.target.value || null) as PontoGasto | null };
                if (await acao(() => gravarDatasDoMapa(px.id, d), 'Opção do Cronograma salva.')) onDatas(await lerDatasDoMapa(px.id));
              }}>
              <option value="">Não usar</option>
              <option value="inicio">Início da atividade</option>
              <option value="meio">Meio da atividade</option>
              <option value="fim">Fim da atividade</option>
            </select></label>
          {datas.cronograma
            ? <span className="note" data-testid="cronograma-areas">{Object.keys(datas.gastoPorArea ?? {}).length
              ? `${plural(Object.keys(datas.gastoPorArea ?? {}).length, 'Área tem', 'Áreas têm')} data vinda do Cronograma. A data da linha (se houver) continua valendo antes; a data acima vale para as Áreas sem atividade.`
              : 'Nenhuma Área encontrada: no Cronograma, crie atividades com custo "Ligado a um Mapa" informando a Área, e defina a data de partida do projeto.'}</span>
            : <span className="note">Cada linha herda a data da atividade do Cronograma ligada à sua Área (início, meio ou fim). Ao emitir a revisão, as datas ficam congeladas.</span>}
        </>}
      </div>
      <div className="group-box stack" style={{ gap: 8 }}>
        <strong>Revisões</strong>
        {emitidas.map(r => (
          <div className="row" key={r.id}>
            <span className="mono">Rev {r.numero}</span>
            <span className="note">{dataHora(r.emitida_em!)} · {r.total !== null ? brlCurto(r.total) : '—'}</span>
            {vista === r.numero && <span className="pill p-info">aberta</span>}
            <span className="spacer" />
            {vista !== r.numero && <button className="btn small" onClick={() => onAbrir(r.numero)}>Abrir</button>}
            <button className="btn small" onClick={() => onComparar(r.numero)}>Comparar com a atual</button>
          </div>
        ))}
        {!emitidas.length && <span className="note">Nenhuma revisão emitida ainda.</span>}
        {revAtual && <div className="row"><span className="mono">Rev {revAtual.numero}</span><span className="pill p-info">em edição</span>
          {vista !== null && <><span className="spacer" /><button className="btn small" onClick={() => onAbrir(null)}>Abrir</button></>}</div>}
      </div>
      {podeEditar && (apagar
        ? <Confirmar msg={<>Excluir o Mapa <b>{px.codigo}</b> e todas as revisões dele?</>} sim="Excluir Mapa" onSim={onExcluir} onNao={() => setApagar(false)} />
        : <button className="btn danger" onClick={() => setApagar(true)}>Excluir Mapa</button>)}
    </>
  );
}
