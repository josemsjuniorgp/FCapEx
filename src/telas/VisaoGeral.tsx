import { useEffect, useState } from 'react';
import { plural } from '../app/ui';
import { visaoGeral, type VisaoGeral as Dados } from '../dados/api';

const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const NOME_PLANO: Record<string, string> = { gratis: 'Grátis', individual: 'Individual', empresa: 'Empresa', ilimitado: 'Sem limites' };
const nomeMes = (m: string) => { const [a, mm] = m.split('-'); return `${mm}/${a.slice(2)}`; };

/** Indicadores da plataforma para quem opera: o que está crescendo, o que vence e o que pede atenção. */
export function VisaoGeral({ abrirEmpresa }: { abrirEmpresa: (empresaId: string) => void }) {
  const [d, setD] = useState<Dados | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    let vivo = true;
    visaoGeral().then(r => { if (vivo) { setD(r); setErro(''); } }, e => { if (vivo) setErro(e instanceof Error ? e.message : String(e)); });
    return () => { vivo = false; };
  }, []);

  if (erro) return <p className="note" role="alert" style={{ color: 'var(--err)' }}>{erro}</p>;
  if (!d) return <p className="note" role="status">Carregando a visão geral…</p>;
  const maxMes = Math.max(1, ...d.por_mes.map(m => Math.max(m.empresas, m.contas)));
  const planos = Object.entries(d.empresas.por_plano);

  return (
    <section aria-label="Visão geral" className="stack">
      <div className="kpis" style={{ borderRadius: 10, border: '1px solid var(--line)' }}>
        <div className="kpi"><small>Empresas ativas</small><b>{d.empresas.ativas}</b></div>
        <div className="kpi"><small>Contas de usuário</small><b>{d.contas.total}</b></div>
        <div className="kpi"><small>Novas empresas (30 dias)</small><b>{d.empresas.novas_30d}</b></div>
        <div className="kpi"><small>Novas contas (30 dias)</small><b>{d.contas.novas_30d}</b></div>
        <div className="kpi"><small>Chamados em aberto</small><b>{d.chamados_abertos}</b></div>
      </div>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }} aria-label="Situação das empresas">
        {planos.map(([p, n]) => <span key={p} className="pill p-info">{NOME_PLANO[p] ?? p}: {n}</span>)}
        <span className="pill p-warn"><i />Congeladas: {d.empresas.congeladas}</span>
        <span className="pill p-info">Pessoa física: {d.empresas.pessoa_fisica}</span>
        {d.empresas.vencidas !== undefined && <span className="pill p-warn"><i />Vencidas: {d.empresas.vencidas}</span>}
        <span className="pill p-err"><i />Excluídas: {d.empresas.excluidas}</span>
      </div>

      {d.vagas && d.vagas.empresas > 0 && (
        <div className="card" style={{ padding: 14 }}>
          <h2 style={{ margin: '0 0 4px', fontSize: 16 }}>Vagas do plano Empresa</h2>
          <p style={{ margin: 0 }}>{d.vagas.em_uso} de {d.vagas.contratadas} vagas em uso em {plural(d.vagas.empresas, 'empresa com contrato', 'empresas com contrato')}.</p>
        </div>
      )}

      <div className="card" style={{ padding: 14 }}>
        <h2 style={{ margin: '0 0 8px', fontSize: 16 }}>Cadastros nos últimos 6 meses</h2>
        <div role="img" aria-label="Empresas e contas criadas por mês" style={{ display: 'flex', gap: 14, alignItems: 'flex-end', height: 110 }}>
          {d.por_mes.map(m => (
            <div key={m.mes} style={{ flex: 1, textAlign: 'center' }} title={`${nomeMes(m.mes)}: ${m.empresas} empresas, ${m.contas} contas`}>
              <div style={{ display: 'flex', gap: 3, alignItems: 'flex-end', justifyContent: 'center', height: 80 }}>
                <div style={{ width: 14, height: `${(m.empresas / maxMes) * 100}%`, minHeight: m.empresas ? 3 : 0, background: 'var(--accent, #2563eb)' }} />
                <div style={{ width: 14, height: `${(m.contas / maxMes) * 100}%`, minHeight: m.contas ? 3 : 0, background: 'var(--muted, #94a3b8)' }} />
              </div>
              <small className="note">{nomeMes(m.mes)}</small>
            </div>
          ))}
        </div>
        <p className="note" style={{ margin: '6px 0 0' }}>Azul: empresas · cinza: contas de usuário.</p>
      </div>

      <div className="card" style={{ padding: 14 }}>
        <h2 style={{ margin: '0 0 6px', fontSize: 16 }}>Planos que vencem nos próximos 30 dias ({d.a_vencer.total})</h2>
        {!d.a_vencer.itens.length ? <p className="note" style={{ margin: 0 }}>Nenhum plano vence nos próximos 30 dias.</p> : (
          <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {d.a_vencer.itens.map(e => (
              <li key={e.id} className="row" style={{ padding: '4px 0', gap: 8 }}>
                <b style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{e.nome}</b>
                <span className="pill p-info">{NOME_PLANO[e.plano] ?? e.plano}{e.ciclo ? ` · ${e.ciclo === 'mensal' ? 'mensal' : 'anual'}` : ''}</span>
                <span className="note">vence em {dia(e.plano_fim)}</span>
                <button className="btn small" onClick={() => abrirEmpresa(e.id)}>Abrir empresa</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card" style={{ padding: 14 }}>
        <h2 style={{ margin: '0 0 6px', fontSize: 16 }}>Planos encerrados ({d.encerradas.total})</h2>
        {!d.encerradas.itens.length ? <p className="note" style={{ margin: 0 }}>Nenhuma empresa com plano encerrado.</p> : (
          <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {d.encerradas.itens.map(e => (
              <li key={e.id} className="row" style={{ padding: '4px 0', gap: 8 }}>
                <b style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{e.nome}</b>
                <span className="pill p-info">{NOME_PLANO[e.plano] ?? e.plano}</span>
                <span className="note">encerrou em {dia(e.plano_fim)}{e.exclusao_prevista ? ` · 3 meses em somente leitura até ${dia(e.exclusao_prevista)}` : ''}</span>
                <button className="btn small" onClick={() => abrirEmpresa(e.id)}>Abrir empresa</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
