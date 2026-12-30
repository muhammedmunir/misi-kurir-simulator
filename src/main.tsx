import { Component, type ReactNode, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import { resolveInitialCharacterSet } from "./components/3d/character-style";
import { bacaPeranti } from "./components/3d/rupa";
import { tutupPembuka } from "./components/pembuka";
import { pantauCaraInput } from "./lib/cara-input";
import { mulaPortal } from "./lib/crazygames";
import { denganCubaSemula } from "./lib/cuba-semula";
import { sediakanLuarTalian } from "./lib/luar-talian";
import { mulaMinggu } from "./minggu/giliran";
import { mulaMusim } from "./world/musim";
import "./fon/fon.css";
import "./index.css";

// `?musim=` dan `?acara=` hanya untuk semakan: pemain sebenar mengikut tarikh.
const semakan = import.meta.env.DEV || navigator.webdriver ? window.location.search : "";
mulaMusim(semakan, navigator.webdriver);
mulaMinggu(semakan, navigator.webdriver);
pantauCaraInput();
window.fetch = denganCubaSemula(window.fetch.bind(window), window.location.href);

const root = document.getElementById("root") as HTMLElement;

/** Tanpa ini, satu fail yang gagal meninggalkan skrin kosong tanpa penjelasan. */
class SkrinRalat extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    void tutupPembuka(true);
  }
  render() {
    return this.state.failed ? (
      <main className="skrin-ralat" role="alert">
        <h1>Permainan tidak dapat dimuatkan</h1>
        <p>
          {bacaPeranti().pelukis
            ? "Semak sambungan internet anda, kemudian muat semula."
            : "Pelayar ini tidak menyokong WebGL 2. Hidupkan pecutan perkakasan dalam tetapan pelayar, atau guna pelayar lain."}{" "}
          Kemajuan yang sudah disimpan tidak terjejas.
        </p>
        <button type="button" className="wh-btn wh-btn--primary" onClick={() => window.location.reload()}>
          Muat semula
        </button>
      </main>
    ) : (
      this.props.children
    );
  }
}
void Promise.all([resolveInitialCharacterSet(), mulaPortal()]).then(() => {
  createRoot(root).render(
    <StrictMode>
      <SkrinRalat>
        <App />
      </SkrinRalat>
    </StrictMode>,
  );
  void sediakanLuarTalian(tutupPembuka());
});

if (import.meta.env.DEV) {
  import("./dev/test-api").then((m) => {
    window.__mks = m.createTestApi();
  });
}
