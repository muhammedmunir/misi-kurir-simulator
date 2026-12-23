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
/** Splash kekal sekurang-kurangnya sesaat supaya tidak berkelip; menu di bawahnya sudah boleh ditekan. */
function tutupSplash() {
  const splash = document.getElementById("mula");
  if (!splash) return;
  splash.removeAttribute("role");
  splash.setAttribute("aria-hidden", "true");
  window.setTimeout(
    () => {
      splash.dataset.siap = "";
      window.setTimeout(() => splash.remove(), 500);
    },
    Math.max(0, 1200 - performance.now()),
  );
}

void resolveInitialCharacterSet().then(() => {
  createRoot(root).render(
    <StrictMode>
      <ModelError>
        <App />
      </ModelError>
    </StrictMode>,
  );
  tutupSplash();
});

if (import.meta.env.DEV) {
  import("./dev/test-api").then((m) => {
    window.__mks = m.createTestApi();
  });
}
