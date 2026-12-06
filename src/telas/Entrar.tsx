import { useEffect, useState, type FormEvent } from 'react';
import { supabase, configurado } from '../dados/supabase';
import { traduzErro } from '../dados/api';
import { metadadosAceite } from '../dominio/legal';
import { PLANOS } from '../landing/planos';
import { contaJaExiste, emailNaoConfirmado, ESPERA_REENVIO_S, formataContagem, segundosRestantes, traduzErroAuth } from '../dominio/confirmacaoEmail';

/** Plano escolhido na página inicial (?plano=gratis|individual|empresa). A conta só é criada depois de escolher o plano. */
const planoEscolhidoNaUrl = () => PLANOS.find(p => p.id === new URLSearchParams(window.location.search).get('plano')) ?? null;

/** Depois do cadastro (ou de um login sem e-mail confirmado): avisa do e-mail, mostra o cronômetro e libera o reenvio após 3 minutos. */
function ConfirmeEmail({ email, motivo, onOutroEmail, onEntrar }: { email: string; motivo: 'cadastro' | 'login'; onOutroEmail: () => void; onEntrar: () => void }) {
  // no login o e-mail já foi enviado há algum tempo: o reenvio fica liberado de imediato
  const [ate, setAte] = useState(() => Date.now() + (motivo === 'cadastro' ? ESPERA_REENVIO_S * 1000 : 0));
  const [agora, setAgora] = useState(() => Date.now());
  const [reenviando, setReenviando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(t); }, []);
  const restante = segundosRestantes(ate, agora);

  async function reenviar() {
    setReenviando(true); setAviso(null);
    const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: window.location.origin } });
    setReenviando(false);
    if (error) { setAviso({ tipo: 'erro', texto: traduzErroAuth(error.message) ?? error.message }); return; }
    setAviso({ tipo: 'ok', texto: 'Enviamos um novo e-mail de confirmação.' });
    setAte(Date.now() + ESPERA_REENVIO_S * 1000); setAgora(Date.now());
  }

  return (
    <div className="stack">
      <h1>Confirme seu e-mail</h1>
      <p>{motivo === 'cadastro' ? 'Enviamos um link de confirmação para' : 'Este e-mail ainda não foi confirmado:'} <b>{email}</b>.</p>
      <p className="note">Abra o link para ativar a conta e depois entre. O e-mail pode levar alguns minutos; confira também a caixa de spam.</p>
      {aviso && <div className={aviso.tipo === 'ok' ? 'banner ok' : 'banner'} role="alert">{aviso.texto}</div>}
      {restante > 0
        ? <p className="note" role="timer" aria-label="Tempo para reenviar o e-mail">Não chegou? Você poderá pedir um novo e-mail em <b>{formataContagem(restante)}</b>.</p>
        : <button type="button" className="btn primary" disabled={reenviando} onClick={reenviar}>{reenviando ? 'Enviando…' : 'Reenviar e-mail de confirmação'}</button>}
      <button type="button" className="linkbtn" onClick={onEntrar}>Já confirmei: entrar</button>
      <button type="button" className="linkbtn" onClick={onOutroEmail}>Usar outro e-mail</button>
    </div>
  );
}

export function Entrar() {
  const planoEscolhido = planoEscolhidoNaUrl();
  const [modo, setModo] = useState<'entrar' | 'cadastrar' | 'esqueci'>(() => new URLSearchParams(window.location.search).has('criar') ? 'cadastrar' : 'entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aceito, setAceito] = useState(false);
  const [aguardando, setAguardando] = useState<{ email: string; motivo: 'cadastro' | 'login' } | null>(null);   // painel "Confirme seu e-mail"
  const [jaTemConta, setJaTemConta] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault(); setMsg(null); setJaTemConta(false); setOcupado(true);
    if (modo === 'esqueci') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
      setOcupado(false);
      setMsg(error ? traduzErro(error.message) : 'Se houver uma conta com este e-mail, enviamos um link para criar uma nova senha. Confira sua caixa de entrada e o spam.');
      return;
    }
    const r = modo === 'entrar'
      ? await supabase.auth.signInWithPassword({ email, password: senha })
      : await supabase.auth.signUp({ email, password: senha, options: { emailRedirectTo: window.location.origin, data: { ...metadadosAceite(), plano_escolhido: planoEscolhido?.id } } });
    setOcupado(false);
    if (r.error) {
      if (modo === 'entrar' && emailNaoConfirmado(r.error.message)) setAguardando({ email, motivo: 'login' });
      else setMsg(traduzErro(r.error.message));
    } else if (modo === 'cadastrar' && !r.data.session) {
      if (contaJaExiste(r.data.user)) setJaTemConta(true);          // o servidor finge sucesso e não envia e-mail
      else setAguardando({ email, motivo: 'cadastro' });
    }
  }
  const titulo = { entrar: 'Entrar', cadastrar: 'Criar conta', esqueci: 'Esqueci minha senha' }[modo];
  const trocar = (m: typeof modo) => { setModo(m); setMsg(null); setJaTemConta(false); setAguardando(null); };

  if (aguardando) {
    return (
      <main style={{ display: 'grid', placeItems: 'center', minHeight: '100%', padding: 20 }}>
        <div className="card stack" style={{ width: 'min(380px,100%)', padding: 24 }}>
          <div className="brand"><i>FC</i><span>FCapEx</span></div>
          <ConfirmeEmail email={aguardando.email} motivo={aguardando.motivo} onEntrar={() => trocar('entrar')} onOutroEmail={() => { setAguardando(null); setSenha(''); }} />
        </div>
      </main>
    );
  }

  // cadastro sem plano escolhido: não mostra o formulário, leva à escolha do plano
  if (modo === 'cadastrar' && !planoEscolhido) {
    return (
      <main style={{ display: 'grid', placeItems: 'center', minHeight: '100%', padding: 20 }}>
        <div className="card stack" style={{ width: 'min(380px,100%)', padding: 24 }}>
          <div className="brand"><i>FC</i><span>FCapEx</span></div>
          <h1>Escolha seu plano</h1>
          <p className="note">Para criar a conta, escolha primeiro o plano. Você começa pelo Grátis ou escolhe um dos planos pagos.</p>
          <a className="btn primary" href="/#planos" style={{ textAlign: 'center' }}>Ver os planos</a>
          <button type="button" className="linkbtn" onClick={() => trocar('entrar')}>Já tenho conta: entrar</button>
          <a className="linkbtn" href="/" style={{ textAlign: 'center' }}>← Conhecer o FCapEx</a>
        </div>
      </main>
    );
  }

  return (
    <main style={{ display: 'grid', placeItems: 'center', minHeight: '100%', padding: 20 }}>
      <form className="card stack" style={{ width: 'min(380px,100%)', padding: 24 }} onSubmit={enviar}>
        <div className="brand"><i>FC</i><span>FCapEx</span></div>
        <h1>{titulo}</h1>
        {modo === 'cadastrar' && planoEscolhido && (
          <div className="plano-escolhido" role="note">
            <span>Plano escolhido: <b>{planoEscolhido.nome}</b> · <a href="/#planos">trocar</a></span>
            {planoEscolhido.id !== 'gratis' && <small>A contratação do plano {planoEscolhido.nome} é combinada por e-mail com a nossa equipe. Enquanto isso, sua conta começa no plano Grátis.</small>}
          </div>
        )}
        {modo === 'esqueci' && <p className="note">Informe o e-mail da sua conta. Vamos enviar um link para você escolher uma nova senha.</p>}
        {!configurado && <div className="banner">Supabase não configurado: defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env.</div>}
        <label className="stack" style={{ gap: 4 }}><span className="note">E-mail</span>
          <input className="in" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
        </label>
        {modo !== 'esqueci' && (
          <label className="stack" style={{ gap: 4 }}><span className="note">Senha</span>
            <input className="in" type="password" required minLength={modo === 'cadastrar' ? 8 : undefined} autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
            value={senha} onChange={e => setSenha(e.target.value)} />
          </label>
        )}
        {modo === 'cadastrar' && (
          <label className="aceite"><input type="checkbox" required checked={aceito} onChange={e => setAceito(e.target.checked)} aria-label="Li e aceito os Termos de Uso e a Política de Privacidade" />
            <span>Li e aceito os <a href="/termos" target="_blank" rel="noopener">Termos de Uso</a> e a <a href="/privacidade" target="_blank" rel="noopener">Política de Privacidade</a>.</span></label>
        )}
        {msg && <div className="banner" role="alert">{msg}</div>}
        {jaTemConta && (
          <div className="banner" role="alert">
            <b>Este e-mail já tem conta.</b> Nenhum e-mail novo foi enviado. Entre com a sua senha ou recupere o acesso.
            <div className="row" style={{ gap: 12, marginTop: 6 }}>
              <button type="button" className="linkbtn" onClick={() => trocar('entrar')}>Entrar</button>
              <button type="button" className="linkbtn" onClick={() => trocar('esqueci')}>Esqueci minha senha</button>
            </div>
          </div>
        )}
        <button className="btn primary" disabled={ocupado}>{modo === 'esqueci' ? 'Enviar link' : titulo}</button>
        {modo === 'entrar' && <button type="button" className="linkbtn" onClick={() => trocar('esqueci')}>Esqueci minha senha</button>}
        {modo === 'entrar'
          ? <a className="linkbtn" href="/#planos" style={{ textAlign: 'center' }}>Não tem conta? Escolha seu plano</a>
          : <button type="button" className="linkbtn" onClick={() => trocar('entrar')}>Voltar para entrar</button>}
        <div className="rodape-legal"><a href="/termos" target="_blank" rel="noopener">Termos de Uso</a><span>·</span><a href="/privacidade" target="_blank" rel="noopener">Privacidade</a></div>
        <a className="linkbtn" href="/" style={{ textAlign: 'center' }}>← Conhecer o FCapEx</a>
      </form>
    </main>
  );
}
