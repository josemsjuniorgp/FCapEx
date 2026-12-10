/** Ficha da linha: janela com todos os campos de um item (inclusive os ocultos), para ver e editar numa tela só. */
import { useMemo, useState, type ReactNode } from 'react';
import { Confirmar, Dialogo, nf, plural } from '../app/ui';
import type { ItemPos } from '../dados/api';
import { bdiFinal, calcular, detalheCheck } from '../dominio/calculo';
import { campoEditavel, itemComRascunho, mudancas, rascunhoDoItem } from '../dominio/ficha';
import { idDoTributo, OPCOES, PADROES, type Coluna } from '../dominio/colunas';
import { ORIGENS } from '../dominio/maturidade';
import type { Bdi, Frete, Parametros } from '../dominio/tipos';

const ROTULO_CHK = { OK: ['p-ok', 'OK'], INCOMPLETO: ['p-warn', 'Incompleto'], ERRO: ['p-err', 'Erro de classificação'], TITULO: ['p-mut', 'Título'] } as const;
const rotuloBdi = (b: Bdi) => `${b.nome} (${nf(bdiFinal(b) * 100, 2)}%)`;
const rotuloFrete = (f: Frete) => `${f.nome}${f.local ? ` · ${f.local}` : ''}`;

interface Props {
  it: ItemPos;
  /** todas as colunas possíveis (do modelo ou não), na ordem da grade */
  colunas: Coluna[];
  modelo: Set<string>;
  ocultas: Set<string>;
  parametros: Parametros;
  moedas: { codigo: string; nome: string; simbolo: string }[];
  editavel: boolean;
  /** grava as mudanças; devolve se deu certo */
  onSalvar: (mudancas: Partial<ItemPos>) => Promise<boolean>;
  onFechar: () => void;
}

export function FichaItem({ it, colunas, modelo, ocultas, parametros, moedas, editavel, onSalvar, onFechar }: Props) {
  const [r, setR] = useState(() => rascunhoDoItem(it, colunas));
  const [salvando, setSalvando] = useState(false);
  const [descartar, setDescartar] = useState(false);

  const mud = useMemo(() => mudancas(it, colunas, r), [it, colunas, r]);
  const qtdMud = Object.keys(mud).length;
  const mudou = qtdMud > 0;
  // totais recalculados com o que está sendo digitado (nada é gravado até clicar em Salvar)
  const vivo = useMemo(() => itemComRascunho(it, colunas, r), [it, colunas, r]);
  const res = useMemo(() => calcular(vivo, parametros, modelo), [vivo, parametros, modelo]);

  const set = (k: string, v: string) => setR(x => ({ ...x, campos: { ...x.campos, [k]: v } }));
  const tentarFechar = () => { if (mudou && editavel) setDescartar(true); else onFechar(); };
  async function salvar() {
    if (!mudou || salvando) return;
    setSalvando(true);
    const ok = await onSalvar(mud);
    setSalvando(false);
    if (ok) onFechar();
  }

  const visiveis = colunas.filter(c => c.k !== 'seq' && (!it.titulo || c.k === 'item' || c.k === 'desc'));
  const grupos = [...new Set(visiveis.map(c => c.g))];
  const simbolo = moedas.find(m => m.codigo === (r.campos.moeda ?? it.moeda))?.simbolo ?? '';

  /** Etiquetas que explicam por que o campo não aparece na grade. */
  const etiquetas = (c: Coluna) => (
    <>
      {!modelo.has(c.k) && <span className="ficha-tag" title={c.k in PADROES
        ? 'Esta coluna não faz parte do Mapa: o cálculo usa o valor padrão e ignora o que está guardado aqui. O valor continua guardado.'
        : c.t === 'tax' ? 'Esta coluna não aparece na grade deste Mapa, mas o tributo continua valendo no cálculo.'
        : 'Esta coluna não aparece na grade deste Mapa. O valor continua guardado e entra no cálculo.'}>fora do Mapa</span>}
      {modelo.has(c.k) && ocultas.has(c.k) && <span className="ficha-tag" title="Você ocultou esta coluna na sua tela (Gerenciar colunas).">oculta na sua tela</span>}
    </>
  );

  function controle(c: Coluna): ReactNode {
    const val = r.campos[c.k] ?? '';
    const dis = !editavel;
    const escolha = (ops: readonly (readonly [string, string])[], vazio: string) => {
      const invalido = val && !ops.some(([v]) => v === val);
      return (
        <select className="in" value={val} disabled={dis} onChange={e => set(c.k, e.target.value)}>
          <option value="">{vazio}</option>
          {invalido && <option value={val}>({val}) inválido</option>}
          {ops.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
        </select>
      );
    };
    if (c.k === 'fnac' || c.k === 'fint') {
      const tipo = c.k === 'fnac' ? 'nacional' : 'internacional';
      return escolha(parametros.fretes.filter(f => f.tipo === tipo).map(f => [f.id, rotuloFrete(f)] as const), 'sem frete');
    }
    if (c.k === 'bdi') return escolha(parametros.bdis.map(b => [b.id, rotuloBdi(b)] as const), '-');
    if (c.k === 'origem') return escolha(ORIGENS.map(o => [o.k, o.nome] as const), 'escolher');
    if (c.k === 'moeda') return escolha(moedas.map(m => [m.codigo, `${m.nome} (${m.simbolo})`] as const), 'escolher');
    if (c.k === 'tipo' || c.k === 'orig') return escolha(OPCOES[c.k].map(([v, n]) => [v, `(${v}) ${n}`] as const), 'escolher');
    if (c.k === 'desc') return <textarea className="in" rows={3} value={val} disabled={dis} onChange={e => set(c.k, e.target.value.replace(/\n/g, ' '))} />;
    if (c.num) {
      const campo = <input className="in numi" inputMode="decimal" value={val} disabled={dis} onChange={e => set(c.k, e.target.value)} />;
      return c.k === 'preco' && simbolo ? <div className="cur">{<span>{simbolo}</span>}{campo}</div> : campo;
    }
    return <input className="in" value={val} disabled={dis} onChange={e => set(c.k, e.target.value)} />;
  }

  function linha(c: Coluna): ReactNode {
    const larga = c.k === 'desc' || c.k === 'chk';
    const cls = 'fld' + (larga ? ' larga' : '');
    if (campoEditavel(c)) {
      return <label key={c.k} className={cls}><span className="ficha-rot">{c.pct ? `${c.h} (%)` : c.h}{etiquetas(c)}</span>{controle(c)}</label>;
    }
    if (c.t === 'tax') {
      const id = idDoTributo(c.k)!;
      const ligado = !!res.ligados[id], manual = r.tribLigados[id] !== undefined, v = res.tribs[id];
      return (
        <div key={c.k} className="fld">
          <span className="ficha-rot">{c.h}{etiquetas(c)}</span>
          <label className="ficha-trib">
            <input type="checkbox" checked={ligado} disabled={!editavel} aria-label={`${c.h.replace(' (R$)', '')} ligado nesta linha`}
              onChange={e => setR(x => ({ ...x, tribLigados: { ...x.tribLigados, [id]: e.target.checked } }))} />
            <span>{ligado ? 'Ligado' : 'Desligado'}{manual ? ' · escolha desta linha' : ' · regra do tributo'}</span>
          </label>
          <output className="ficha-calc">{ligado ? (v === undefined ? '—' : nf(v, 2)) : '0,00'}</output>
        </div>
      );
    }
    if (c.k === 'chk') {
      const [cls2, txt] = ROTULO_CHK[res.chk];
      return (
        <div key={c.k} className={cls}>
          <span className="ficha-rot">{c.h}{etiquetas(c)}</span>
          <span><span className={'pill ' + cls2}><i />{txt}</span></span>
          <span className="note">{detalheCheck(vivo, res, parametros, modelo)}</span>
        </div>
      );
    }
    const v = res[c.k as 'base' | 'trib' | 'parc' | 'ger' | 'fnacv' | 'fintv' | 'bdiv'];
    const semFrete = (c.k === 'fnacv' || c.k === 'fintv' || c.k === 'bdiv') && v === null && res.base !== null;
    return (
      <div key={c.k} className="fld">
        <span className="ficha-rot">{c.h}<span className="fx">fx</span>{etiquetas(c)}</span>
        <output className="ficha-calc" title={c.f}>{semFrete ? '0,00' : v === null ? '—' : nf(v, 2)}</output>
        {c.f && <span className="note">{c.f}</span>}
      </div>
    );
  }

  return (
    <Dialogo titulo={`Linha ${it.seq}${it.desc ? ` · ${it.desc.length > 50 ? it.desc.slice(0, 50) + '…' : it.desc}` : ''}`} onFechar={tentarFechar}>
      {(it.titulo || !editavel) && (
        <div className="ficha-notas">
          {it.titulo && <span className="note">Linha de título (agrupador): só o Item PQ e a Descrição podem ser preenchidos.</span>}
          {!editavel && <span className="note">Somente leitura: esta linha não pode ser editada agora (revisão emitida ou sem permissão de edição).</span>}
        </div>
      )}
      <div className="ficha">
        {grupos.map(g => (
          <section key={g} className="group-box ficha-grupo" aria-label={g}>
            <strong>{g}</strong>
            <div className="ficha-grade">{visiveis.filter(c => c.g === g).map(linha)}</div>
          </section>
        ))}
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
