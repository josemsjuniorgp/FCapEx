import { formatarCep, formatarDocumento, UFS, type CompradorForm } from '../dominio/notaFiscal';

/**
 * Campos de quem recebe a nota fiscal (nome ou razão social, CPF/CNPJ, e-mail e endereço). Só quem opera a plataforma vê.
 * `prefixo` deixa os rótulos distintos quando há mais de um formulário na tela (ex.: nova cobrança e edição de uma cobrança paga).
 */
export function CompradorCampos({ valor, onMudar, prefixo }: { valor: CompradorForm; onMudar: (v: CompradorForm) => void; prefixo: string }) {
  const e = valor.endereco;
  const raiz = (campo: 'nome' | 'documento' | 'email', v: string) => onMudar({ ...valor, [campo]: v });
  const end = (campo: keyof CompradorForm['endereco'], v: string) => onMudar({ ...valor, endereco: { ...e, [campo]: v } });
  const nome = (r: string) => `${r}${prefixo ? ` (${prefixo})` : ''}`;
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
        <label className="fld" style={{ flex: '2 1 240px' }}>Nome ou razão social
          <input aria-label={nome('Nome ou razão social')} className="in" autoComplete="off" maxLength={150} value={valor.nome} onChange={x => raiz('nome', x.target.value)} /></label>
        <label className="fld" style={{ flex: '1 1 170px' }}>CPF ou CNPJ
          <input aria-label={nome('CPF ou CNPJ')} className="in" inputMode="text" autoComplete="off" maxLength={18} value={valor.documento}
            onChange={x => raiz('documento', x.target.value)} onBlur={x => raiz('documento', formatarDocumento(x.target.value))} /></label>
      </div>
      <label className="fld">E-mail para receber a nota
        <input aria-label={nome('E-mail para receber a nota')} className="in" type="email" autoComplete="off" maxLength={200} value={valor.email} onChange={x => raiz('email', x.target.value)} /></label>
      <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
        <label className="fld" style={{ flex: '1 1 120px' }}>CEP
          <input aria-label={nome('CEP')} className="in" inputMode="numeric" autoComplete="off" maxLength={9} value={e.cep}
            onChange={x => end('cep', x.target.value)} onBlur={x => end('cep', formatarCep(x.target.value))} /></label>
        <label className="fld" style={{ flex: '3 1 240px' }}>Rua
          <input aria-label={nome('Rua')} className="in" autoComplete="off" maxLength={150} value={e.logradouro} onChange={x => end('logradouro', x.target.value)} /></label>
        <label className="fld" style={{ flex: '1 1 90px' }}>Número
          <input aria-label={nome('Número')} className="in" autoComplete="off" maxLength={20} value={e.numero} onChange={x => end('numero', x.target.value)} /></label>
      </div>
      <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
        <label className="fld" style={{ flex: '1 1 160px' }}>Complemento
          <input aria-label={nome('Complemento')} className="in" autoComplete="off" maxLength={100} value={e.complemento} onChange={x => end('complemento', x.target.value)} /></label>
        <label className="fld" style={{ flex: '1 1 160px' }}>Bairro
          <input aria-label={nome('Bairro')} className="in" autoComplete="off" maxLength={100} value={e.bairro} onChange={x => end('bairro', x.target.value)} /></label>
        <label className="fld" style={{ flex: '1 1 160px' }}>Cidade
          <input aria-label={nome('Cidade')} className="in" autoComplete="off" maxLength={100} value={e.cidade} onChange={x => end('cidade', x.target.value)} /></label>
        <label className="fld" style={{ flex: '0 1 90px' }}>Estado
          <select aria-label={nome('Estado')} value={e.uf.toUpperCase()} onChange={x => end('uf', x.target.value)}>
            <option value="">UF</option>
            {UFS.map(u => <option key={u} value={u}>{u}</option>)}
          </select></label>
      </div>
    </div>
  );
}
