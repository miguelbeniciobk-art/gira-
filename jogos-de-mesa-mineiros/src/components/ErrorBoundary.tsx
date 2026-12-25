import { Component, type ReactNode } from 'react';

/** Um erro inesperado nunca deixa a tela em branco: a partida está salva e dá para voltar. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="login">
        <h1>Algo deu errado</h1>
        <p>O jogo parou nesta tela. Volte ao início para continuar.</p>
        <button className="btn primary" onClick={() => location.reload()}>Voltar ao início</button>
      </main>
    );
  }
}
