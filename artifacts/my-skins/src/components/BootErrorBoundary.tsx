import { Component, type ErrorInfo, type ReactNode } from "react";

export class BootErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("My Skins failed to start", error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main style={{ minHeight: "100vh", background: "#080e1a", color: "#f8fafc", padding: 24, fontFamily: "sans-serif" }}>
        <h1 style={{ fontSize: 28, marginBottom: 12 }}>My Skins could not start</h1>
        <p>Please reload the page. If it stays blank, ask a grown-up to try again.</p>
        <p>Last inn siden på nytt. Hvis den fortsatt er tom, be en voksen prøve igjen.</p>
        <p>Vuelve a cargar la página. Si sigue en blanco, pide a una persona adulta que lo intente otra vez.</p>
      </main>
    );
  }
}
