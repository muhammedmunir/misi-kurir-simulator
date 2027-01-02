import { listenForSound } from "@/audio/sound";
import { TanyaBandar } from "@/bandar/TanyaBandar";
import { useTunda } from "@/bengkel/tunda";
import { fullMode } from "@/dev/full-mode";
import { ModFoto } from "@/foto/ModFoto";
import { mulaSemak } from "@/lib/awan-urus";
import { dengarGetaran } from "@/lib/getar";
import { onlineUrl } from "@/lib/online-client";
import { useOnlineWorld } from "@/lib/online-world";
import { kodDaripadaPautan } from "@/lib/pautan-bilik";
import { PORTAL } from "@/lib/portal";
import { ambilSambung, dengarSambung } from "@/lib/sambung";
import { kunciMelintang, useTegak } from "@/lib/skrin-melintang";
import { dengarRadio } from "@/radio/radio";
import { saveBackends } from "@/save/backend";
import { loadSaved } from "@/save/save-game";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { useModFoto } from "@/store/mod-foto";
import { siapMuat, useMuat } from "@/store/muat";
import { type Sudut, naikPentas, turunPentas, usePentas } from "@/store/pentas";
import { Scene } from "@/types/scene";
import { Suspense, lazy, useEffect, useLayoutEffect, useState } from "react";
import { RUPA_BAHARU, bacaPeranti } from "./components/3d/rupa";
import { HUD } from "./components/HUD";
import { Latar, SkrinMuat } from "./components/Latar";
import { LoadSavePanel } from "./components/LoadSavePanel";
import { MainMenu } from "./components/MainMenu";
import { OnlineLobby } from "./components/OnlineLobby";
import { PanelProfil } from "./components/PanelProfil";
import { PapanPendahulu } from "./components/PapanPendahulu";
import { PusingTelefon } from "./components/PusingTelefon";
import { SettingsPanel } from "./components/SettingsPanel";
import { useButangKembali } from "./components/butang-kembali";
import { useTetapanPaparan } from "./components/tetapan-paparan";
import { beriCorakAkaun } from "./lib/hadiah-akaun";
import { PanelSokong } from "./sokong/PanelSokong";
import { adaHadiahPenyokong, beriCorakPenyokong, semakKod, usePenyokong } from "./sokong/penyokong";
import "./components/menu.css";
import { FeedbackForm } from "./feedback/FeedbackForm";
import { KemasKini } from "./kemas-kini/KemasKini";

// Pelan 046 langkah 5: chunk three hanya dimuat apabila Scene.GAME —
// menu utama tidak menunggunya. Rupa baharu memuatkannya di belakang menu (Pakej UI).
const muatAdegan = () => import("./components/GameScene3D");
const GameScene3D = lazy(() => muatAdegan().then((m) => ({ default: m.GameScene3D })));

/** Rupa ringan: semua model diminta serentak sebaik kodnya tiba, bukan satu demi satu semasa bandar dipasang. */
function usePramuatRingan() {
  useEffect(() => {
    if (RUPA_BAHARU || !ADA_WEBGL) return;
    // Kegagalan dilaporkan oleh bandar yang meminta fail yang sama.
    muatAdegan().then(
      (m) => m.mulaPramuat(),
      () => {},
    );
  }, []);
}

const ADA_WEBGL = bacaPeranti().pelukis !== "";
let sambung = ambilSambung();

const bermainSolo = () => useSceneStore.getState().currentScene === Scene.GAME && !useOnlineWorld.getState().active;

const TestPanel = fullMode ? lazy(() => import("./dev/FullPanel")) : null;

const SUDUT: Partial<Record<Scene, Sudut>> = { [Scene.MENU]: "menu", [Scene.LOAD_SAVE]: "watak" };

/** Simpanan dibaca dan bandar disiapkan di belakang skrin pembuka. Benar apabila bandar boleh dipasang. */
function useDuniaMenu(bermain: boolean, scene: Scene): boolean {
  const [sedia, setSedia] = useState(false);
  useEffect(() => {
    if (!ADA_WEBGL) {
      // Tiada apa-apa untuk disiapkan: menu dibuka, dan permainan menerangkan masalahnya.
      siapMuat();
      return;
    }
    let hidup = true;
    const pasang = () => hidup && setSedia(true);
    // Simpanan rosak dilaporkan apabila pemain menekan Teruskan, bukan di sini.
    if (useGameStateStore.getState().player) pasang();
    else loadSaved(saveBackends.current).then(pasang, pasang).then(mulaSemak);
    return () => {
      hidup = false;
    };
  }, []);
  useLayoutEffect(() => {
    if (!sedia) return;
    if (bermain) turunPentas();
    else naikPentas();
    useMuat.setState({ menu: true });
  }, [bermain, sedia]);
  useEffect(() => {
    if (!bermain) usePentas.setState({ sudut: SUDUT[scene] ?? "sisi" });
  }, [bermain, scene]);
  return bermain || sedia;
}

/** Kod yang sudah disalin disemak sekali setiap kali permainan dibuka; coraknya diberi sebaik ada simpanan. */
function useHadiahPenyokong() {
  const sah = usePenyokong((s) => s.sah);
  const adaPemain = useGameStateStore((s) => s.player !== null);
  useEffect(() => {
    if (usePenyokong.getState().disalin && !usePenyokong.getState().sah && adaHadiahPenyokong()) void semakKod();
  }, []);
  useEffect(() => {
    if (sah && adaPemain) beriCorakPenyokong();
  }, [sah, adaPemain]);
  const bermain = useSceneStore((s) => s.currentScene === Scene.GAME);
  const siap = useMuat((s) => s.siap);
  useEffect(() => {
    if (!bermain || !siap || !adaPemain || !beriCorakAkaun()) return;
    useDeliveryStore.getState().notify("Hadiah akaun: corak topi Cop pos. Pakai di bengkel Raju.", Date.now());
  }, [bermain, siap, adaPemain]);
}

export function App() {
  useHadiahPenyokong();
  useEffect(listenForSound, []);
  useEffect(dengarRadio, []);
  useEffect(dengarGetaran, []);
  useEffect(() => dengarSambung(bermainSolo), []);
  useTetapanPaparan();
  usePramuatRingan();
  const { currentScene, nextScene, confirmScene } = useSceneStore();
  useEffect(() => {
    if (onlineUrl() && kodDaripadaPautan()) useSceneStore.getState().navigate(Scene.ONLINE);
  }, []);
  const siap = useMuat((s) => s.siap);
  const bermain = currentScene === Scene.GAME;
  // Di portal pemain boleh menekan Main sebelum bandar siap: skrin muat menutup menu sehingga permainan bermula.
  const keDunia = PORTAL && nextScene === Scene.GAME;
  const [menunggu, setMenunggu] = useState(false);
  if (menunggu !== (keDunia && (menunggu || !siap))) setMenunggu(!menunggu);
  const pasang = useDuniaMenu(bermain, currentScene);
  const tegak = useTegak();
  const foto = useModFoto((s) => s.aktif);
  const menunda = useTunda((s) => s.jalur !== null);
  useButangKembali(currentScene);
  useEffect(() => {
    const { currentScene, nextScene, navigate } = useSceneStore.getState();
    if (!siap || !sambung) return;
    sambung = false;
    if (currentScene === Scene.MENU && nextScene === null && useGameStateStore.getState().player) navigate(Scene.GAME);
  }, [siap]);
  // Masih dalam tempoh ketikan "Mula Misi" atau "Teruskan", jadi pelayar membenarkan skrin penuh.
  useEffect(() => {
    if (bermain) void kunciMelintang();
  }, [bermain]);

  // Complete a requested transition after a brief delay
  useEffect(() => {
    if (nextScene === null || (keDunia && !siap)) return;
    const timer = setTimeout(() => confirmScene(), 100);
    return () => clearTimeout(timer);
  }, [nextScene, keDunia, siap, confirmScene]);

  // Tanda untuk ujian dan alat tangkapan: bandar siap dan pemain sudah berada di dalamnya.
  useEffect(() => {
    if (!bermain || !siap) return;
    document.documentElement.dataset.dunia = "siap";
    return () => {
      delete document.documentElement.dataset.dunia;
    };
  }, [bermain, siap]);
  return (
    <div className="app-root" data-bermain={bermain || undefined} data-foto={foto || menunda || undefined}>
      {pasang && (
        <Suspense fallback={null}>
          <GameScene3D bermain={bermain} />
        </Suspense>
      )}
      {!bermain && <Latar />}
      {currentScene === Scene.MENU && <MainMenu />}
      {currentScene === Scene.LOAD_SAVE && <LoadSavePanel />}
      {currentScene === Scene.ONLINE && <OnlineLobby />}
      {currentScene === Scene.PAPAN && <PapanPendahulu />}
      {currentScene === Scene.KEMAS_KINI && <KemasKini />}
      {currentScene === Scene.SETTINGS && <SettingsPanel />}
      {currentScene === Scene.SOKONG && <PanelSokong />}
      {currentScene === Scene.AKAUN && <PanelProfil />}
      {currentScene === Scene.FEEDBACK && <FeedbackForm />}
      <HUD />
      <TanyaBandar />
      {(bermain || menunggu) && <SkrinMuat siap={siap && bermain} />}
      {/* Mod foto dibenarkan menegak, untuk gambar cerita. */}
      {bermain && tegak && !foto && <PusingTelefon />}
      {bermain && <ModFoto />}
      {TestPanel && (
        <Suspense fallback={null}>
          <TestPanel />
        </Suspense>
      )}
    </div>
  );
}
