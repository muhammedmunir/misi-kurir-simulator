import { Component, type ReactNode, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import { resolveInitialCharacterSet } from "./components/3d/character-style";
import { denganCubaSemula } from "./lib/cuba-semula";
import "./index.css";

window.fetch = denganCubaSemula(window.fetch.bind(window), window.location.href);

const root = document.getElementById("root") as HTMLElement;

/** Tanpa ini, satu fail yang gagal meninggalkan skrin kosong tanpa penjelasan. */
class SkrinRalat extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main className="skrin-ralat" role="alert">
        <h1>Permainan tidak dapat dimuatkan</h1>
        <p>Semak sambungan internet anda, kemudian muat semula. Kemajuan yang sudah disimpan tidak terjejas.</p>
        <button type="button" className="wh-btn wh-btn--primary" onClick={() => window.location.reload()}>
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
      <SkrinRalat>
        <App />
      </SkrinRalat>
    </StrictMode>,
  );
  tutupSplash();
});

if (import.meta.env.DEV) {
  import("./dev/test-api").then((m) => {
    window.__mks = m.createTestApi();
  });
}
