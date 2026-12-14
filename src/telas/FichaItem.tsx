/** Ficha da linha: janela com todos os campos de um item (inclusive os ocultos), para ver e editar numa tela só. */
import { useMemo, useState, type ReactNode } from 'react';
import { Confirmar, Dialogo, nf, plural } from '../app/ui';
import type { ItemPos } from '../dados/api';
import { bdiFinal, calcular, detalheCheck } from '../dominio/calculo';
import { campoEditavel, itemComRascunho, mudancas, rascunhoDoItem } from '../dominio/ficha';
import { idDoTributo, OPCOES, PADROES, type Coluna } from '../dominio/colunas';
import { ORIGENS } from '../dominio/maturidade';
import { escalationDaLinha, rotuloTaxa, ROTULO_SITUACAO_ESCALATION, type DatasPadrao } from '../dominio/escalation';
import { calcularCpu, precoNaMoeda, ROTULO_SITUACAO_CPU, statusCpuDoItem } from '../dominio/cpu';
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
  /** datas padrão do Mapa para o escalation */
  datas?: DatasPadrao;
  /** grava as mudanças; devolve se deu certo */
  onSalvar: (mudancas: Partial<ItemPos>) => Promise<boolean>;
  onFechar: () => void;
}

export function FichaItem({ it, colunas, modelo, ocultas, parametros, moedas, datas, editavel, onSalvar, onFechar }: Props) {
  const [r, setR] = useState(() => rascunhoDoItem(it, colunas));
  const [salvando, setSalvando] = useState(false);
  const [descartar, setDescartar] = useState(false);

  // CPU escolhida no rascunho: o preço, a origem ("CPU") e a moeda vêm dela
  const cpus = parametros.cpus ?? [];
  const cpuSel = r.campos.cpu ? cpus.find(c => c.id === r.campos.cpu) : undefined;
  const cpuDer = useMemo(() => {
    if (!cpuSel) return null;
    const moeda = r.campos.moeda || 'BRL';
    const calc = calcularCpu(cpuSel, parametros.cambio);
    const preco = precoNaMoeda(calc.total, moeda, parametros.cambio);
    const problema = preco !== null ? '' : calc.total === null ? `A CPU "${cpuSel.nome}" está incompleta: ${calc.problemas[0] ?? 'revise os insumos'}.` : `A moeda ${moeda} não tem câmbio cadastrado.`;
    return { moeda, preco, problema };
  }, [cpuSel, r.campos.moeda, parametros.cambio]);
  const mud = useMemo(() => {
    const m = mudancas(it, colunas, r) as Record<string, unknown>;
    if (cpuDer && cpuDer.preco !== null) {
      const alvo: Record<string, unknown> = { preco: cpuDer.preco, origem: 'cpu', moeda: cpuDer.moeda };
      for (const k of Object.keys(alvo)) {
        if ((it as unknown as Record<string, unknown>)[k] !== alvo[k]) m[k] = alvo[k]; else delete m[k];
      }
    }
    return m as Partial<ItemPos>;
  }, [it, colunas, r, cpuDer]);
  const qtdMud = Object.keys(mud).length;
  const mudou = qtdMud > 0;
  const bloqueio = cpuDer?.problema ?? '';
  // totais recalculados com o que está sendo digitado (nada é gravado até clicar em Salvar)
  const vivo = useMemo(() => ({ ...itemComRascunho(it, colunas, r), ...mud }), [it, colunas, r, mud]);
  const res = useMemo(() => calcular(vivo, parametros, modelo, datas), [vivo, parametros, modelo, datas]);
  const statusCpu = it.cpu ? statusCpuDoItem({ id: it.id, cpu: it.cpu, preco: it.preco, moeda: it.moeda }, cpus, parametros.cambio) : null;

  const set = (k: string, v: string) => setR(x => ({ ...x, campos: { ...x.campos, [k]: v } }));
  const tentarFechar = () => { if (mudou && editavel) setDescartar(true); else onFechar(); };
  async function salvar() {
    if (!mudou || salvando || bloqueio) return;
    setSalvando(true);
    const ok = await onSalvar(mud);
    setSalvando(false);
    if (ok) onFechar();
  }

  const visiveis = colunas.filter(c => c.k !== 'seq' && (!it.titulo || c.k === 'item' || c.k === 'desc'));
  const grupos = [...new Set(visiveis.map(c => c.g))];
  const simbolo = moedas.find(m => m.codigo === (r.campos.moeda || (cpuSel ? 'BRL' : '')))?.simbolo ?? '';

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
    if (c.k === 'esc') {
      const e = escalationDaLinha(vivo, parametros.escalations ?? [], datas, { cpus: parametros.cpus, cambio: parametros.cambio });
      return (
        <>
          {escolha((parametros.escalations ?? []).map(x => [x.id, rotuloTaxa(x)] as const), 'sem escalation')}
          {(vivo.esc || e.porInsumo) && e.situacao !== 'ok' && <span className="note">{ROTULO_SITUACAO_ESCALATION[e.situacao]}</span>}
          {e.porInsumo && <span className="note">Escalation por insumo da CPU: cada insumo usa a sua taxa{vivo.esc ? '; os sem taxa usam a taxa da linha' : ''}.</span>}
        </>
      );
    }
    if (c.k === 'dbase' || c.k === 'dgasto') {
      const br = (d: string) => d.split('-').reverse().join('/');
      const e = escalationDaLinha(vivo, parametros.escalations ?? [], datas, { cpus: parametros.cpus, cambio: parametros.cambio });
      const padrao = c.k === 'dbase' ? datas?.base : e.gasto;
      const doCrono = c.k === 'dgasto' && e.origemGasto === 'cronograma';
      return (
        <>
          <input type="date" className="in" value={val} disabled={dis} onChange={ev => set(c.k, ev.target.value)} aria-label={c.h} />
          {!val && <span className="note" data-testid={doCrono ? 'gasto-do-cronograma' : undefined}>{doCrono ? `Em branco: usa a data do Cronograma para a Área ${vivo.area} (${br(padrao!)}).`
            : padrao ? `Em branco: usa a data do Mapa (${br(padrao)}).` : 'Em branco: sem data (informe aqui ou em Dados do Mapa).'}</span>}
        </>
      );
    }
    if (c.k === 'bdi') return escolha(parametros.bdis.map(b => [b.id, rotuloBdi(b)] as const), '-');
    if (c.k === 'cpu') {
      return (
        <>
          <select className="in" value={cpuSel ? cpuSel.id : ''} disabled={dis} onChange={e => set('cpu', e.target.value)}>
            <option value="">sem CPU</option>
            {cpus.map(x => <option key={x.id} value={x.id}>{x.nome}{x.unidade ? ` (${x.unidade})` : ''}</option>)}
          </select>
          {bloqueio && <span className="note erro-txt" role="alert">{bloqueio}</span>}
          {!bloqueio && cpuSel && <span className="note">O preço vem desta CPU; a origem fica como CPU. Para digitar o preço, escolha “sem CPU”.</span>}
          {!cpuSel && it.cpu && statusCpu && <span className="note">{ROTULO_SITUACAO_CPU[statusCpu.situacao]}</span>}
          {cpuSel && statusCpu && statusCpu.situacao !== 'atual' && cpuSel.id === it.cpu && <span className="note">{ROTULO_SITUACAO_CPU[statusCpu.situacao]}</span>}
        </>
      );
    }
    if (cpuSel && c.k === 'origem') return <select className="in" value="cpu" disabled><option value="cpu">{ORIGENS.find(o => o.k === 'cpu')?.nome ?? 'CPU'}</option></select>;
    if (cpuSel && c.k === 'preco') {
      const campo = <input className="in numi" value={cpuDer?.preco == null ? '' : nf(cpuDer.preco, 2)} disabled readOnly aria-label="Preço vindo da CPU" />;
      return simbolo ? <div className="cur"><span>{simbolo}</span>{campo}</div> : campo;
    }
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
    const v = res[c.k as 'base' | 'trib' | 'parc' | 'ger' | 'fnacv' | 'fintv' | 'bdiv' | 'escv' | 'camv' | 'totesc'];
    const semFrete = (c.k === 'fnacv' || c.k === 'fintv' || c.k === 'bdiv' || c.k === 'escv') && v === null && res.base !== null;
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
            {editavel && <button className="btn primary" disabled={!mudou || salvando || !!bloqueio} onClick={salvar}>{salvando ? 'Salvando…' : 'Salvar'}</button>}
          </>
        )}
      </div>
    </Dialogo>
  );
}
