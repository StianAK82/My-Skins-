import { Component, type ErrorInfo, type ReactNode } from "react";

export class BootErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean; message: string; stack: string }> {
  state = { failed: false, message: "", stack: "" };

  static getDerivedStateFromError(error: Error) {
    return { failed: true, message: error.message, stack: (error.stack ?? "").split("\n").slice(0, 4).join("\n") };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("My Skins failed to start", error, info.componentStack);
    const buildId = (window as Window & { __MYSKINS_BUILD_ID__?: string }).__MYSKINS_BUILD_ID__ ?? "unknown";
    void fetch("/api/client-errors", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        buildId,
        message: error.message,
        stack: (error.stack ?? "").split("\n").slice(0, 4).join("\n"),
        path: window.location.pathname,
      }),
    }).catch(() => undefined);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const buildId = (window as Window & { __MYSKINS_BUILD_ID__?: string }).__MYSKINS_BUILD_ID__ ?? "unknown";
    return (
      <main style={{ minHeight: "100vh", background: "#080e1a", color: "#f8fafc", padding: 24, fontFamily: "sans-serif" }}>
        <h1 style={{ fontSize: 28, marginBottom: 12 }}>My Skins could not start</h1>
        <p>Please reload the page. If it stays blank, ask a grown-up to try again.</p>
        <details style={{ marginTop: 16 }}>
          <summary>Details</summary>
          <pre style={{ whiteSpace: "pre-wrap", fontSize: 12 }}>Build {buildId}{"\n"}{this.state.message}{"\n"}{this.state.stack}</pre>
        </details>
      </main>
    );
  }
}
