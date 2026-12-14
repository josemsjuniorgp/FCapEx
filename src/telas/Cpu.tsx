import { useCallback, useEffect, useState } from 'react';
import { useSessao } from '../app/Sessao';
import { brl, Confirmar, nf, plural, useAcao } from '../app/ui';
import { excluirCpu, gravarCpu, usoDasCpus } from '../dados/api';
import { calcularCpu, nomeTipoInsumo, TIPOS_INSUMO, type Cpu, type CpuInsumo, type TipoInsumo } from '../dominio/cpu';
import { rotuloTaxa, type Escalation } from '../dominio/escalation';
import { parseNum } from '../dominio/normalizacao';

/** Rascunho de um insumo: números como texto digitado ("1,5"). */
interface InsRasc { id: string; tipo: TipoInsumo; descricao: string; unidade: string; coef: string; preco: string; moeda: string; perda: string; fonte: string; esc?: string }
interface Rascunho { id?: string; nome: string; unidade: string; observacao: string; insumos: InsRasc[] }

const txt = (n: number | null, min = 0) => (n === null ? '' : n.toLocaleString('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: 6 }));
const insumoVazio = (): InsRasc => ({ id: crypto.randomUUID(), tipo: 'material', descricao: '', unidade: '', coef: '', preco: '', moeda: 'BRL', perda: '', fonte: '' });
const doInsumo = (i: CpuInsumo): InsRasc => ({
  id: i.id, tipo: i.tipo, descricao: i.descricao, unidade: i.unidade, coef: txt(i.coef), preco: txt(i.preco, 2), moeda: i.moeda,
  perda: i.perda ? txt(i.perda * 100) : '', fonte: i.fonte,
  ...(i.esc === undefined ? {} : { esc: i.esc ?? '' }),   // indefinido = banco sem a atualização do escalation por insumo
});
const doCpu = (c: Cpu): Rascunho => ({ id: c.id, nome: c.nome, unidade: c.unidade, observacao: c.observacao, insumos: c.insumos.map(doInsumo) });
const VAZIO = (): Rascunho => ({ nome: '', unidade: '', observacao: '', insumos: [insumoVazio()] });

/** Número digitado: vazio = nulo; texto inválido ou negativo = undefined. */
function lerNum(s: string): number | null | undefined {
  if (!s.trim()) return null;
  const n = parseNum(s.replace('%', ''));
  return Number.isNaN(n) || n < 0 ? undefined : n;
}

/** Converte o rascunho em CPU; devolve a mensagem do primeiro problema de digitação, se houver. */
export function paraCpu(r: Rascunho): { cpu?: Omit<Cpu, 'id'>; erro?: string } {
  if (!r.nome.trim()) return { erro: 'Dê um nome à CPU.' };
  const insumos: CpuInsumo[] = [];
  for (const [n, i] of r.insumos.entries()) {
    const coef = lerNum(i.coef), preco = lerNum(i.preco), perda = lerNum(i.perda);
    const nome = i.descricao.trim() || `insumo ${n + 1}`;
    if (coef === undefined) return { erro: `${nome}: coeficiente inválido.` };
    if (preco === undefined) return { erro: `${nome}: preço inválido.` };
    if (perda === undefined || (perda ?? 0) >= 1000) return { erro: `${nome}: perda inválida (use um percentual, como 5).` };
    insumos.push({ id: i.id, ordem: n, tipo: i.tipo, descricao: i.descricao, unidade: i.unidade, coef, preco, moeda: i.moeda, perda: (perda ?? 0) / 100, fonte: i.fonte, ...(i.esc === undefined ? {} : { esc: i.esc || null }) });
  }
  return { cpu: { nome: r.nome.trim(), unidade: r.unidade, observacao: r.observacao, insumos } };
}

/** Página CPU: composições de preços unitários da empresa (padrão) ou do projeto. */
export function PaginaCpu({ projetoId = null }: { projetoId?: string | null }) {
  const { empresa, parametrosDe, podeEditarProjeto, adminEdita: ehAdmin, recarregarParametros } = useSessao();
  const par = parametrosDe(projetoId);
  const podeEditar = projetoId ? podeEditarProjeto(projetoId) : ehAdmin;
  const acao = useAcao();
  const [novo, setNovo] = useState<Rascunho | null>(null);
  const [uso, setUso] = useState<Record<string, number>>({});
  const carregarUso = useCallback(() => { if (empresa && projetoId) usoDasCpus(empresa.id).then(setUso).catch(() => {}); }, [empresa, projetoId]);
  useEffect(() => { carregarUso(); }, [carregarUso, par]);
  if (!empresa || !par) return <p className="note">Carregando…</p>;
  const cpus = par.p.cpus ?? [], cambio = par.p.cambio, moedas = par.moedas.map(m => m.codigo), taxas = par.p.escalations ?? [];

  async function salvar(r: Rascunho, msg: string): Promise<boolean> {
    const { cpu, erro } = paraCpu(r);
    if (!cpu) { await acao(async () => { throw new Error(erro); }); return false; }
    const okk = await acao(() => gravarCpu(empresa!.id, projetoId, { ...cpu, id: r.id }), msg);
    if (okk) await recarregarParametros();
    return okk;
  }
  async function duplicar(c: Cpu) {
    let nome = `${c.nome} (cópia)`;
    for (let i = 2; cpus.some(x => x.nome === nome); i++) nome = `${c.nome} (cópia ${i})`;
    const copia = { nome, unidade: c.unidade, observacao: c.observacao, insumos: c.insumos.map(i => ({ ...i, id: crypto.randomUUID() })) };
    if (await acao(() => gravarCpu(empresa!.id, projetoId, copia), `${nome} criada.`)) await recarregarParametros();
  }
  async function excluir(c: Cpu) {
    if (await acao(() => excluirCpu(c.id), `${c.nome} excluída.`)) await recarregarParametros();
  }

  return (
    <div className="stack pag-padrao" style={{ maxWidth: 1180 }}>
      <div className="row">
        <h1>CPU — Composição de preços unitários</h1>
        <span className="spacer" />
        {podeEditar && !novo && <button className="btn primary" onClick={() => setNovo(VAZIO())}>Nova CPU</button>}
      </div>
      <p className="note bdi-intro">
        Quando você não tem um preço confiável, monte o preço com a sua experiência e as suas cotações: liste os <b>insumos</b> (material,
        mão de obra, equipamento…), o <b>coeficiente</b> de cada um por unidade da CPU, o preço, a moeda e a perda. O total é calculado em R$ pelo câmbio
        {projetoId ? ' do projeto' : ' dos padrões'}. Depois, na linha do Mapa, escolha a CPU na coluna <b>CPU</b>: o preço unitário vem dela e a origem
        do preço passa a ser <b>CPU</b> (preço não firme, na maturidade).
        <br /><span className="bdi-formula">Custo do insumo = coeficiente × preço × câmbio da moeda × (1 + perda) · CPU = soma dos insumos</span>
      </p>
      {!podeEditar && <div className="banner">{projetoId ? 'Só quem edita o projeto altera as CPUs.' : 'Só o Administrador altera as CPUs do padrão da empresa.'} Você pode consultar.</div>}

      <div className="cpu-lista">
        {novo && (
          <CartaoCpu r={novo} editavel novo moedas={moedas} cambio={cambio} taxas={taxas} onMudar={setNovo} onCancelar={() => setNovo(null)}
            onSalvar={async r => { if (await salvar(r, `${r.nome.trim()} criada.`)) setNovo(null); }} />
        )}
        {cpus.map(c => (
          <CartaoSalvo key={c.id + JSON.stringify(c)} c={c} uso={projetoId ? uso[c.id] ?? 0 : undefined} editavel={podeEditar} moedas={moedas} cambio={cambio} taxas={taxas}
            onSalvar={r => salvar(r, `${r.nome.trim()} salva.`)} onDuplicar={() => duplicar(c)} onExcluir={() => excluir(c)} />
        ))}
        {!cpus.length && !novo && (
          <div className="card bdi-vazio">
            <b>Nenhuma CPU cadastrada.</b>
            <span className="note">{podeEditar ? 'Clique em "Nova CPU" para montar a primeira composição.' : 'Peça a quem edita para cadastrar.'}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function CartaoSalvo({ c, uso, editavel, moedas, cambio, taxas, onSalvar, onDuplicar, onExcluir }: {
  c: Cpu; uso?: number; editavel: boolean; moedas: string[]; cambio: Record<string, number | null>; taxas: Escalation[];
  onSalvar: (r: Rascunho) => Promise<boolean>; onDuplicar: () => void; onExcluir: () => void;
}) {
  const [r, setR] = useState(() => doCpu(c));
  const mudou = JSON.stringify(r) !== JSON.stringify(doCpu(c));
  return <CartaoCpu r={r} editavel={editavel} uso={uso} mudou={mudou} moedas={moedas} cambio={cambio} taxas={taxas} onMudar={setR} onCancelar={() => setR(doCpu(c))}
    onSalvar={onSalvar} onDuplicar={onDuplicar} onExcluir={onExcluir} />;
}

function CartaoCpu({ r, editavel, novo, uso, mudou, moedas, cambio, taxas, onMudar, onSalvar, onCancelar, onDuplicar, onExcluir }: {
  r: Rascunho; editavel: boolean; novo?: boolean; uso?: number; mudou?: boolean; moedas: string[]; cambio: Record<string, number | null>; taxas: Escalation[];
  onMudar: (r: Rascunho) => void; onSalvar: (r: Rascunho) => void; onCancelar: () => void; onDuplicar?: () => void; onExcluir?: () => void;
}) {
  const [apagar, setApagar] = useState(false);
  const { cpu, erro } = paraCpu({ ...r, nome: r.nome || 'x' });
  const res = cpu ? calcularCpu(cpu, cambio) : null;
  const total = res?.total ?? null;
  const setIns = (id: string, campos: Partial<InsRasc>) => onMudar({ ...r, insumos: r.insumos.map(i => (i.id === id ? { ...i, ...campos } : i)) });
  const podeSalvar = !!r.nome.trim() && !!cpu && total !== null;
  const motivo = !r.nome.trim() ? 'Dê um nome à CPU.' : erro ?? res?.problemas[0] ?? '';

  return (
    <section className={'card bdi-card cpu-card' + (novo ? ' novo' : '')} aria-label={novo ? 'Nova CPU' : `CPU ${r.nome}`}>
      <header className="bdi-cab">
        <div className="cpu-cab-campos">
          {editavel
            ? <input className="in bdi-nome" maxLength={80} placeholder="Nome da CPU (ex.: Concreto fck 30 MPa)" aria-label="Nome da CPU" value={r.nome}
                autoFocus={novo} onChange={e => onMudar({ ...r, nome: e.target.value })} />
            : <h2>{r.nome}</h2>}
          <label className="cpu-un">
            <span className="note">Unidade da CPU</span>
            <input className="in" maxLength={20} placeholder="m³" aria-label="Unidade da CPU" value={r.unidade} disabled={!editavel}
              onChange={e => onMudar({ ...r, unidade: e.target.value })} />
          </label>
        </div>
        <div className="bdi-final" title="Preço unitário da CPU, em R$ por unidade">
          <small>Preço da CPU</small><b>{total === null ? '—' : brl(total)}</b>
          {r.unidade.trim() && total !== null && <small>por {r.unidade.trim()}</small>}
        </div>
      </header>

      <div className="cpu-tab-caixa">
        <table className="t cpu-tab">
          <thead>
            <tr><th>Tipo</th><th>Insumo</th><th>Unid</th><th className="num">Coeficiente</th><th className="num">Preço unit.</th><th>Moeda</th>
              <th className="num">Perda (%)</th><th>Fonte do preço</th><th title="Taxa de escalation própria do insumo. Em branco: vale a taxa da linha do Mapa.">Escalation</th><th className="num">Custo (R$)</th><th /></tr>
          </thead>
          <tbody>
            {r.insumos.map((i, n) => {
              const custo = res?.porInsumo[i.id];
              return (
                <tr key={i.id}>
                  <td><select className="in" aria-label={`Tipo do insumo ${n + 1}`} value={i.tipo} disabled={!editavel} onChange={e => setIns(i.id, { tipo: e.target.value as TipoInsumo })}>
                    {TIPOS_INSUMO.map(t => <option key={t.k} value={t.k}>{t.nome}</option>)}</select></td>
                  <td><input className="in" maxLength={120} placeholder="Ex.: Cimento CP-II" aria-label={`Descrição do insumo ${n + 1}`} value={i.descricao} disabled={!editavel}
                    onChange={e => setIns(i.id, { descricao: e.target.value })} /></td>
                  <td><input className="in" maxLength={20} placeholder="sc" aria-label={`Unidade do insumo ${n + 1}`} value={i.unidade} disabled={!editavel}
                    onChange={e => setIns(i.id, { unidade: e.target.value })} /></td>
                  <td><input className="in num" inputMode="decimal" placeholder="0" aria-label={`Coeficiente do insumo ${n + 1}`} value={i.coef} disabled={!editavel}
                    onChange={e => setIns(i.id, { coef: e.target.value })} /></td>
                  <td><input className="in num" inputMode="decimal" placeholder="0,00" aria-label={`Preço do insumo ${n + 1}`} value={i.preco} disabled={!editavel}
                    onChange={e => setIns(i.id, { preco: e.target.value })} /></td>
                  <td><select className="in" aria-label={`Moeda do insumo ${n + 1}`} value={i.moeda} disabled={!editavel} onChange={e => setIns(i.id, { moeda: e.target.value })}>
                    {[...new Set([...moedas, i.moeda])].map(m => <option key={m} value={m}>{m}</option>)}</select></td>
                  <td><input className="in num" inputMode="decimal" placeholder="0" aria-label={`Perda do insumo ${n + 1} (%)`} value={i.perda} disabled={!editavel}
                    onChange={e => setIns(i.id, { perda: e.target.value })} /></td>
                  <td><input className="in" maxLength={120} placeholder="cotação, histórico…" aria-label={`Fonte do preço do insumo ${n + 1}`} value={i.fonte} disabled={!editavel}
                    onChange={e => setIns(i.id, { fonte: e.target.value })} /></td>
                  <td><select className="in" aria-label={`Escalation do insumo ${n + 1}`} value={i.esc ?? ''} disabled={!editavel}
                    title="Taxa de escalation própria deste insumo. Em branco: vale a taxa da linha do Mapa."
                    onChange={e => setIns(i.id, { esc: e.target.value })}>
                    <option value="">da linha</option>
                    {taxas.map(t => <option key={t.id} value={t.id}>{rotuloTaxa(t)}</option>)}
                    {i.esc && !taxas.some(t => t.id === i.esc) && <option value={i.esc}>(taxa excluída)</option>}</select></td>
                  <td className="num cpu-custo">{custo === undefined ? '—' : nf(custo, 2)}</td>
                  <td className="acoes">{editavel && (
                    <button className="linkbtn" aria-label={`Remover o insumo ${n + 1}`} title="Remover insumo"
                      onClick={() => onMudar({ ...r, insumos: r.insumos.filter(x => x.id !== i.id) })}>remover</button>)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {editavel && <div><button className="linkbtn" onClick={() => onMudar({ ...r, insumos: [...r.insumos, insumoVazio()] })}>+ insumo</button></div>}

      {res && res.parcial > 0 && (
        <div className="cpu-resumo note">
          {TIPOS_INSUMO.filter(t => res.porTipo[t.k] > 0).map(t => (
            <span key={t.k}>{nomeTipoInsumo(t.k)} <b>{brl(res.porTipo[t.k])}</b> <small>({nf(res.porTipo[t.k] / res.parcial * 100, 0)}%)</small></span>
          ))}
        </div>
      )}
      <div className="bdi-exemplo note">
        {motivo ? <span className="bdi-erro">{motivo}</span> : (novo || mudou) ? <>Tudo certo: salve para usar esta CPU nas linhas do Mapa.</> : null}
      </div>
      <label className="stack" style={{ gap: 3 }}>
        <span className="note">Observação</span>
        <textarea className="in" rows={2} maxLength={500} aria-label="Observação da CPU" value={r.observacao} disabled={!editavel}
          placeholder="Premissas, produtividade, fonte geral da composição…" onChange={e => onMudar({ ...r, observacao: e.target.value })} />
      </label>

      <footer className="bdi-rodape">
        {!novo && uso !== undefined && <span className="note">{uso ? `Usada em ${plural(uso, 'linha', 'linhas')} de Mapa em edição` : 'Não usada em Mapa em edição'}</span>}
        <span className="spacer" />
        {editavel && (novo || mudou) && <>
          <button className="btn" onClick={onCancelar}>{novo ? 'Cancelar' : 'Desfazer'}</button>
          <button className="btn primary" disabled={!podeSalvar} title={podeSalvar ? undefined : motivo} onClick={() => onSalvar(r)}>{novo ? 'Criar CPU' : 'Salvar'}</button>
        </>}
        {editavel && !novo && !mudou && (apagar
          ? <Confirmar msg={<>Excluir <b>{r.nome}</b>?{uso ? ` As ${uso} linhas que a usam ficam sem vínculo, mas mantêm o preço gravado.` : ''} Revisões já emitidas não mudam.</>}
              sim="Excluir" onNao={() => setApagar(false)} onSim={() => { setApagar(false); onExcluir?.(); }} />
          : <>
              <button className="btn" onClick={onDuplicar}>Duplicar</button>
              <button className="btn danger" onClick={() => setApagar(true)}>Excluir</button>
            </>)}
      </footer>
    </section>
  );
}
