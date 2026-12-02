import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSessao } from '../app/Sessao';
import { brl, Confirmar, Dialogo, plural, useAcao, Vazio } from '../app/ui';
import {
  atualizarLinhaOpex, criarOrcamentoOpex, excluirLinhasOpex, excluirOrcamentoOpex, inserirLinhasOpex, listarLinhasOpex, listarOrcamentosOpex,
  renomearOrcamentoOpex, type OrcamentoOpex, type Projeto,
} from '../dados/api';
import { opexAnualBase, type LinhaEstudo } from '../dominio/viabilidade';
import { GradeEstudo } from './GradeEstudo';

/**
 * Aba OpEx do projeto: o montador de OpEx. Cada orçamento de OpEx é uma lista de custos de operação (pessoal, energia,
 * manutenção…) com os mesmos campos do OpEx do estudo. Os estudos do projeto escolhem quais orçamentos usar.
 */
export function AbaOpex({ projeto, podeEditar, onMudou }: { projeto: Projeto; podeEditar: boolean; onMudou: () => void }) {
  const { empresa, parametrosDe } = useSessao();
  const acao = useAcao();
  const [busca, setBusca] = useSearchParams();
  const abertoId = busca.get('o');
  const [orcs, setOrcs] = useState<OrcamentoOpex[]>([]);
  const [linhas, setLinhas] = useState<Record<string, LinhaEstudo[]>>({});
  const [carregado, setCarregado] = useState(false);
  const [novo, setNovo] = useState(false);
  const [renomear, setRenomear] = useState<OrcamentoOpex | null>(null);
  const [apagar, setApagar] = useState<OrcamentoOpex | null>(null);
  const par = parametrosDe(projeto.id);

  const carregar = useCallback(async () => {
    if (!empresa) return;
    const todos = (await listarOrcamentosOpex(empresa.id)).filter(o => o.projeto_id === projeto.id);
    setOrcs(todos); setLinhas(await listarLinhasOpex(todos.map(o => o.id))); setCarregado(true);
  }, [empresa, projeto.id]);
  useEffect(() => { carregar(); }, [carregar]);

  if (!empresa || !par) return <p className="note">Carregando…</p>;
  const aberto = orcs.find(o => o.id === abertoId) ?? null;
  const abrir = (id: string | null) => setBusca(id ? { o: id } : {});

  // ------------------------------------------------------------ editor de um orçamento
  if (aberto) {
    const ls = linhas[aberto.id] ?? [];
    const troca = (f: (l: LinhaEstudo[]) => LinhaEstudo[]) => setLinhas(m => ({ ...m, [aberto.id]: f(m[aberto.id] ?? []) }));
    const salvarLinha = async (lid: string, c: Partial<LinhaEstudo>) => {
      const antes = ls.find(l => l.id === lid);
      if (!antes) return;
      troca(x => x.map(l => (l.id === lid ? { ...l, ...c } : l)));
      if (!(await acao(() => atualizarLinhaOpex(lid, c)))) troca(x => x.map(l => (l.id === lid ? antes : l)));
    };
    const inserirLinha = async (depoisDe: string | null) => {
      const idx = depoisDe ? ls.findIndex(l => l.id === depoisDe) : ls.length - 1;
      const a = ls[idx]?.posicao ?? 0, b = ls[idx + 1]?.posicao;
      const nova: LinhaEstudo = {
        id: crypto.randomUUID(), secao: 'opex', posicao: b === undefined ? a + 1 : (a + b) / 2, titulo: false, item: '', descricao: '',
        comportamento: 'fixo', unidade: '', quantidade: null, preco: null, moeda: 'BRL', anoInicio: null, anoFim: null, reajuste: 0, deducao: 0, origem: '',
      };
      if (await acao(() => inserirLinhasOpex(empresa.id, aberto.id, [nova]))) troca(x => [...x, nova].sort((p, q) => p.posicao - q.posicao));
    };
    const excluirLinha = async (lid: string) => {
      if (await acao(() => excluirLinhasOpex([lid]))) troca(x => x.filter(l => l.id !== lid));
    };
    return (
      <div className="stack pag-padrao">
        <div className="row">
          <button className="btn" onClick={() => { abrir(null); onMudou(); }}>‹ Orçamentos de OpEx</button>
          <h2 style={{ margin: 0 }}>{aberto.nome}</h2><span className="spacer" />
          {podeEditar && <button className="btn" onClick={() => setRenomear(aberto)}>Renomear</button>}
        </div>
        <p className="note" style={{ maxWidth: 860, margin: 0 }}>
          Custos de operação deste orçamento: quantidade por ano × preço × câmbio do projeto. Anos inicial e final contam desde o ano 1 do projeto;
          <b> vazios = toda a operação</b> do estudo que usar o orçamento. "Variável" acompanha a rampa de partida.
        </p>
        <GradeEstudo secao="opex" linhas={ls} moedas={par.moedas} cambio={par.p.cambio} editavel={podeEditar}
          onSalvar={salvarLinha} onInserir={inserirLinha} onExcluir={excluirLinha} />
        {renomear && <Renomear orc={renomear} onFechar={() => setRenomear(null)} onSalvo={carregar} />}
      </div>
    );
  }

  // ------------------------------------------------------------ lista de orçamentos
  return (
    <div className="stack pag-padrao" style={{ maxWidth: 1180 }}>
      <div className="row"><h2 style={{ margin: 0 }}>Orçamentos de OpEx do projeto</h2><span className="spacer" />
        {podeEditar && <button className="btn primary" onClick={() => setNovo(true)}>Novo orçamento de OpEx</button>}</div>
      <p className="note" style={{ maxWidth: 860, margin: 0 }}>
        O OpEx é o custo de operar o ativo depois da obra (pessoal, energia, manutenção, insumos, seguros…). Monte aqui quantos orçamentos precisar;
        os estudos do Modelo de Negócio escolhem quais usar, como fazem com os Mapas de Preços do CapEx.
      </p>
      {carregado && !orcs.length && <Vazio>Nenhum orçamento de OpEx ainda. {podeEditar ? 'Use "Novo orçamento de OpEx" para começar.' : ''}</Vazio>}
      <div className="cards">
        {orcs.map(o => {
          const ls = linhas[o.id] ?? [], a = opexAnualBase(ls, par.p.cambio);
          return (
            <article key={o.id} className="card px-card">
              <div><strong>{o.nome}</strong><div className="note">{plural(ls.filter(l => !l.titulo).length, 'linha', 'linhas')}</div></div>
              <div className="tot">{brl(a.total)} / ano</div>
              <span className="note">Fixo {brl(a.fixo)} · Variável {brl(a.variavel)} (ano cheio, sem rampa nem reajuste)</span>
              <div className="row acoes-card"><span className="spacer" />
                {podeEditar && <button className="btn small" onClick={() => setRenomear(o)}>Renomear</button>}
                {podeEditar && <button className="btn small danger" onClick={() => setApagar(o)}>Excluir</button>}
                <button className="btn small primary" onClick={() => abrir(o.id)}>Abrir</button>
              </div>
              {apagar?.id === o.id && (
                <Confirmar msg={<>Excluir o orçamento <b>{o.nome}</b> e as linhas dele? Estudos que o usam deixam de contar esse OpEx.</>} sim="Excluir orçamento"
                  onSim={async () => { setApagar(null); if (await acao(() => excluirOrcamentoOpex(o.id), 'Orçamento de OpEx excluído.')) { await carregar(); onMudou(); } }}
                  onNao={() => setApagar(null)} />
              )}
            </article>
          );
        })}
      </div>
      {novo && <Novo projeto={projeto} onFechar={() => setNovo(false)} onCriado={async id => { setNovo(false); await carregar(); onMudou(); abrir(id); }} />}
      {renomear && <Renomear orc={renomear} onFechar={() => setRenomear(null)} onSalvo={carregar} />}
    </div>
  );
}

function Novo({ projeto, onFechar, onCriado }: { projeto: Projeto; onFechar: () => void; onCriado: (id: string) => void }) {
  const { empresa } = useSessao();
  const acao = useAcao();
  const [nome, setNome] = useState('OpEx base');
  async function criar() {
    if (!empresa || !nome.trim()) return;
    let id = '';
    if (await acao(async () => { id = await criarOrcamentoOpex(empresa.id, projeto.id, nome); }, 'Orçamento de OpEx criado.')) onCriado(id);
  }
  return (
    <Dialogo titulo="Novo orçamento de OpEx" onFechar={onFechar}>
      <label className="fld">Nome do orçamento
        <input className="in" autoFocus value={nome} maxLength={120} onChange={e => setNome(e.target.value)} onKeyDown={e => e.key === 'Enter' && criar()}
          placeholder="ex.: Operação e manutenção" aria-label="Nome do orçamento de OpEx" /></label>
      <div className="row"><span className="spacer" /><button className="btn" onClick={onFechar}>Cancelar</button>
        <button className="btn primary" disabled={!nome.trim()} onClick={criar}>Criar orçamento</button></div>
    </Dialogo>
  );
}

function Renomear({ orc, onFechar, onSalvo }: { orc: OrcamentoOpex; onFechar: () => void; onSalvo: () => void }) {
  const acao = useAcao();
  const [nome, setNome] = useState(orc.nome);
  async function salvar() {
    if (nome.trim() && await acao(() => renomearOrcamentoOpex(orc.id, nome), 'Orçamento renomeado.')) { onSalvo(); onFechar(); }
  }
  return (
    <Dialogo titulo="Renomear orçamento de OpEx" onFechar={onFechar}>
      <label className="fld">Nome
        <input className="in" autoFocus value={nome} maxLength={120} onChange={e => setNome(e.target.value)} onKeyDown={e => e.key === 'Enter' && salvar()} aria-label="Novo nome" /></label>
      <div className="row"><span className="spacer" /><button className="btn" onClick={onFechar}>Cancelar</button>
        <button className="btn primary" disabled={!nome.trim()} onClick={salvar}>Salvar</button></div>
    </Dialogo>
  );
}
