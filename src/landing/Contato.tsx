import { useState, type FormEvent } from 'react';
import { enviarContato } from '../dados/api';
import { INTERESSES } from './conteudo';

/** Formulário "Pedir demonstração / Fale conosco". O pedido vai para o servidor, que grava e avisa por e-mail. */
export function Contato({ interesse, onInteresse }: { interesse: string; onInteresse: (v: string) => void }) {
  const [f, setF] = useState({ nome: '', email: '', empresa: '', telefone: '', usuarios: '', mensagem: '', privacidade: false, site: '' });
  const [estado, setEstado] = useState<'livre' | 'enviando' | 'ok'>('livre');
  const [erro, setErro] = useState<string | null>(null);
  const campo = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(x => ({ ...x, [k]: e.target.value }));

  async function enviar(e: FormEvent) {
    e.preventDefault(); setErro(null); setEstado('enviando');
    try { await enviarContato({ ...f, interesse }); setEstado('ok'); }
    catch (x) { setErro((x as Error).message); setEstado('livre'); }
  }

  if (estado === 'ok') {
    return (
      <div className="lp-form lp-form-ok" role="status">
        <h3>Pedido recebido</h3>
        <p>Obrigado! Vamos responder por e-mail, no endereço que você informou.</p>
      </div>
    );
  }
  return (
    <form className="lp-form" onSubmit={enviar}>
      <label>Nome<input required minLength={2} maxLength={120} autoComplete="name" value={f.nome} onChange={campo('nome')} /></label>
      <label>E-mail<input required type="email" maxLength={200} autoComplete="email" value={f.email} onChange={campo('email')} /></label>
      <div className="lp-form-2">
        <label>Empresa <span>(opcional)</span><input maxLength={160} autoComplete="organization" value={f.empresa} onChange={campo('empresa')} /></label>
        <label>Telefone ou WhatsApp <span>(opcional)</span><input type="tel" maxLength={40} autoComplete="tel" value={f.telefone} onChange={campo('telefone')} /></label>
      </div>
      <div className="lp-form-2">
        <label>Assunto
          <select value={interesse} onChange={e => onInteresse(e.target.value)}>
            {INTERESSES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
        </label>
        <label>Número de usuários <span>(opcional)</span><input type="number" min={1} max={100000} inputMode="numeric" value={f.usuarios} onChange={campo('usuarios')} /></label>
      </div>
      <label>Mensagem <span>(opcional)</span><textarea rows={4} maxLength={2000} value={f.mensagem} onChange={campo('mensagem')} /></label>
      {/* campo-isca contra robôs: invisível para pessoas */}
      <div className="lp-isca" aria-hidden="true"><label>Não preencha<input tabIndex={-1} autoComplete="off" value={f.site} onChange={campo('site')} /></label></div>
      <label className="lp-aceite">
        <input type="checkbox" required checked={f.privacidade} onChange={e => setF(x => ({ ...x, privacidade: e.target.checked }))} />
        <span>Concordo que o FCapEx use estes dados para responder ao meu pedido, conforme a <a href="/privacidade" target="_blank" rel="noopener">Política de Privacidade</a>.</span>
      </label>
      {erro && <p className="lp-erro" role="alert">{erro}</p>}
      <button className="lp-btn lp-btn-p lp-btn-g" disabled={estado === 'enviando'}>{estado === 'enviando' ? 'Enviando…' : 'Enviar pedido'}</button>
    </form>
  );
}
