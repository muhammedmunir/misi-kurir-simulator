import { courierLookOf } from "@/data/courier-look";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { Scene } from "@/types/scene";
import { Component, type ReactNode, Suspense, lazy, useEffect, useState } from "react";
import { useCharacterSet } from "./3d/character-style";
import { SOLO_START } from "./3d/player/new-game-start";
import { CourierLookPicker } from "./CourierLookPicker";

const CourierPreview = lazy(() => import("./CourierPreview"));

class PreviewBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? (
      <p className="courier-preview__status">Pratonton tidak tersedia. Anda masih boleh memilih watak.</p>
    ) : (
      this.props.children
    );
  }
}

export function LoadSavePanel() {
  const navigate = useSceneStore((s) => s.navigate);
  const createNewGame = useGameStateStore((s) => s.createNewGame);
  const reduceMotion = useGameStateStore((s) => s.settings.reducedMotion);
  const mini = useCharacterSet((s) => s.id === "mini");
  const [systemStill, setSystemStill] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [playerName, setPlayerName] = useState("");
  const [nameError, setNameError] = useState("");
  const [look, setLook] = useState<string>();
  const [starting, setStarting] = useState(false);
  const appearance = courierLookOf(look);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemStill(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  async function handleNewGame() {
    const name = playerName.trim();
    if (starting) return;
    if (name.length < 2) {
      setNameError(name.length ? "Nama mestilah sekurang-kurangnya 2 aksara" : "Sila masukkan nama kurier");
      return;
    }
    setStarting(true);
    try {
      const { restoreWorld } = await import("./3d/player/world-state");
      restoreWorld(SOLO_START);
      createNewGame(name, mini ? look : undefined);
      navigate(Scene.GAME);
    } catch {
      setNameError("Misi tidak dapat dimulakan. Cuba lagi.");
      setStarting(false);
    }
  }

  return (
    <div className="panel new-courier">
      <header className="new-courier__header">
        <button type="button" className="new-courier__back" disabled={starting} onClick={() => navigate(Scene.MENU)}>
          Kembali
        </button>
        <h2>Permainan Baru</h2>
      </header>
      <form
        className="new-courier__form"
        onSubmit={(e) => {
          e.preventDefault();
          void handleNewGame();
        }}
      >
        {mini && !starting && (
          <div
            className="courier-preview"
            role="img"
            aria-label={`Pratonton watak: ${appearance.model}, seragam ${appearance.color}`}
          >
            <PreviewBoundary>
              <Suspense fallback={<p className="courier-preview__status">Memuatkan pratonton…</p>}>
                <CourierPreview look={look} still={reduceMotion || systemStill} />
              </Suspense>
            </PreviewBoundary>
          </div>
        )}
        <div className="new-courier__controls">
          {mini && <CourierLookPicker value={look} onChange={setLook} />}
          <label className="new-courier__name">
            Nama kurier
            <input
              type="text"
              placeholder="Nama kurier..."
              value={playerName}
              disabled={starting}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? "new-courier-error" : undefined}
              onChange={(e) => {
                setPlayerName(e.target.value);
                setNameError("");
              }}
            />
          </label>
          {nameError && (
            <p id="new-courier-error" className="new-courier__error" role="alert">
              {nameError}
            </p>
          )}
          <button type="submit" className="new-courier__start" disabled={starting}>
            {starting ? "Memulakan misi…" : "Mula Misi"}
          </button>
        </div>
      </form>
    </div>
  );
}
