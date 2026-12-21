import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSessao } from '../app/Sessao';
import { dataHora, useAviso, Vazio } from '../app/ui';
import { abrirChamado, listarChamados, type Chamado } from '../dados/api';

/**
 * Chamados: o cliente fala com a equipe do FCapEx sem sair do sistema. O chamado fica gravado, a equipe recebe por e-mail e responde
 * para o e-mail da pessoa; quando o assunto termina, a equipe marca como resolvido e a situação muda aqui.
 * Vale para empresa congelada ou com plano encerrado também.
 */
export function Chamados() {
  const { empresa, sessao, ehAdmin } = useSessao();
  const avisar = useAviso();
  const [lista, setLista] = useState<Chamado[] | null>(null);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [assunto, setAssunto] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!empresa) return;
    try { setLista(await listarChamados(empresa.id)); setErroLista(null); }
    catch (x) { setLista([]); setErroLista((x as Error).message); }
  }, [empresa]);
  useEffect(() => { carregar(); }, [carregar]);
  if (!empresa) return null;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true); setErro(null);
    try {
      const numero = await abrirChamado(empresa!.id, assunto.trim(), mensagem.trim());
      avisar(`Chamado #${numero} enviado. A resposta chega no seu e-mail.`);
      setAssunto(''); setMensagem(''); carregar();
    } catch (x) { setErro((x as Error).message); }
    setEnviando(false);
  }
  const email = sessao?.user.email ?? '';

  return (
    <div className="stack" style={{ maxWidth: 800 }}>
      <div className="row"><h1>Chamados · {empresa.nome}</h1></div>
      <p className="note">Dúvida, problema ou pedido? Abra um chamado: a equipe do FCapEx recebe na hora e responde por e-mail para <b>{email}</b>. Quando o assunto terminar, o chamado aparece aqui como <b>resolvido</b>.</p>

      <form className="card stack form-chamado" style={{ padding: 16 }} onSubmit={enviar}>
        <label className="fld">Assunto
          <input className="in" required minLength={3} maxLength={120} value={assunto} onChange={e => setAssunto(e.target.value)} placeholder="Resuma em uma frase" />
        </label>
        <label className="fld">Mensagem
          <textarea className="in" required minLength={3} maxLength={4000} rows={9} value={mensagem} onChange={e => setMensagem(e.target.value)} placeholder="Conte o que aconteceu ou o que você precisa. Não envie senhas." />
        </label>
        {erro && <div className="banner" role="alert">{erro}</div>}
        <div className="row"><span className="spacer" />
          <button className="btn primary" disabled={enviando || assunto.trim().length < 3 || mensagem.trim().length < 3}>{enviando ? 'Enviando…' : 'Enviar chamado'}</button>
        </div>
      </form>

      <h2 style={{ marginBottom: 0 }}>{ehAdmin ? 'Chamados da empresa' : 'Seus chamados'}</h2>
      {erroLista && <div className="banner" role="alert">{erroLista}</div>}
      {lista && !lista.length && !erroLista && <Vazio>Nenhum chamado até agora.</Vazio>}
      {lista?.map(c => (
        <div key={c.id} className="card" style={{ padding: 14 }} aria-label={`Chamado ${c.numero}`}>
          <div className="row">
            <b>#{c.numero} · {c.assunto}</b><span className="spacer" />
            <span className={'pill ' + (c.status === 'resolvido' ? 'p-ok' : 'p-warn')}>{c.status === 'resolvido' ? 'resolvido' : 'aberto'}</span>
          </div>
          <div className="note">{dataHora(c.criado_em)}{ehAdmin && c.email !== email ? ` · ${c.email}` : ''}{c.resolvido_em ? ` · resolvido em ${dataHora(c.resolvido_em)}` : ''}</div>
          <p style={{ whiteSpace: 'pre-wrap', margin: '8px 0 0' }}>{c.mensagem}</p>
        </div>
      ))}
    </div>
  );
}
