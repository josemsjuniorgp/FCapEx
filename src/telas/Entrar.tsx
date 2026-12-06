import { useState, type FormEvent } from 'react';
import { supabase, configurado } from '../dados/supabase';
import { traduzErro } from '../dados/api';
import { metadadosAceite } from '../dominio/legal';
import { PLANOS } from '../landing/planos';

/** Plano escolhido na página inicial (?plano=gratis|individual|empresa). A conta só é criada depois de escolher o plano. */
const planoEscolhidoNaUrl = () => PLANOS.find(p => p.id === new URLSearchParams(window.location.search).get('plano')) ?? null;

export function Entrar() {
  const planoEscolhido = planoEscolhidoNaUrl();
  const [modo, setModo] = useState<'entrar' | 'cadastrar' | 'esqueci'>(() => new URLSearchParams(window.location.search).has('criar') ? 'cadastrar' : 'entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aceito, setAceito] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault(); setMsg(null); setOcupado(true);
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
    if (r.error) setMsg(traduzErro(r.error.message));
    else if (modo === 'cadastrar' && !r.data.session) setMsg('Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre.');
  }
  const titulo = { entrar: 'Entrar', cadastrar: 'Criar conta', esqueci: 'Esqueci minha senha' }[modo];
  const trocar = (m: typeof modo) => { setModo(m); setMsg(null); };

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
