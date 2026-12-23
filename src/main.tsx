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
/** Skrin pembuka terpapar sekurang-kurangnya selama ini selepas gambarnya sampai, supaya ia tidak berkelip. */
const LIHAT_MS = 900;
/** Rangkaian perlahan: menu tidak menunggu gambar lebih lama daripada ini. */
const TUNGGU_GAMBAR_MS = 3000;

/** Menu sudah dipasang dan boleh ditekan di bawah skrin pembuka; papannya masuk apabila gambar pembuka pudar. */
async function tutupPembuka() {
  const pembuka = document.getElementById("mula");
  if (!pembuka) return;
  pembuka.removeAttribute("role");
  pembuka.setAttribute("aria-hidden", "true");
  const tunggu = (ms: number) => new Promise((siap) => window.setTimeout(siap, ms));
  const gambar = pembuka.querySelector("img");
  if (gambar && !gambar.complete)
    await Promise.race([gambar.decode().catch(() => {}), tunggu(TUNGGU_GAMBAR_MS - performance.now())]);
  const bar = document.getElementById("mula-bar");
  if (bar) {
    window.clearInterval((window as { __mulaBar?: number }).__mulaBar);
    bar.style.transform = "none";
  }
  await tunggu(LIHAT_MS);
  pembuka.dataset.siap = "";
  delete document.documentElement.dataset.buka;
  await tunggu(650);
  pembuka.remove();
}

void resolveInitialCharacterSet().then(() => {
  createRoot(root).render(
    <StrictMode>
      <SkrinRalat>
        <App />
      </SkrinRalat>
    </StrictMode>,
  );
  void tutupPembuka();
});

if (import.meta.env.DEV) {
  import("./dev/test-api").then((m) => {
    window.__mks = m.createTestApi();
  });
}
