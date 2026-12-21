import { Component, type ReactNode, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import { resolveInitialCharacterSet } from "./components/3d/character-style";
import "./index.css";

const root = document.getElementById("root") as HTMLElement;

class ModelError extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError(error: unknown) {
    if (!(error instanceof Error) || !error.message.includes("/models/realistik/")) throw error;
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main role="alert">
        <p>Model watak Realistik gagal dimuatkan. Semak sambungan dan cuba lagi.</p>
        <button type="button" onClick={() => window.location.reload()}>
          Muat semula
        </button>
      </main>
    ) : (
      this.props.children
    );
  }
}
void resolveInitialCharacterSet().then(() => {
  createRoot(root).render(
    <StrictMode>
      <ModelError>
        <App />
      </ModelError>
    </StrictMode>,
  );
});

if (import.meta.env.DEV) {
  import("./dev/test-api").then((m) => {
    window.__mks = m.createTestApi();
  });
}
