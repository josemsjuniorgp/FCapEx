/** Ficha da linha do OpEx, das Receitas e das Economias: janela com todos os campos da linha, para ver e editar numa tela só. */
import { useMemo, useState, type ReactNode } from 'react';
import { Confirmar, Dialogo, nf, plural } from '../app/ui';
import type { Moeda } from '../dados/api';
import { camposDaLinha, mudancasDaLinha, rascunhoDaLinha, ROTULO_SECAO, type CampoLinha } from '../dominio/fichaLinha';
import { ORIGENS } from '../dominio/maturidade';
import { problemaLinha, valorBaseLinha, type LinhaEstudo } from '../dominio/viabilidade';

interface Props {
  l: LinhaEstudo;
  /** posição da linha na grade (o Nº que aparece nela) */
  numero: number;
  moedas: Moeda[];
  cambio: Record<string, number | null>;
  editavel: boolean;
  /** sugestões de grupo de custo e de área (OpEx) */
  sug: { grupos: string[]; areas: string[] };
  /** o que vale quando Ano inicial / Ano final ficam vazios */
  primeiro: string;
  ultimo: string;
  /** grava as mudanças; devolve false se não deu certo (a janela continua aberta) */
  onSalvar: (mudancas: Partial<LinhaEstudo>) => Promise<boolean | void> | void;
  onFechar: () => void;
}

export function FichaLinha({ l, numero, moedas, cambio, editavel, sug, primeiro, ultimo, onSalvar, onFechar }: Props) {
  const campos = useMemo(() => camposDaLinha(l.secao, l.titulo), [l.secao, l.titulo]);
  const [r, setR] = useState(() => rascunhoDaLinha(l, campos));
  const [salvando, setSalvando] = useState(false);
  const [descartar, setDescartar] = useState(false);

  const mud = useMemo(() => mudancasDaLinha(l, campos, r), [l, campos, r]);
  const qtdMud = Object.keys(mud).length;
  const mudou = qtdMud > 0;
  // resultado recalculado com o que está sendo digitado (nada é gravado até clicar em Salvar)
  const vivo = useMemo(() => ({ ...l, ...mud }), [l, mud]);
  const valor = valorBaseLinha(vivo, cambio), prob = problemaLinha(vivo, cambio);

  const set = (k: string, v: string) => setR(x => ({ ...x, [k]: v }));
  const tentarFechar = () => { if (mudou && editavel) setDescartar(true); else onFechar(); };
  async function salvar() {
    if (!mudou || salvando) return;
    setSalvando(true);
    const ok = await onSalvar(mud);
    setSalvando(false);
    if (ok !== false) onFechar();
  }

  const travado = !!l.montador;       // linha gerada por montador: grupo e área vêm dele
  const grupos = [...new Set(campos.map(c => c.grupo))];
  const rotulo = (c: CampoLinha) => c.rot;

  function controle(c: CampoLinha): ReactNode {
    const val = r[c.k] ?? '';
    const dis = !editavel || (travado && (c.k === 'grupo' || c.k === 'area'));
    const rot = rotulo(c);
    if (c.tipo === 'fixovar') {
      return <select className="in" aria-label={rot} value={val} disabled={dis} onChange={e => set(c.k, e.target.value)}>
        <option value="fixo">Fixo</option><option value="variavel">Variável</option></select>;
    }
    if (c.tipo === 'moeda') {
      return <select className="in" aria-label={rot} value={val} disabled={dis} onChange={e => set(c.k, e.target.value)}>
        {moedas.map(m => <option key={m.codigo} value={m.codigo}>{m.codigo}</option>)}
        {!moedas.some(m => m.codigo === val) && <option value={val}>{val}</option>}</select>;
    }
    if (c.tipo === 'origem') {
      return <select className="in" aria-label={rot} value={val} disabled={dis} onChange={e => set(c.k, e.target.value)}>
        <option value="">escolher</option>{ORIGENS.map(o => <option key={o.k} value={o.k}>{o.nome}</option>)}</select>;
    }
    if (c.tipo === 'sugestao') {
      const id = `sug-ficha-${c.k}`, lista = c.k === 'grupo' ? sug.grupos : sug.areas;
      return <>
        <input className="in" list={id} aria-label={rot} value={val} disabled={dis} maxLength={80} placeholder="escolher" onChange={e => set(c.k, e.target.value)} />
        <datalist id={id}>{lista.map(x => <option key={x} value={x} />)}</datalist>
      </>;
    }
    if (c.tipo === 'num' || c.tipo === 'int' || c.tipo === 'pct') {
      return <input className="in numi" inputMode="decimal" aria-label={rot} value={val} disabled={dis} onChange={e => set(c.k, e.target.value)}
        placeholder={c.k === 'anoInicio' ? primeiro : c.k === 'anoFim' ? ultimo : undefined} />;
    }
    if (c.larga) return <textarea className="in" rows={2} aria-label={rot} value={val} disabled={dis} onChange={e => set(c.k, e.target.value.replace(/\n/g, ' '))} />;
    return <input className="in" aria-label={rot} value={val} disabled={dis} onChange={e => set(c.k, e.target.value)} />;
  }

  const titulo = `Linha ${numero}${l.descricao ? ` · ${l.descricao.length > 50 ? l.descricao.slice(0, 50) + '…' : l.descricao}` : ''}`;
  return (
    <Dialogo titulo={titulo} onFechar={tentarFechar}>
      {(l.titulo || !editavel || travado) && (
        <div className="ficha-notas">
          {l.titulo && <span className="note">Linha de título (agrupador): só o Item e a Descrição podem ser preenchidos.</span>}
          {travado && !l.titulo && <span className="note">Linha gerada pelo montador: o grupo de custo e a área vêm dele e não se editam aqui.</span>}
          {!editavel && <span className="note">Somente leitura: você não pode editar esta linha.</span>}
        </div>
      )}
      <div className="ficha">
        {grupos.map(g => (
          <section key={g} className="group-box ficha-grupo" aria-label={g}>
            <strong>{g}</strong>
            <div className="ficha-grade">
              {campos.filter(c => c.grupo === g).map(c => (
                <label key={c.k} className={'fld' + (c.larga ? ' larga' : '')}><span className="ficha-rot">{rotulo(c)}</span>{controle(c)}</label>
              ))}
            </div>
          </section>
        ))}
        {!l.titulo && (
          <section className="group-box ficha-grupo" aria-label="Resultado">
            <strong>Resultado</strong>
            <div className="ficha-grade">
              <div className="fld larga">
                <span className="ficha-rot">{ROTULO_SECAO[l.secao].valor}<span className="fx">fx</span></span>
                <output className="ficha-calc" title="Quantidade × preço × câmbio, sem rampa de partida nem reajuste">{valor === null ? '—' : nf(valor, 2)}</output>
                {prob
                  ? <span><span className="pill p-warn"><i />{prob}</span></span>
                  : <span className="note">Ano cheio, sem rampa de partida nem reajuste: o ano a ano está nos Resultados do estudo.</span>}
              </div>
            </div>
          </section>
        )}
      </div>
      <div className="ficha-rodape">
        {descartar ? (
          <Confirmar msg="Descartar as alterações desta linha?" sim="Descartar" onSim={onFechar} onNao={() => setDescartar(false)} />
        ) : (
          <>
            {editavel && <span className="note" aria-live="polite">{mudou ? plural(qtdMud, 'campo alterado', 'campos alterados') : 'Nenhuma alteração'}</span>}
            <span className="spacer" />
            <button className="btn" onClick={tentarFechar}>{editavel ? 'Cancelar' : 'Fechar'}</button>
            {editavel && <button className="btn primary" disabled={!mudou || salvando} onClick={salvar}>{salvando ? 'Salvando…' : 'Salvar'}</button>}
          </>
        )}
      </div>
    </Dialogo>
  );
}
