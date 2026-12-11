import { useMemo, useState } from 'react';
import { useSessao } from '../app/Sessao';
import { Dialogo, nf, plural, useAcao } from '../app/ui';
import { copiarParametros, copiarSelecao, type ParametrosEscopo, type ParteParametros, type Projeto, type SelecaoCopia } from '../dados/api';
import { bdiFinal } from '../dominio/calculo';

const ROTULO: Record<ParteParametros, [string, string]> = {
  moedas: ['Moedas e câmbio', 'valores de câmbio de cada moeda'],
  tributos: ['Tributos', 'alíquotas e onde se aplicam'],
  fretes: ['Fretes', 'fretes nacionais e internacionais'],
  bdis: ['BDIs', 'composições de BDI'],
  cpus: ['CPUs', 'composições de preços unitários, com os insumos'],
  escalations: ['Escalation', 'taxas de reajuste de preços ao ano'],
  maturidade: ['Fase e classe AACE', 'fase e classe do projeto (maturidade)'],
};

type ParteLista = Exclude<ParteParametros, 'maturidade'>;
interface Opcao { id: string; rotulo: string; existe: boolean }

/** Itens de cada categoria na origem, com o texto que aparece na lista e se já existem no destino (seriam atualizados). */
function opcoesDe(parte: ParteLista, o: ParametrosEscopo, d: ParametrosEscopo | null): Opcao[] {
  const nomeIgual = (a: string, b: string) => a.trim() === b.trim();
  if (parte === 'moedas') return o.moedas.map(m => ({ id: m.codigo, rotulo: `${m.codigo} · ${m.nome}${m.cambio_brl ? ` — R$ ${nf(m.cambio_brl, 4)}` : ' — sem câmbio'}`, existe: !!d?.moedas.some(x => x.codigo === m.codigo) }));
  if (parte === 'tributos') return o.p.tributos.map(t => ({ id: t.id, rotulo: `${t.nome} (${nf(t.aliquota * 100, 2)}%)`, existe: !!d?.p.tributos.some(x => nomeIgual(x.nome, t.nome)) }));
  if (parte === 'fretes') return o.p.fretes.map(f => ({ id: f.id, rotulo: `${f.nome}${f.local ? ` · ${f.local}` : ''} (${f.tipo})`, existe: !!d?.p.fretes.some(x => x.tipo === f.tipo && nomeIgual(x.nome, f.nome)) }));
  if (parte === 'bdis') return o.p.bdis.map(b => ({ id: b.id, rotulo: `${b.nome} (${nf(bdiFinal(b) * 100, 2)}%)`, existe: !!d?.p.bdis.some(x => nomeIgual(x.nome, b.nome)) }));
  if (parte === 'escalations') return (o.p.escalations ?? []).map(e => ({ id: e.id, rotulo: `${e.nome} (${nf(e.taxa * 100, 2)}% a.a.)`, existe: !!d?.p.escalations?.some(x => nomeIgual(x.nome, e.nome)) }));
  return (o.p.cpus ?? []).map(c => ({ id: c.id, rotulo: `${c.nome}${c.unidade ? ` (${c.unidade})` : ''}`, existe: !!d?.p.cpus?.some(x => nomeIgual(x.nome, c.nome)) }));
}

/**
 * "Copiar de outro projeto": copia VALORES (sem vínculo) de outro projeto — ou do padrão da empresa — para o projeto atual.
 * Você escolhe quais itens copiar (cada moeda, tributo, frete, BDI ou CPU). Itens com o mesmo nome são atualizados no lugar;
 * os que faltam são criados; nada é apagado. Depois é só editar.
 */
export function CopiarDeProjeto({ destino, projetos, partes, onFechar }: {
  destino: Projeto; projetos: Projeto[]; partes: ParteParametros[]; onFechar: () => void;
}) {
  const { empresa, parametrosDe, recarregarParametros } = useSessao();
  const acao = useAcao();
  const outros = projetos.filter(p => p.id !== destino.id);
  const podePadrao = !(partes.length === 1 && partes[0] === 'maturidade');   // maturidade só vem de outro projeto
  const [origem, setOrigem] = useState<string>(podePadrao && !outros.length ? '' : outros[0]?.id ?? '');
  const [fora, setFora] = useState<Set<string>>(new Set());                 // itens desmarcados ("parte:id")
  const [maturidade, setMaturidade] = useState(true);
  const trocarOrigem = (v: string) => { setOrigem(v); setFora(new Set()); };

  const po = parametrosDe(origem || null), pd = parametrosDe(destino.id);
  const listas = useMemo(() => {
    const out = {} as Record<ParteLista, Opcao[]>;
    if (po) for (const p of partes) if (p !== 'maturidade') out[p] = opcoesDe(p, po, pd);
    return out;
  }, [po, pd, partes]);
  const chave = (p: ParteLista, id: string) => `${p}:${id}`;
  const marcados = (p: ParteLista) => (listas[p] ?? []).filter(o => !fora.has(chave(p, o.id)));
  const alternarItem = (p: ParteLista, id: string, sim: boolean) => setFora(f => { const n = new Set(f); if (sim) n.delete(chave(p, id)); else n.add(chave(p, id)); return n; });
  const alternarTodos = (p: ParteLista, sim: boolean) => setFora(f => {
    const n = new Set(f); for (const o of listas[p] ?? []) { if (sim) n.delete(chave(p, o.id)); else n.add(chave(p, o.id)); } return n;
  });

  const partesLista = partes.filter((p): p is ParteLista => p !== 'maturidade');
  const total = partesLista.reduce((t, p) => t + marcados(p).length, 0) + (partes.includes('maturidade') && maturidade ? 1 : 0);

  async function copiar() {
    if (!empresa || !po || !pd) return;
    const sel: SelecaoCopia = { moedas: [], tributos: [], fretes: [], bdis: [], cpus: [], escalations: [] };
    for (const p of partesLista) sel[p] = marcados(p).map(o => o.id);
    const ok = await acao(async () => {
      await copiarSelecao(empresa.id, destino.id, po, pd, sel);
      if (partes.includes('maturidade') && maturidade) await copiarParametros(destino.id, origem || null, ['maturidade']);
    }, 'Dados copiados. Agora são só deste projeto: edite o que quiser.');
    if (ok) { await recarregarParametros(); onFechar(); }
  }
  return (
    <Dialogo titulo={`Copiar para ${destino.nome}`} onFechar={onFechar} ajuda="copiarDeProjeto">
      <label className="fld">Copiar de
        <select value={origem} onChange={e => trocarOrigem(e.target.value)} aria-label="Origem da cópia">
          {podePadrao && <option value="">Padrão da empresa</option>}
          {outros.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select></label>
      {!po && <p className="note">Carregando…</p>}
      {po && partesLista.map(p => {
        const itens = listas[p] ?? [], n = marcados(p).length;
        return (
          <fieldset key={p} className="fld estudo-tipo copiar-grupo"><legend>{ROTULO[p][0]}</legend>
            {!itens.length ? <span className="note">Nada cadastrado na origem.</span> : (
              <>
                <label className="row copiar-todos">
                  <input type="checkbox" checked={n === itens.length} ref={el => { if (el) el.indeterminate = n > 0 && n < itens.length; }}
                    onChange={e => alternarTodos(p, e.target.checked)} aria-label={`Marcar todos: ${ROTULO[p][0]}`} />
                  <span><b>Todos</b> <span className="note">({n} de {itens.length})</span></span>
                </label>
                <ul className="copiar-itens">
                  {itens.map(o => (
                    <li key={o.id}>
                      <label className="row">
                        <input type="checkbox" checked={!fora.has(chave(p, o.id))} onChange={e => alternarItem(p, o.id, e.target.checked)} />
                        <span>{o.rotulo}{o.existe && <small className="note"> · já existe aqui, será atualizado</small>}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </fieldset>
        );
      })}
      {partes.includes('maturidade') && (
        <label className="row"><input type="checkbox" checked={maturidade} onChange={e => setMaturidade(e.target.checked)} />
          <span><b>{ROTULO.maturidade[0]}</b> — {ROTULO.maturidade[1]}</span></label>
      )}
      <p className="note">É uma <b>cópia</b>: depois de copiar, mudar aqui não altera o outro projeto, e vice-versa. Itens com o mesmo nome são atualizados;
        os que não existem são criados; <b>nada é apagado</b>.</p>
      <div className="row"><span className="spacer" /><button className="btn" onClick={onFechar}>Cancelar</button>
        <button className="btn primary" disabled={!total || !po || !pd || (!origem && !podePadrao)} onClick={copiar}>
          {total ? `Copiar ${plural(total, 'item', 'itens')}` : 'Copiar'}</button></div>
    </Dialogo>
  );
}
