import { Component, type ErrorInfo, type ReactNode } from 'react';
import { monitoramentoAtivo, registrarErro } from './monitoramento';

/** Rede de segurança: se uma tela quebrar, mostra uma mensagem em português em vez de uma página em branco e registra o erro. */
export class ErroGeral extends Component<{ children: ReactNode }, { erro: Error | null }> {
  state = { erro: null as Error | null };
  static getDerivedStateFromError(erro: Error) { return { erro }; }
  componentDidCatch(erro: Error, info: ErrorInfo) {
    registrarErro(erro, info.componentStack?.split('\n')[1]?.trim().slice(0, 80));
  }
  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <main style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', padding: 20 }}>
        <section className="card stack" style={{ maxWidth: 460, padding: 24 }} role="alert">
          <div className="brand"><i>FC</i><span>FCapEx</span></div>
          <h1>Algo deu errado</h1>
          <p>Ocorreu um erro inesperado nesta tela. {monitoramentoAtivo() ? 'Já registramos o problema para a nossa equipe.' : ''} Seus dados salvos não foram afetados.</p>
          <div className="row">
            <button className="btn primary" onClick={() => window.location.reload()}>Recarregar a página</button>
            <button className="btn" onClick={() => { window.location.href = '/'; }}>Voltar ao início</button>
          </div>
        </section>
      </main>
    );
  }
}
