import { grades, rank } from "@/career/ranks";
import { bacaPeranti, sebabRingan } from "@/components/3d/rupa";
import { modPenguji } from "@/dev/full-mode";
import { APP_VERSION } from "@/feedback/store";
import { onlineUrl } from "@/lib/online-client";
import { formatRinggit } from "@/lib/utils";
import { saveBackends } from "@/save/backend";
import { loadSaved, saveSummary } from "@/save/save-game";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { useMuat } from "@/store/muat";
import { Scene } from "@/types/scene";
import { modelOf } from "@/vehicles/catalog";
import { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { Ikon, Logo } from "./Ikon";
import { PanduanGrafik } from "./PanduanGrafik";
import { Pautan } from "./Pautan";

type Ringkasan = NonNullable<ReturnType<typeof saveSummary>>;

const jam = (minit: number) =>
  `${String(Math.floor(minit / 60)).padStart(2, "0")}:${String(Math.floor(minit) % 60).padStart(2, "0")}`;

function Ringkas({ player, worldMinutes, activeVehicleId, day }: Ringkasan) {
  return (
    <span className="papan__butir">
      <span>
        {player.name} · {grades[rank(player)].name} Lv.{player.level}
      </span>
      <span>
        {formatRinggit(player.money)} · {modelOf(activeVehicleId ?? "")?.name ?? "Basikal"} · Hari {day + 1},{" "}
        {jam(worldMinutes)}
      </span>
    </span>
  );
}

/** Dunia dimuat di belakang menu. Pemain boleh terus bermula; bakinya ditunjukkan pada skrin muat. */
function MuatMenu() {
  const { siap, bahagian } = useMuat();
  if (siap || bahagian <= 0 || bahagian >= 0.9) return null;
  return (
    <p className="menu__muat">
      <span>Menyediakan bandar {Math.round(bahagian * 100)}%</span>
      <span className="muat__jalan" aria-hidden="true">
        <span style={{ transform: `scaleX(${bahagian})` }} />
      </span>
    </p>
  );
}

export function MainMenu() {
  const navigate = useSceneStore((s) => s.navigate);
  // Permainan dalam memori (baru keluar melalui butang Menu) wujud walaupun
  // simpanan di disk tiada atau gagal ditulis.
  const memory = useGameStateStore(
    useShallow((s) => ({
      player: s.player,
      worldMinutes: s.worldMinutes,
      activeVehicleId: s.activeVehicleId,
      day: s.career.day,
    })),
  );
  // Simpanan gagal semasa keluar ke menu: di maklumkan di sini kerana toast
  // dalam permainan sudah tidak kelihatan di skrin menu.
  const saveFailed = useDeliveryStore((s) => s.session.interactionMessage === "Gagal menyimpan");
  const [saved, setSaved] = useState<{ ada: boolean; ringkas: Ringkasan | null }>({ ada: false, ringkas: null });
  const [error, setError] = useState<string | null>(null);
  const [tanpaKad] = useState(() => sebabRingan(bacaPeranti()) === "perisian");
  const [panduan, setPanduan] = useState(false);

  useEffect(() => {
    let cancelled = false;
    saveBackends.current
      .read()
      .then((data) => {
        if (!cancelled) setSaved({ ada: data != null, ringkas: data == null ? null : saveSummary(data) });
      })
      .catch(() => {
        if (!cancelled) setSaved({ ada: false, ringkas: null });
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

  const ringkas = memory.player ? { ...memory, player: memory.player } : saved.ringkas;
  const boleh = memory.player !== null || saved.ada;

  return (
    <main className="layar menu">
      <header className="menu__jenama">
        <Logo lebar={76} />
        <h1>MISI KURIR</h1>
        <p>{modPenguji ? "Mod penguji: semua dibuka, simpanan berasingan" : "Simulator penghantaran bandar"}</p>
      </header>

      <nav className="papan menu__papan" aria-label="Menu utama">
        {boleh && (
          <button type="button" className="papan__utama" onClick={handleContinue}>
            <Ikon nama="main" saiz={26} />
            <span>
              <span className="papan__tajuk">Teruskan</span>
              {ringkas && <Ringkas {...ringkas} />}
            </span>
          </button>
        )}
        <button type="button" className={boleh ? undefined : "papan__utama"} onClick={() => navigate(Scene.LOAD_SAVE)}>
          <Ikon nama={boleh ? "tambah" : "main"} saiz={boleh ? 20 : 26} />
          <span className={boleh ? undefined : "papan__tajuk"}>Permainan Baru</span>
        </button>
        {onlineUrl() && !modPenguji && (
          <>
            <button type="button" onClick={() => navigate(Scene.ONLINE)}>
              <Ikon nama="ramai" />
              <span>Main bersama</span>
            </button>
            <button type="button" onClick={() => navigate(Scene.PAPAN)}>
              <Ikon nama="piala" />
              <span>Papan pendahulu</span>
            </button>
          </>
        )}
        <button type="button" onClick={() => navigate(Scene.SETTINGS)}>
          <Ikon nama="tetapan" />
          <span>Tetapan</span>
        </button>
        <button type="button" onClick={() => navigate(Scene.FEEDBACK)}>
          <Ikon nama="mesej" />
          <span>Maklum balas</span>
        </button>
      </nav>

      <MuatMenu />

      {(error || saveFailed) && (
        <div role="alert" className="menu__ralat">
          <p>{error ?? "Simpanan terakhir gagal. Permainan masih dalam memori."}</p>
          <p>{error ? "Mulakan Permainan Baru untuk bermain semula." : "Teruskan untuk bermain semula."}</p>
        </div>
      )}

      {tanpaKad && !error && !saveFailed && (
        <div className="menu__ralat menu__grafik">
          <p>Pelayar ini tidak memakai kad grafik, jadi permainan akan sangat tersekat.</p>
          <button type="button" className="wh-btn" onClick={() => setPanduan(true)}>
            Cara membaikinya
          </button>
        </div>
      )}
      {panduan && <PanduanGrafik onTutup={() => setPanduan(false)} />}

      <footer className="menu__kaki">
        <Pautan ke="privasi">Dasar Privasi</Pautan>
        <Pautan ke="terma">Terma Penggunaan</Pautan>
        <Pautan ke="kredit">Kredit</Pautan>
        <span>© 2026 Misi Kurir Simulator · Versi {APP_VERSION}</span>
      </footer>
    </main>
  );
}
