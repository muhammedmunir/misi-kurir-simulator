import { tanyaBandar } from "@/bandar/bandar";
import { ingatTopi } from "@/bengkel/kedai-topi";
import { courierLookOf, lookCode } from "@/data/courier-look";
import { tulisJejak } from "@/lib/awan";
import { terpautGoogle } from "@/lib/online-identity";
import { KOD_ASAL } from "@/online/gaya-topi";
import { saveBackends } from "@/save/backend";
import { inspectSave } from "@/save/save-game";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { lupakanAsal, usePentas } from "@/store/pentas";
import { Scene } from "@/types/scene";
import { Component, type ReactNode, Suspense, lazy, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useCharacterSet } from "./3d/character-style";
import { SOLO_START } from "./3d/player/new-game-start";
import { RUPA_BAHARU } from "./3d/rupa";
import { CourierLookPicker } from "./CourierLookPicker";
import { Helaian } from "./Helaian";

const muatPratonton = () => import("./CourierPreview");
const CourierPreview = lazy(muatPratonton);
// Pratonton hanya untuk rupa ringan; rupa realistik menunjukkan kurier di dunia sebenar.
if (!RUPA_BAHARU) void muatPratonton().catch(() => {});

/** Keadaan dialog pengesahan ganti permainan; oldName undefined bila nama lama tidak diketahui
 *  (simpanan rosak atau bacaan gagal tanpa permainan dalam memori). */
type ReplaceConfirm = { oldName?: string; readError: boolean };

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
  const supportsLook = useCharacterSet((s) => s.id === "mini" || s.id === "realistik");
  const [systemStill, setSystemStill] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [playerName, setPlayerName] = useState("");
  const [nameError, setNameError] = useState("");
  const [look, setLook] = useState<string>();
  const [starting, setStarting] = useState(false);
  const [confirm, setConfirm] = useState<ReplaceConfirm | null>(null);
  const appearance = courierLookOf(look);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const namaRef = useRef<HTMLInputElement>(null);
  // Pengunci serentak: keadaan React tidak cukup pantas untuk klik dua kali dalam
  // satu tick, jadi rujukan ini yang menahan permainan daripada bermula dua kali.
  const startingRef = useRef(false);
  const confirmWasOpen = useRef(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemStill(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  // Buka dialog dalam top layer dan fokuskan "Batal"; selepas dialog ditutup
  // (Batal atau Escape) pulangkan fokus ke "Mula Misi".
  useEffect(() => {
    const el = dialogRef.current;
    if (confirm) {
      confirmWasOpen.current = true;
      if (el && !el.open) {
        el.showModal();
        cancelRef.current?.focus();
      }
      return;
    }
    if (confirmWasOpen.current) {
      confirmWasOpen.current = false;
      startRef.current?.focus();
    }
  }, [confirm]);

  // Komputer: terus boleh menaip nama. Di telefon papan kekunci akan menutup pilihan watak.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) namaRef.current?.focus();
  }, []);

  // Rupa baharu: kurier di dunia sebenar memakai pilihan ini terus.
  const code = lookCode(appearance);
  useEffect(() => {
    if (!RUPA_BAHARU) return;
    usePentas.setState({ look: code });
  }, [code]);
  useEffect(() => () => usePentas.setState({ look: undefined }), []);

  async function beginGame(name: string) {
    const { restoreWorld } = await import("./3d/player/world-state");
    await tanyaBandar(name);
    lupakanAsal();
    restoreWorld(SOLO_START);
    createNewGame(name, supportsLook ? look : undefined);
    ingatTopi(KOD_ASAL);
    navigate(Scene.GAME);
  }

  async function handleNewGame() {
    const name = playerName.trim();
    if (startingRef.current) return;
    if (name.length < 2) {
      setNameError(name.length ? "Nama mestilah sekurang-kurangnya 2 aksara" : "Sila masukkan nama kurier");
      return;
    }
    startingRef.current = true;
    setStarting(true);
    const inspection = await inspectSave(saveBackends.current);
    const memoryName = useGameStateStore.getState().player?.name;
    if (inspection.kind === "tiada" && memoryName === undefined) {
      // Tiada simpanan dan tiada permainan dalam memori: bermula terus tanpa dialog. Permainan yang mungkin ada dalam
      // akaun Google belum dilihat, jadi pemain ditanya sebelum ia diganti.
      tulisJejak(undefined);
      try {
        await beginGame(name);
      } catch {
        setNameError("Misi tidak dapat dimulakan. Cuba lagi.");
        startingRef.current = false;
        setStarting(false);
      }
      return;
    }
    // Longgarkan pengunci: dialog mungkin dibatalkan, pemain perlu boleh mencuba lagi.
    startingRef.current = false;
    setStarting(false);
    setConfirm({
      oldName: memoryName ?? (inspection.kind === "ok" ? inspection.name : undefined),
      readError: inspection.kind === "ralat",
    });
  }

  async function handleReplace() {
    if (startingRef.current) return;
    startingRef.current = true;
    setStarting(true);
    setConfirm(null);
    try {
      await beginGame(playerName.trim());
    } catch {
      setNameError("Misi tidak dapat dimulakan. Cuba lagi.");
      startingRef.current = false;
      setStarting(false);
    }
  }

  return (
    <Helaian tajuk="Permainan Baru" kelas="new-courier" mati={starting} onKembali={() => navigate(Scene.MENU)}>
      <form
        className="new-courier__form"
        onSubmit={(e) => {
          e.preventDefault();
          void handleNewGame();
        }}
      >
        {supportsLook && !starting && !RUPA_BAHARU && (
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
          {supportsLook && (
            <>
              <CourierLookPicker value={look} onChange={setLook} />
              <p className="look-kekal">Watak dan warna seragam kekal sepanjang permainan ini.</p>
            </>
          )}
          <label className="medan new-courier__name">
            Nama kurier
            <input
              ref={namaRef}
              type="text"
              placeholder="Nama kurier..."
              autoComplete="off"
              maxLength={24}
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
          <button
            ref={startRef}
            type="submit"
            className="wh-btn wh-btn--primary new-courier__start"
            disabled={starting}
          >
            {starting ? "Memulakan misi…" : "Mula Misi"}
          </button>
        </div>
      </form>
      {confirm &&
        createPortal(
          <dialog
            ref={dialogRef}
            className="replace-confirm"
            role="alertdialog"
            aria-labelledby="replace-confirm-title"
            aria-describedby="replace-confirm-body"
            onCancel={(e) => {
              e.preventDefault();
              setConfirm(null);
            }}
          >
            <h2 id="replace-confirm-title">Ganti permainan lama?</h2>
            <p id="replace-confirm-body">
              {confirm.readError ? "Simpanan lama tidak dapat dibaca. " : ""}
              {confirm.oldName ? `Kurier ${confirm.oldName}` : "Permainan lama"} akan diganti.{" "}
              {terpautGoogle()
                ? "Simpanan Google anda juga diganti: hari, misi, cerita, topi dan kurier upahan bermula semula. Wang, tahap dan kenderaan akaun kekal."
                : "Wang, kenderaan dan kemajuannya akan hilang."}
            </p>
            <div className="replace-confirm__actions">
              <button ref={cancelRef} type="button" className="wh-btn" onClick={() => setConfirm(null)}>
                Batal
              </button>
              <button type="button" className="wh-btn wh-btn--primary" onClick={() => void handleReplace()}>
                Ganti dan mula
              </button>
            </div>
          </dialog>,
          document.body,
        )}
    </Helaian>
  );
}
