import { useState } from 'react';
import { useSessao } from '../app/Sessao';
import { Dialogo, useAcao } from '../app/ui';
import { copiarParametros, type ParteParametros, type Projeto } from '../dados/api';

const ROTULO: Record<ParteParametros, [string, string]> = {
  moedas: ['Moedas e câmbio', 'valores de câmbio de cada moeda'],
  tributos: ['Tributos', 'alíquotas e onde se aplicam'],
  fretes: ['Fretes', 'fretes nacionais e internacionais'],
  bdis: ['BDIs', 'composições de BDI'],
  cpus: ['CPUs', 'composições de preços unitários, com os insumos'],
  maturidade: ['Fase e classe AACE', 'fase e classe do projeto (maturidade)'],
};

/**
 * "Copiar de outro projeto": copia VALORES (sem vínculo) de outro projeto — ou do padrão da empresa — para o projeto atual.
 * Itens com o mesmo nome são atualizados no lugar; os que faltam são criados; nada é apagado. Depois é só editar.
 */
export function CopiarDeProjeto({ destino, projetos, partes, onFechar }: {
  destino: Projeto; projetos: Projeto[]; partes: ParteParametros[]; onFechar: () => void;
}) {
  const { recarregarParametros } = useSessao();
  const acao = useAcao();
  const outros = projetos.filter(p => p.id !== destino.id);
  const podePadrao = !(partes.length === 1 && partes[0] === 'maturidade');   // maturidade só vem de outro projeto
  const [origem, setOrigem] = useState<string>(podePadrao && !outros.length ? '' : outros[0]?.id ?? '');
  const [marcadas, setMarcadas] = useState<Set<ParteParametros>>(new Set(partes));
  const alternar = (p: ParteParametros, sim: boolean) => setMarcadas(m => { const n = new Set(m); if (sim) n.add(p); else n.delete(p); return n; });
  async function copiar() {
    const lista = partes.filter(p => marcadas.has(p));
    if (await acao(() => copiarParametros(destino.id, origem || null, lista), 'Dados copiados. Agora são só deste projeto: edite o que quiser.')) {
      await recarregarParametros(); onFechar();
    }
  }
  return (
    <Dialogo titulo={`Copiar para ${destino.nome}`} onFechar={onFechar} ajuda="copiarDeProjeto">
      <label className="fld">Copiar de
        <select value={origem} onChange={e => setOrigem(e.target.value)} aria-label="Origem da cópia">
          {podePadrao && <option value="">Padrão da empresa</option>}
          {outros.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select></label>
      {partes.length > 1 && (
        <fieldset className="fld estudo-tipo"><legend>O que copiar</legend>
          {partes.map(p => (
            <label key={p} className="row"><input type="checkbox" checked={marcadas.has(p)} onChange={e => alternar(p, e.target.checked)} />
              <span><b>{ROTULO[p][0]}</b> — {ROTULO[p][1]}</span></label>
          ))}
        </fieldset>
      )}
      <p className="note">É uma <b>cópia</b>: depois de copiar, mudar aqui não altera o outro projeto, e vice-versa. Itens com o mesmo nome são atualizados;
        os que não existem são criados; <b>nada é apagado</b>.</p>
      <div className="row"><span className="spacer" /><button className="btn" onClick={onFechar}>Cancelar</button>
        <button className="btn primary" disabled={!marcadas.size || (!origem && !podePadrao)} onClick={copiar}>Copiar</button></div>
    </Dialogo>
  );
}
