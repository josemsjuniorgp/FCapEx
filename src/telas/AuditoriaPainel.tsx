import { useCallback, useEffect, useState } from 'react';
import { dataHora, plural, Vazio } from '../app/ui';
import { listarAuditoria, type ListaAuditoria } from '../dados/api';
import { ACOES_AUDITORIA, detalhesDaAcao, rotuloDaAcao, type RegistroAuditoria } from '../dominio/auditoria';

const POR_PAGINA = 50;

/** O que cada operador fez nas empresas dos clientes: ações que mudam algo e aberturas de empresa. Só leitura, ninguém apaga. */
export function AuditoriaPainel({ abrirEmpresa }: { abrirEmpresa: (empresaId: string) => void }) {
  const [acao, setAcao] = useState('');
  const [itens, setItens] = useState<RegistroAuditoria[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async (de: number) => {
    try {
      const r: ListaAuditoria = await listarAuditoria({ acao, limite: POR_PAGINA, deslocamento: de });
      setErro(''); setTotal(r.total);
      setItens(a => (de === 0 ? r.itens : [...a, ...r.itens]));
    } catch (e) { setErro(e instanceof Error ? e.message : String(e)); }
  }, [acao]);
  useEffect(() => { carregar(0); }, [carregar]);

  return (
    <section aria-label="Auditoria" className="stack">
      <p className="note">Registro de tudo o que foi feito nas empresas dos clientes por quem opera a plataforma, inclusive cada vez que uma empresa foi aberta. Só leitura: nada daqui é alterado nem apagado.</p>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <label className="note" htmlFor="aud-acao">Tipo de ação</label>
        <select id="aud-acao" className="in" value={acao} onChange={e => { setAcao(e.target.value); setItens([]); setTotal(null); }}>
          <option value="">Todas</option>
          {ACOES_AUDITORIA.map(([k, nome]) => <option key={k} value={k}>{nome}</option>)}
        </select>
        {total !== null && <span className="note">{plural(total, 'registro', 'registros')}</span>}
      </div>
      {erro && <p className="note" role="alert" style={{ color: 'var(--err)' }}>{erro}</p>}
      {total === 0 && <Vazio>Nenhum registro{acao ? ' para esta ação' : ' ainda'}.</Vazio>}
      {itens.map(r => {
        const linhas = detalhesDaAcao(r);
        return (
          <article key={r.id} className="card" style={{ padding: 12 }} aria-label={`Registro ${r.id}`}>
            <div className="row" style={{ gap: 8 }}>
              <b style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{rotuloDaAcao(r.acao, r.detalhes)}{r.empresa_nome ? ` · ${r.empresa_nome}` : ''}</b>
              <span className="note">{dataHora(r.criado_em)}</span>
            </div>
            <div className="note">Por {r.operador_email ?? 'conta removida'}{r.empresa_id && !r.empresa_existe ? ' · a empresa não existe mais' : ''}</div>
            {linhas.length > 0 && <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{linhas.map((l, i) => <li key={i}>{l}</li>)}</ul>}
            {r.empresa_id && r.empresa_existe && r.acao !== 'abrir_empresa' && (
              <div className="row" style={{ marginTop: 6 }}><button className="btn small" onClick={() => abrirEmpresa(r.empresa_id!)}>Abrir empresa</button></div>
            )}
          </article>
        );
      })}
      {total !== null && itens.length < total && <button className="btn" onClick={() => carregar(itens.length)}>Ver mais registros</button>}
    </section>
  );
}
