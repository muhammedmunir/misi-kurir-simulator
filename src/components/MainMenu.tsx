import { onlineUrl } from "@/lib/online-client";
import { saveBackends } from "@/save/backend";
import { loadSaved } from "@/save/save-game";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { Scene } from "@/types/scene";
import { useEffect, useState } from "react";

export function MainMenu() {
  const navigate = useSceneStore((s) => s.navigate);
  // Permainan dalam memori (baru keluar melalui butang Menu) wujud walaupun
  // simpanan di disk tiada atau gagal ditulis.
  const hasMemoryGame = useGameStateStore((s) => s.player != null);
  // Simpanan gagal semasa keluar ke menu: di maklumkan di sini kerana toast
  // dalam permainan sudah tidak kelihatan di skrin menu.
  const saveFailed = useDeliveryStore((s) => s.session.interactionMessage === "Gagal menyimpan");
  const [hasSave, setHasSave] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const backend = saveBackends.current;
    backend
      .read()
      .then((data) => {
        if (!cancelled) setHasSave(data != null);
      })
      .catch(() => {
        if (!cancelled) setHasSave(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleContinue = async () => {
    // Permainan dalam memori didahulukan: keadaan semasa lebih tepat daripada
    // simpanan di disk yang mungkin lebih lama.
    if (useGameStateStore.getState().player) {
      navigate(Scene.GAME);
      return;
    }
    const r = await loadSaved(saveBackends.current);
    if (r.ok) {
      navigate(Scene.GAME);
    } else {
      setError(r.error);
    }
  };

  return (
    <div className="menu-screen main-menu">
      {/* Logo */}
      <div className="main-menu__logo">
        <svg
          width="88"
          height="68"
          viewBox="0 0 88 68"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M25 18 54 5l28 13v31L54 63 25 49V18Zm0 0 29 14 28-14M54 32v31" />
          <path stroke="var(--color-primary)" d="m40 12 28 13v13M2 28h15M7 39h10" />
        </svg>
        <h1>MISI KURIR</h1>
        <p>SIMULATOR</p>
      </div>

      {/* Menu buttons */}
      <div className="main-menu__buttons">
        {(hasSave || hasMemoryGame) && (
          <button type="button" onClick={handleContinue}>
            Teruskan
          </button>
        )}
        <button type="button" onClick={() => navigate(Scene.LOAD_SAVE)}>
          Permainan Baru
        </button>
        {onlineUrl() && (
          <button type="button" onClick={() => navigate(Scene.ONLINE)}>
            Main bersama
          </button>
        )}
        <button type="button" onClick={() => navigate(Scene.SETTINGS)}>
          Tetapan
        </button>
        <button type="button" onClick={() => navigate(Scene.FEEDBACK)}>
          Maklum balas
        </button>
      </div>

      {/* Error message */}
      {(error || saveFailed) && (
        <p
          role="alert"
          style={{ color: "var(--color-error, #ef4444)", textAlign: "center", maxWidth: "320px", margin: "0 20px" }}
        >
          {error ?? "Simpanan terakhir gagal. Permainan masih dalam memori."}
          <br />
          <span style={{ fontSize: "14px" }}>
            {error ? "Mulakan Permainan Baru untuk bermain semula." : "Teruskan untuk bermain semula."}
          </span>
        </p>
      )}

      {/* Footer */}
      <div className="main-menu__footer">
        <p style={{ marginTop: "4px" }}>© 2026 Misi Kurir Simulator</p>
      </div>
    </div>
  );
}
