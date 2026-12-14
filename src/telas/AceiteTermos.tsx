import { useState, type FormEvent } from 'react';
import { useSessao } from '../app/Sessao';
import { supabase } from '../dados/supabase';
import { traduzErro } from '../dados/api';
import { dataPorExtenso, metadadosAceite, RESUMO_MUDANCAS, VERSAO_TERMOS } from '../dominio/legal';

/**
 * Aparece depois do login quando a conta ainda não aceitou a versão vigente dos Termos e da Política
 * (a versão mudou, ou a conta veio de um convite e nunca aceitou). Só segue depois de aceitar; o aceite fica gravado na conta.
 */
export function AceiteTermos() {
  const { sessao, sair } = useSessao();
  const [aceito, setAceito] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const jaAceitouAntes = !!sessao?.user.user_metadata?.termos_versao;

  async function aceitar(e: FormEvent) {
    e.preventDefault(); setMsg(null); setOcupado(true);
    const { error } = await supabase.auth.updateUser({ data: metadadosAceite() });
    setOcupado(false);
    if (error) setMsg(traduzErro(error.message));
    // sem erro: a sessão é atualizada e o sistema abre sozinho
  }

  return (
    <main style={{ display: 'grid', placeItems: 'center', minHeight: '100%', padding: 20 }}>
      <form className="card stack" style={{ width: 'min(520px,100%)', padding: 24 }} onSubmit={aceitar}>
        <div className="brand"><i>FC</i><span>FCapEx</span></div>
        <h1>{jaAceitouAntes ? 'Atualizamos os Termos de Uso' : 'Aceite os Termos de Uso'}</h1>
        <p className="note">Versão de {dataPorExtenso(VERSAO_TERMOS)} · {sessao?.user.email}</p>
        <p>{jaAceitouAntes
          ? 'Mudamos os Termos de Uso e a Política de Privacidade. Para continuar usando o FCapEx, leia o que mudou e aceite a nova versão.'
          : 'Para usar o FCapEx, leia os Termos de Uso e a Política de Privacidade e aceite.'}</p>
        {jaAceitouAntes && (
          <div>
            <b>O que mudou</b>
            <ul data-testid="mudancas-termos" style={{ margin: '6px 0 0', paddingLeft: 20 }}>
              {RESUMO_MUDANCAS.map(m => <li key={m}>{m}</li>)}
            </ul>
          </div>
        )}
        <p className="note">Leia os textos completos: <a href="/termos" target="_blank" rel="noopener">Termos de Uso</a> · <a href="/privacidade" target="_blank" rel="noopener">Política de Privacidade</a>.</p>
        <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          <input type="checkbox" checked={aceito} onChange={e => setAceito(e.target.checked)} required />
          <span>Li e aceito os Termos de Uso e a Política de Privacidade</span>
        </label>
        {msg && <div className="banner" role="alert">{msg}</div>}
        <button className="btn primary" disabled={ocupado || !aceito}>Aceitar e continuar</button>
        <button type="button" className="linkbtn" onClick={sair}>Não aceito, sair</button>
        <p className="note">Se não concordar, você pode pedir a exportação e a exclusão dos seus dados escrevendo para o contato indicado nos Termos.</p>
      </form>
    </main>
  );
}
