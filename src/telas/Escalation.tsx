import { useCallback, useEffect, useState } from 'react';
import { useSessao } from '../app/Sessao';
import { brl, Confirmar, nf, plural, useAcao } from '../app/ui';
import { excluirEscalation, gravarEscalation, usoDasEscalations } from '../dados/api';
import { erroDasCurvas, fatorDaTaxa, fatorEscalation, lerSerieMensal, temPorAno, temSerie, textoDaSerie, type Escalation } from '../dominio/escalation';
import { parseNum } from '../dominio/normalizacao';

/** Rascunho em edição: taxa como texto digitado ("5,00"); as curvas (taxa por ano e série mensal) também ficam como texto. */
interface LinhaAno { ano: string; taxa: string }
interface Rascunho { id?: string; nome: string; taxa: string; observacao: string; porAno: LinhaAno[]; serie: string; curvas: boolean }
const doBanco = (e: Escalation): Rascunho => ({
  id: e.id, nome: e.nome, taxa: nf(e.taxa * 100, 2), observacao: e.observacao,
  porAno: Object.entries(e.porAno ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([ano, v]) => ({ ano, taxa: nf(v * 100, 2) })),
  serie: textoDaSerie(e.serie),
  curvas: e.porAno !== undefined || e.serie !== undefined,   // false = banco sem a atualização das curvas (nada é enviado se não houver curva)
});
const VAZIO: Rascunho = { nome: '', taxa: '', observacao: '', porAno: [], serie: '', curvas: false };

/** Converte o rascunho em taxa de escalation; devolve a mensagem do primeiro problema, se houver. */
function paraEscalation(r: Rascunho): { esc?: Omit<Escalation, 'id'>; erro?: string } {
  if (!r.nome.trim()) return { erro: 'Dê um nome à taxa.' };
  if (!r.taxa.trim()) return { erro: 'Informe a taxa ao ano.' };
  const n = parseNum(r.taxa.replace('%', ''));
  if (Number.isNaN(n)) return { erro: 'Taxa inválida.' };
  const taxa = n / 100;
  if (taxa < -0.5 || taxa >= 5) return { erro: 'Use uma taxa entre −50% e 499% ao ano.' };
  const porAno: Record<string, number> = {};
  for (const l of r.porAno) {
    if (!l.ano.trim() && !l.taxa.trim()) continue;
    const ano = l.ano.trim();
    if (!/^\d{4}$/.test(ano)) return { erro: `Ano inválido: "${l.ano}". Use 4 dígitos (ex.: 2027).` };
    if (!l.taxa.trim() || Number.isNaN(parseNum(l.taxa.replace('%', '')))) return { erro: `Informe a taxa de ${ano}.` };
    if (porAno[ano] !== undefined) return { erro: `O ano ${ano} aparece duas vezes.` };
    porAno[ano] = parseNum(l.taxa.replace('%', '')) / 100;
  }
  const { serie, erros } = lerSerieMensal(r.serie);
  if (erros.length) return { erro: `Linha da série não entendida: "${erros[0]}". Use "AAAA-MM  variação %" (ex.: 2026-03  0,45).` };
  const curvas = erroDasCurvas({ porAno, serie });
  if (curvas) return { erro: curvas };
  return {
    esc: {
      nome: r.nome.trim(), taxa, observacao: r.observacao.trim(),
      ...(r.curvas || Object.keys(porAno).length ? { porAno } : {}), ...(r.curvas || Object.keys(serie).length ? { serie } : {}),
    },
  };
}

/** Página Escalation: taxas de reajuste de preços (% ao ano) do projeto, ou do padrão da empresa. */
export function PaginaEscalation({ projetoId = null }: { projetoId?: string | null }) {
  const { empresa, parametrosDe, podeEditarProjeto, adminEdita: ehAdmin, recarregarParametros } = useSessao();
  const parametros = parametrosDe(projetoId)?.p ?? null;
  const podeEditar = projetoId ? podeEditarProjeto(projetoId) : ehAdmin;
  const acao = useAcao();
  const [novo, setNovo] = useState<Rascunho | null>(null);
  const [uso, setUso] = useState<Record<string, number>>({});
  const carregarUso = useCallback(() => { if (empresa) usoDasEscalations(empresa.id).then(setUso).catch(() => {}); }, [empresa]);
  useEffect(() => { carregarUso(); }, [carregarUso, parametros]);
  if (!empresa || !parametros) return <p className="note">Carregando…</p>;
  const lista = parametros.escalations ?? [];

  async function salvar(r: Rascunho, msg: string): Promise<boolean> {
    const { esc, erro } = paraEscalation(r);
    if (!esc) { await acao(async () => { throw new Error(erro); }); return false; }
    const okk = await acao(() => gravarEscalation(empresa!.id, projetoId, { ...esc, id: r.id }), msg);
    if (okk) await recarregarParametros();
    return okk;
  }
  async function duplicar(e: Escalation) {
    let nome = `${e.nome} (cópia)`;
    for (let i = 2; lista.some(x => x.nome === nome); i++) nome = `${e.nome} (cópia ${i})`;
    if (await acao(() => gravarEscalation(empresa!.id, projetoId, { ...e, id: undefined, nome }), `${nome} criado.`)) await recarregarParametros();
  }
  async function excluir(e: Escalation) {
    if (await acao(() => excluirEscalation(e.id), `${e.nome} excluída.`)) await recarregarParametros();
  }

  return (
    <div className="stack pag-padrao" style={{ maxWidth: 1180 }}>
      <div className="row">
        <h1>Escalation</h1>
        <span className="spacer" />
        {podeEditar && !novo && <button className="btn primary" onClick={() => setNovo({ ...VAZIO })}>Nova taxa</button>}
      </div>
      <p className="note bdi-intro">
        <b>Escalation</b> é o reajuste esperado dos preços entre a <b>data-base</b> do preço (quando foi cotado) e a <b>data prevista do gasto</b>.
        Cadastre taxas em % ao ano (por exemplo, uma para obras civis e outra para equipamentos) e escolha uma em cada linha do Mapa
        (coluna <b>Taxa de escalation</b>). O valor é mostrado à parte, em <b>Total com escalation</b>: o Total geral continua sendo o custo-base.
        <br /><span className="bdi-formula">Escalation = Total geral × ((1 + taxa)<sup>anos</sup> − 1)</span>
      </p>
      {!podeEditar && <div className="banner">Só o Administrador e o Orçamentista alteram as taxas. Você pode consultar.</div>}

      <div className="bdi-lista">
        {novo && (
          <CartaoEscalation r={novo} editavel novo onMudar={setNovo} onCancelar={() => setNovo(null)}
            onSalvar={async r => { if (await salvar(r, `${r.nome.trim()} criada.`)) setNovo(null); }} />
        )}
        {lista.map(e => (
          <CartaoSalvo key={e.id + JSON.stringify(e)} e={e} uso={uso[e.id] ?? 0} editavel={podeEditar}
            onSalvar={r => salvar(r, `${r.nome.trim()} salva.`)} onDuplicar={() => duplicar(e)} onExcluir={() => excluir(e)} />
        ))}
        {!lista.length && !novo && (
          <div className="card bdi-vazio">
            <b>Nenhuma taxa de escalation cadastrada.</b>
            <span className="note">{podeEditar ? 'Clique em "Nova taxa" para cadastrar a primeira.' : 'Peça a um Administrador ou Orçamentista para cadastrar.'}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function CartaoSalvo({ e, uso, editavel, onSalvar, onDuplicar, onExcluir }: {
  e: Escalation; uso: number; editavel: boolean; onSalvar: (r: Rascunho) => Promise<boolean>; onDuplicar: () => void; onExcluir: () => void;
}) {
  const [r, setR] = useState(() => doBanco(e));
  const mudou = JSON.stringify(r) !== JSON.stringify(doBanco(e));
  return <CartaoEscalation r={r} editavel={editavel} uso={uso} mudou={mudou} onMudar={setR} onCancelar={() => setR(doBanco(e))}
    onSalvar={onSalvar} onDuplicar={onDuplicar} onExcluir={onExcluir} />;
}

function CartaoEscalation({ r, editavel, novo, uso, mudou, onMudar, onSalvar, onCancelar, onDuplicar, onExcluir }: {
  r: Rascunho; editavel: boolean; novo?: boolean; uso?: number; mudou?: boolean;
  onMudar: (r: Rascunho) => void; onSalvar: (r: Rascunho) => void; onCancelar: () => void; onDuplicar?: () => void; onExcluir?: () => void;
}) {
  const [apagar, setApagar] = useState(false);
  const { esc, erro } = paraEscalation({ ...r, nome: r.nome || 'x' });
  const taxa = esc?.taxa ?? null;
  const serieN = lerSerieMensal(r.serie).serie ? Object.keys(lerSerieMensal(r.serie).serie).length : 0;
  return (
    <section className={'card bdi-card' + (novo ? ' novo' : '')} aria-label={novo ? 'Nova taxa de escalation' : `Escalation ${r.nome}`}>
      <header className="bdi-cab">
        {editavel
          ? <input className="in bdi-nome" maxLength={80} placeholder="Nome da taxa (ex.: Obras civis)" aria-label="Nome da taxa" value={r.nome}
              autoFocus={novo} onChange={e => onMudar({ ...r, nome: e.target.value })} />
          : <h2>{r.nome}</h2>}
        <div className="bdi-final" title="Taxa de reajuste ao ano">
          <small>Taxa ao ano</small><b>{taxa === null ? '—' : `${nf(taxa * 100, 2)}%`}</b>
        </div>
      </header>
      <table className="t bdi-tab">
        <tbody>
          <tr>
            <td>Taxa de escalation</td>
            <td className="num">{editavel
              ? <span className="bdi-pct"><input className="in num" inputMode="decimal" placeholder="0,00" aria-label="Taxa ao ano (%)" value={r.taxa}
                  onChange={e => onMudar({ ...r, taxa: e.target.value })} /><span>% a.a.</span></span>
              : `${r.taxa} % a.a.`}</td>
          </tr>
          <tr>
            <td colSpan={2}>{editavel
              ? <input className="in" style={{ width: '100%' }} maxLength={300} placeholder="Observação (fonte do índice, premissa…)" aria-label="Observação da taxa"
                  value={r.observacao} onChange={e => onMudar({ ...r, observacao: e.target.value })} />
              : r.observacao ? <span className="note">{r.observacao}</span> : null}</td>
          </tr>
        </tbody>
      </table>
      <div className="esc-curvas stack" style={{ gap: 8, padding: '4px 16px 8px' }}>
        <details open={editavel || r.porAno.length > 0}>
          <summary><b>Taxa diferente por ano</b>{r.porAno.length ? <span className="note"> · {plural(r.porAno.length, 'ano', 'anos')}</span> : null}</summary>
          <p className="note">Anos sem valor usam a taxa acima. Ex.: 6% em 2027 e 4% em 2028.</p>
          {r.porAno.map((l, i) => (
            <div className="row" key={i} style={{ gap: 6 }}>
              {editavel
                ? <>
                    <input className="in" inputMode="numeric" maxLength={4} style={{ width: 80 }} placeholder="2027" aria-label={`Ano ${i + 1}`} value={l.ano}
                      onChange={e => onMudar({ ...r, porAno: r.porAno.map((x, j) => j === i ? { ...x, ano: e.target.value } : x) })} />
                    <span className="bdi-pct"><input className="in num" inputMode="decimal" placeholder="0,00" aria-label={`Taxa de ${l.ano || 'ano ' + (i + 1)} (%)`} value={l.taxa}
                      onChange={e => onMudar({ ...r, porAno: r.porAno.map((x, j) => j === i ? { ...x, taxa: e.target.value } : x) })} /><span>% a.a.</span></span>
                    <button className="btn" aria-label={`Remover ${l.ano || 'ano ' + (i + 1)}`} onClick={() => onMudar({ ...r, porAno: r.porAno.filter((_, j) => j !== i) })}>×</button>
                  </>
                : <span>{l.ano}: {l.taxa}% a.a.</span>}
            </div>
          ))}
          {editavel && <button className="btn" onClick={() => onMudar({ ...r, porAno: [...r.porAno, { ano: '', taxa: '' }] })}>+ Ano</button>}
        </details>
        <details open={editavel || r.serie.trim().length > 0}>
          <summary><b>Índice mensal</b>{serieN ? <span className="note"> · {plural(serieN, 'mês', 'meses')}</span> : null}</summary>
          <p className="note">Cole a variação mensal do índice (INCC, IPCA, IGP-M…), uma linha por mês: <span className="mono">2026-03  0,45</span> ou <span className="mono">03/2026  0,45%</span>.
            Com a série, o escalation segue o índice mês a mês; meses sem dado usam a taxa ao ano acima.</p>
          {editavel
            ? <textarea className="in mono" rows={6} aria-label="Série mensal do índice" placeholder={'2026-01  0,45\n2026-02  0,38'} value={r.serie}
                onChange={e => onMudar({ ...r, serie: e.target.value })} />
            : <pre className="note">{r.serie}</pre>}
        </details>
      </div>
      <div className="bdi-exemplo note">
        {taxa === null || !esc ? <span className="bdi-erro">{erro}</span>
          : esc && (temSerie(esc) || temPorAno(esc))
            ? <>Exemplo: {brl(100000)} em jan/2027 → <b>{brl(100000 * (fatorDaTaxa({ ...esc, id: '' }, '2027-01-01', '2029-01-01') ?? 1))}</b> em jan/2029</>
            : <>Exemplo: {brl(100000)} na data-base → <b>{brl(100000 * fatorEscalation(taxa, 2))}</b> em 2 anos</>}
      </div>
      <footer className="bdi-rodape">
        {!novo && <span className="note">{uso ? `Usada em ${plural(uso, 'linha', 'linhas')} de Mapa em edição` : 'Não usada em Mapa em edição'}</span>}
        <span className="spacer" />
        {editavel && (novo || mudou) && <>
          <button className="btn" onClick={onCancelar}>{novo ? 'Cancelar' : 'Desfazer'}</button>
          <button className="btn primary" disabled={!r.nome.trim() || taxa === null} onClick={() => onSalvar(r)}>{novo ? 'Criar taxa' : 'Salvar'}</button>
        </>}
        {editavel && !novo && !mudou && (apagar
          ? <Confirmar msg={<>Excluir <b>{r.nome}</b>?{uso ? ` As ${uso} linhas que a usam ficam sem escalation.` : ''} Revisões já emitidas não mudam.</>}
              sim="Excluir" onNao={() => setApagar(false)} onSim={() => { setApagar(false); onExcluir?.(); }} />
          : <>
              <button className="btn" onClick={onDuplicar}>Duplicar</button>
              <button className="btn danger" onClick={() => setApagar(true)}>Excluir</button>
            </>)}
      </footer>
    </section>
  );
}
