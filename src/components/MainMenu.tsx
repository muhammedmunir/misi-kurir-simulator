import { tanyaBandar } from "@/bandar/bandar";
import { usePendek } from "@/cabaran/pendek";
import { grades, rank } from "@/career/ranks";
import { bacaPeranti, sebabRingan } from "@/components/3d/rupa";
import { modPenguji } from "@/dev/full-mode";
import { APP_VERSION } from "@/feedback/store";
import { catatVersi, versiDibaca } from "@/kemas-kini/versi";
import { idKlienGoogle } from "@/lib/akaun-google";
import { useAwan } from "@/lib/awan";
import { semakDiMenu, tungguSemakan } from "@/lib/awan-urus";
import { INGGERIS, tukarBahasa } from "@/lib/bahasa";
import { onlineUrl } from "@/lib/online-client";
import { terpautGoogle } from "@/lib/online-identity";
import { PORTAL } from "@/lib/portal";
import { formatRinggit } from "@/lib/utils";
import { saveBackends } from "@/save/backend";
import { loadSaved, saveSummary } from "@/save/save-game";
import { TAB_LAIN } from "@/save/tab";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { useMuat } from "@/store/muat";
import { useTutorial } from "@/tutorial/simpanan";
import { Scene } from "@/types/scene";
import { modelOf } from "@/vehicles/catalog";
import { musimKini, salamMusim } from "@/world/musim";
import { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { Ikon, IkonGoogle, Logo } from "./Ikon";
import { KodBar } from "./KodBar";
import { PanduanGrafik } from "./PanduanGrafik";
import { Pautan, PautanSokongan } from "./Pautan";
import { PilihPermainanAwan, waktuSimpan } from "./PilihPermainan";

type Ringkasan = NonNullable<ReturnType<typeof saveSummary>>;

const jam = (minit: number) =>
  `${String(Math.floor(minit / 60)).padStart(2, "0")}:${String(Math.floor(minit) % 60).padStart(2, "0")}`;

const ringkasan = ({ player, worldMinutes, activeVehicleId, day }: Ringkasan) =>
  `Hari ${day + 1}, ${jam(worldMinutes)} · ${formatRinggit(player.money)} · ${modelOf(activeVehicleId ?? "")?.name ?? "Basikal"}`;

/** Siapa yang bermain dan di mana kemajuannya disimpan. Menyentuhnya membuka Profil. */
function KadKurier({
  ringkas,
  boleh,
  dibaca,
  onPilih,
}: { ringkas: Ringkasan | null; boleh: boolean; dibaca: boolean; onPilih: () => void }) {
  const navigate = useSceneStore((s) => s.navigate);
  const { konflik, sebab, masa } = useAwan();
  const google = !!idKlienGoogle() && !modPenguji;
  const terpaut = google && terpautGoogle();
  const nama = ringkas
    ? `${ringkas.player.name}, ${grades[rank(ringkas.player)].name} Lv.${ringkas.player.level}`
    : boleh || !dibaca
      ? "Kurier"
      : "Kurier baharu";
  const status = !google
    ? "Profil"
    : konflik
      ? "Pilih permainan"
      : terpaut
        ? sebab === "versi"
          ? "Muat semula untuk versi baharu"
          : sebab
            ? "Log masuk semula"
            : masa
              ? `Disimpan ${waktuSimpan(masa)}`
              : "Akaun Google"
        : boleh
          ? "Tetamu, belum disimpan"
          : !dibaca
            ? "Profil"
            : "Sudah pernah main? Log masuk";
  return (
    <button
      type="button"
      className="menu__slip"
      aria-label={`Profil: ${nama}. ${status}`}
      onClick={() => (konflik ? onPilih() : navigate(Scene.AKAUN))}
    >
      <strong>{nama}</strong>
      <KodBar teks={ringkas?.player.name ?? "MISI KURIR"} />
      <span className="menu__status" data-perlu={(google && boleh && (!terpaut || !!sebab || !!konflik)) || undefined}>
        {google && <IkonGoogle />}
        {status}
      </span>
    </button>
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
  // Mesej itu dipadam selepas 3 saat, tetapi amaran ini kekal selagi menu dibuka.
  const gagalKini = useDeliveryStore(({ session: { interactionMessage: m } }) =>
    m === "Gagal menyimpan" || m === TAB_LAIN ? m : null,
  );
  const [saveFailed, setSaveFailed] = useState(gagalKini);
  if (gagalKini && gagalKini !== saveFailed) setSaveFailed(gagalKini);
  const tabLain = saveFailed === TAB_LAIN;
  const [saved, setSaved] = useState<{ dibaca: boolean; ada: boolean; ringkas: Ringkasan | null }>({
    dibaca: false,
    ada: false,
    ringkas: null,
  });
  const [error, setError] = useState<string | null>(null);
  const [tanpaKad] = useState(() => sebabRingan(bacaPeranti()) === "perisian");
  const [panduan, setPanduan] = useState(false);
  const konflik = useAwan((s) => s.konflik);
  const [ditangguh, setDitangguh] = useState(false);
  const [menyambung, setMenyambung] = useState(false);
  const siap = useMuat((s) => s.siap);

  useEffect(() => {
    let cancelled = false;
    // Storan yang tersekat tidak boleh mengunci menu.
    const had = setTimeout(() => setSaved((s) => (s.dibaca ? s : { ...s, dibaca: true })), 4_000);
    saveBackends.current
      .read()
      .then((data) => {
        if (!cancelled) setSaved({ dibaca: true, ada: data != null, ringkas: data == null ? null : saveSummary(data) });
      })
      .catch(() => {
        if (!cancelled) setSaved({ dibaca: true, ada: false, ringkas: null });
      });
    return () => {
      cancelled = true;
      clearTimeout(had);
    };
  }, []);

  useEffect(semakDiMenu, []);

  const belajar = useTutorial((s) => !s.selesai);

  const masuk = async (cabaran: boolean) => {
    await tanyaBandar(useGameStateStore.getState().player?.name);
    navigate(Scene.GAME);
    if (cabaran) usePendek.setState({ buka: true });
  };
  const handleContinue = async (cabaran = false) => {
    setMenyambung(true);
    await tungguSemakan(2_500);
    setMenyambung(false);
    // Pemain memilih permainannya dahulu; dialognya sudah terbuka.
    if (useAwan.getState().konflik && !ditangguh) return;
    // Permainan dalam memori didahulukan: keadaan semasa lebih tepat daripada
    // simpanan di disk yang mungkin lebih lama.
    if (useGameStateStore.getState().player) {
      await masuk(cabaran);
      return;
    }
    const r = await loadSaved(saveBackends.current);
    if (r.ok) {
      await masuk(cabaran);
    } else {
      setError(r.error);
    }
  };

  const ringkas = memory.player ? { ...memory, player: memory.player } : saved.ringkas;
  const boleh = memory.player !== null || saved.ada;
  const permainanBaru = () => {
    // Bagi kurier pertama kali semuanya baharu, jadi tanda kemas kini tidak bermakna.
    if (!boleh) catatVersi(APP_VERSION);
    navigate(Scene.LOAD_SAVE);
  };

  return (
    <main className="layar menu">
      <header className="menu__jenama">
        <h1>MISI KURIR</h1>
        <p>{modPenguji ? "Mod penguji" : salamMusim(musimKini(), new Date())}</p>
        <Logo lebar={76} />
      </header>

      <nav className="menu__label kertas" aria-label="Menu utama">
        <KadKurier ringkas={ringkas} boleh={boleh} dibaca={saved.dibaca} onPilih={() => setDitangguh(false)} />
        {boleh && (
          <button type="button" className="menu__utama" disabled={menyambung} onClick={() => handleContinue()}>
            <span>
              <span className="menu__tajuk">Main</span>
              <span className="menu__butir">
                <span className={ringkas ? "hanya-pembaca" : undefined}>Teruskan </span>
                {menyambung ? "Menyemak akaun Google…" : ringkas && ringkasan(ringkas)}
              </span>
            </span>
            <Ikon nama="main" saiz={40} />
          </button>
        )}
        {!boleh && (
          <button type="button" className="menu__utama" disabled={!saved.dibaca} onClick={permainanBaru}>
            <span>
              <span className="menu__tajuk">Main</span>
              <span className="menu__butir">{saved.dibaca ? "Permainan Baru" : "Membaca simpanan…"}</span>
            </span>
            <Ikon nama="main" saiz={40} />
          </button>
        )}
        {boleh && error && (
          <button type="button" onClick={permainanBaru}>
            Permainan Baru
          </button>
        )}
        {boleh && !belajar && (
          <button type="button" disabled={menyambung} onClick={() => handleContinue(true)}>
            Cabaran pendek
          </button>
        )}
        {onlineUrl() && !modPenguji && (
          <>
            <button type="button" onClick={() => navigate(Scene.ONLINE)}>
              Main bersama kawan
            </button>
            <button type="button" onClick={() => navigate(Scene.PAPAN)}>
              Papan pendahulu
            </button>
          </>
        )}
        <button type="button" onClick={() => navigate(Scene.SETTINGS)}>
          Tetapan
          {!PORTAL && boleh && versiDibaca() !== APP_VERSION && (
            <span className="menu__versi">Versi {APP_VERSION}</span>
          )}
        </button>
      </nav>

      {(error || saveFailed) && (
        <div role="alert" className="menu__ralat">
          <p>
            {error ??
              (tabLain
                ? "Permainan dibuka di tab lain, jadi kemajuan terakhir di tab ini tidak disimpan."
                : "Simpanan terakhir gagal. Permainan masih dalam memori.")}
          </p>
          <p>
            {error
              ? "Mulakan Permainan Baru untuk bermain semula."
              : tabLain
                ? "Teruskan untuk menyambung simpanan terkini."
                : "Teruskan untuk bermain semula."}
          </p>
        </div>
      )}

      {tanpaKad && !error && !saveFailed && (
        <div className="menu__ralat menu__grafik">
          <p>
            {bacaPeranti().pelukis
              ? "Pelayar ini tidak memakai kad grafik, jadi permainan akan sangat tersekat."
              : "Pelayar ini tidak menyokong WebGL 2, jadi permainan tidak boleh dimulakan."}
          </p>
          <button type="button" className="wh-btn" onClick={() => setPanduan(true)}>
            Cara membaikinya
          </button>
        </div>
      )}
      {siap && konflik && !ditangguh && <PilihPermainanAwan onNanti={() => setDitangguh(true)} />}
      {panduan && <PanduanGrafik onTutup={() => setPanduan(false)} />}

      <footer className="menu__kaki">
        {!PORTAL && <Pautan ke="privasi">Dasar Privasi</Pautan>}
        <span className="menu__sudut">
          <button
            type="button"
            className="pautan"
            lang={INGGERIS ? "ms" : "en"}
            onClick={() => tukarBahasa(INGGERIS ? "ms" : "en")}
          >
            {INGGERIS ? "Bahasa Melayu" : "English"}
          </button>
          <PautanSokongan ringkas />
        </span>
        <span>© 2026 Misi Kurir Simulator · Versi {APP_VERSION}</span>
      </footer>
    </main>
  );
}
