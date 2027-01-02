import { EngineAudio } from "@/audio/EngineAudio";
import { worldAudio } from "@/audio/sound";
import { mulaBandar } from "@/bandar/bandar";
import { AdeganTunda, TiraiRaju } from "@/bengkel/PanelBantuan";
import { DuniaPendek } from "@/cabaran/DuniaPendek";
import { PetiLumba } from "@/cabaran/PetiLumba";
import { kenderaanAsal } from "@/cabaran/asal";
import { Receiver } from "@/delivery/Receiver";
import { FpsOverlay, shouldShowFps } from "@/dev/fps";
import { RenderInfoProbe } from "@/dev/render-info";
import { mulaKiraan } from "@/lib/kiraan";
import { startOnlinePresence, useOnline } from "@/lib/online-client";
import { langkahJam } from "@/lib/online-jam";
import { useOnlineWorld } from "@/lib/online-world";
import { mulaSelaras } from "@/lib/selaras";
import { useTegak } from "@/lib/skrin-melintang";
import { PanelTempat } from "@/malam/PanelTempat";
import { pantauTamat } from "@/malam/tamat";
import { Minimap } from "@/navigation/Minimap";
import { NavArrow } from "@/navigation/NavArrow";
import { MAX_LABELS } from "@/online/remote-lod";
import { radioNaik } from "@/radio/radio";
import { startAutosave } from "@/save/autosave";
import { saveBackends } from "@/save/backend";
import { saveNow } from "@/save/save-game";
import { useGameStateStore } from "@/store/gamestate";
import { mulaMuat, siapMuat, useMuat } from "@/store/muat";
import { PemanduTutorial } from "@/tutorial/PemanduTutorial";
import { ChargePanel } from "@/vehicles/ChargePanel";
import { FuelPanel } from "@/vehicles/FuelPanel";
import { WarehouseBuilding } from "@/warehouse/WarehouseBuilding";
import { WarehousePanel } from "@/warehouse/WarehousePanel";
import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Atmosphere } from "./3d/Atmosphere";
import { BayangSentuh } from "./3d/BayangSentuh";
import { CameraFollow } from "./3d/CameraFollow";
import { CityBlocks } from "./3d/CityBlocks";
import { DataranAcara } from "./3d/DataranAcara";
import { DeliverySystemController } from "./3d/DeliverySystemController";
import { DeliveryZones } from "./3d/DeliveryZones";
import { Destinations } from "./3d/Destinations";
import { GudangPekerja } from "./3d/GudangPekerja";
import { HUD3D } from "./3d/HUD3D";
import { HiasanMusim } from "./3d/HiasanMusim";
import { InteractionPrompt } from "./3d/InteractionPrompt";
import { NPCTraffic } from "./3d/NPCTraffic";
import { Pameran } from "./3d/Pameran";
import { PapanIklan } from "./3d/PapanIklan";
import { ParselMeja } from "./3d/ParselMeja";
import { Pedestrians } from "./3d/Pedestrians";
import { PlayerController, performInteract } from "./3d/PlayerController";
import { Rain } from "./3d/Rain";
import { type RemoteLabel, RemotePlayers } from "./3d/RemotePlayers";
import { ResolusiSuai } from "./3d/ResolusiSuai";
import { StreetProps } from "./3d/StreetProps";
import { SudutFoto } from "./3d/SudutFoto";
import { TandaSiap } from "./3d/TandaSiap";
import { TelefonTangan } from "./3d/TelefonTangan";
import { WatakTetap } from "./3d/WatakTetap";
import { WorldEnvironment } from "./3d/WorldEnvironment";
import { useCharacterSet } from "./3d/character-style";
import { detikDunia, jamMaju } from "./3d/jam-maju";
import { bindInteractKey } from "./3d/player/input";
import { bolehPulih, tungguKonteks } from "./3d/pulih-paparan";
import { RESOLUSI_PENUH } from "./3d/resolusi";
import { RUPA_BAHARU, TELEFON, tandaLambat } from "./3d/rupa";
export { mulaPramuat } from "./3d/pramuat";
import { LoriRaju } from "./3d/LoriRaju";
import { TouchJoystick } from "./TouchJoystick";

const OrangAwam = lazy(() => import("./3d/realistik/OrangAwam"));
const Pelanggan = lazy(() => import("./3d/realistik/Pelanggan"));
const Penerima = lazy(() => import("./3d/realistik/Penerima"));

const remoteLabelSlots = Array.from({ length: MAX_LABELS }, (_, slot) => slot);

/**
 * Di belakang skrin pembuka tiada siapa melihat orang berjalan. Pada telefon, 60 bingkai sesaat di situ mengambil masa
 * CPU daripada kerja yang menyiapkan bandar.
 */
const SELA_MUAT_MS = 120;
function IramaMuat() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const id = window.setInterval(() => invalidate(), SELA_MUAT_MS);
    return () => window.clearInterval(id);
  }, [invalidate]);
  return null;
}

function SoloAutosave() {
  useEffect(() => startAutosave(saveBackends.current), []);
  // Titik selamat pertama hanya tiba semasa bertolak; kurier baharu tidak boleh hilang sebelum itu.
  useEffect(() => {
    if (useGameStateStore.getState().jamAkhir === null) void saveNow(saveBackends.current, Date.now(), true);
  }, []);
  useEffect(() => mulaSelaras(), []);
  return null;
}

/**
 * `bermain` palsu: dunia sedia di belakang menu, tanpa HUD, input, jam atau autosave. Rupa ringan tidak kelihatan
 * di situ, jadi ia berhenti melukis sebaik siap.
 */
export function GameScene3D({ bermain = true }: { bermain?: boolean }) {
  const online = useOnlineWorld((state) => state.active);
  const haus = useOnlineWorld((state) => state.haus);
  /** Pemain lain ada dalam dunia ini: bilik online, atau bandar awam di sekeliling permainan solo. */
  const ramai = useOnline((s) => s.players.length > 1) && bermain;
  const siap = useMuat((s) => s.siap);
  const characterSet = useCharacterSet((state) => state.id);
  useEffect(() => (online && bermain ? startOnlinePresence() : undefined), [online, bermain]);
  useEffect(() => (bermain && !online ? mulaBandar() : undefined), [bermain, online]);
  useEffect(() => (bermain ? mulaKiraan() : undefined), [bermain]);
  const [paparan, setPaparan] = useState<"hidup" | "pulih" | "mati">("hidup");
  const contextLost = paparan !== "hidup";
  const [resolusi, setResolusi] = useState(RESOLUSI_PENUH);
  // Seperti butang sentuh, kekunci interaksi tersedia bersama HUD semasa dunia dimuat.
  useLayoutEffect(
    () => (contextLost || !bermain ? undefined : bindInteractKey(performInteract)),
    [contextLost, bermain],
  );
  const [remoteNames, setRemoteNames] = useState<RemoteLabel[]>([]);
  const labels = useRef<(HTMLSpanElement | null)[]>([]);

  const tegak = useTegak();
  const handleContextLost = useCallback((e: Event) => {
    e.preventDefault();
    // Pelayar yang kehabisan memori mungkin mematikan halaman ini pula.
    void saveNow(saveBackends.current, Date.now(), true);
    if (bolehPulih()) {
      mulaMuat();
      setPaparan("pulih");
      return;
    }
    // Muat semula selepas ini memakai rupa ringan, bukan mengulang kegagalan yang sama.
    if (RUPA_BAHARU && TELEFON) tandaLambat();
    setPaparan("mati");
    // Skrin pembuka tidak boleh menunggu bandar yang sudah hilang.
    siapMuat();
  }, []);

  useEffect(() => {
    if (paparan !== "pulih") return;
    return tungguKonteks((ada) => {
      setPaparan(ada ? "hidup" : "mati");
      if (!ada) siapMuat();
    });
  }, [paparan]);

  useEffect(() => {
    // Solo berhenti seketika di belakang skrin "Pusingkan telefon"; jam online milik pelayan.
    if (contextLost || !bermain || (tegak && !online)) return;
    return detikDunia((saat) => {
      // Lumba mengambil kira-kira dua jam permainan; hari kerja tidak patut habis kerananya.
      if (kenderaanAsal()) return;
      const { advanceWorldClock, worldMinutes } = useGameStateStore.getState();
      advanceWorldClock(online ? langkahJam(worldMinutes, saat) : saat);
    }, online);
  }, [contextLost, bermain, online, tegak]);

  useEffect(() => {
    if (bermain) return pantauTamat();
  }, [bermain]);

  // Kembali ke menu: tiada bingkai lagi untuk menghentikan bunyi enjin dan hujan.
  useEffect(() => {
    if (!bermain) return;
    return () => {
      radioNaik(false);
      if (!RUPA_BAHARU) worldAudio()?.stopWorld();
    };
  }, [bermain]);

  useEffect(() => {
    // Kanvas yang dipasang semula ialah unsur baharu.
    const canvas = contextLost ? null : document.querySelector("canvas");
    if (!canvas) return;
    canvas.addEventListener("webglcontextlost", handleContextLost);
    return () => canvas.removeEventListener("webglcontextlost", handleContextLost);
  }, [handleContextLost, contextLost]);

  // Kekal dipasang tanpa paparan, supaya memuat semula dari skrin ralat menyimpan kemajuan dahulu.
  const simpan = bermain && !online && <SoloAutosave />;
  // Skrin muat menutup tempat ini.
  if (paparan === "pulih") return simpan;
  if (paparan === "mati") {
    return (
      <div className="ralat-penuh" role="alert">
        <h2>Paparan 3D terhenti</h2>
        <p>Pelayar kehabisan memori grafik atau tidak menyokong WebGL 2. Kemajuan anda disimpan.</p>
        <button type="button" className="wh-btn wh-btn--primary" onClick={() => window.location.reload()}>
          Muat semula permainan
        </button>
        {simpan}
      </div>
    );
  }

  // Rupa ringan: gambar menu menutup bandar, jadi pelayar tidak perlu menggubahnya.
  const nampak = bermain || RUPA_BAHARU ? undefined : "hidden";
  return (
    <div style={{ height: "100%", width: "100%", position: "relative", visibility: nampak }}>
      <Canvas
        shadows={false}
        frameloop={RUPA_BAHARU && !siap ? "demand" : bermain || RUPA_BAHARU || !siap ? "always" : "never"}
        dpr={[1, resolusi]}
        camera={{ position: [0, 5, 10], fov: 60, far: 900 }}
        style={{ background: "#cfe0ee" }}
        onCreated={({ clock }) => jamMaju(clock)}
      >
        {/* Langit, kabus, matahari dan bayang-bayang (Pelan 011). Canvas shadows={false}:
            Atmosphere menghidupkan shadowMap terus pada renderer ikut tetapan grafik. */}
        {bermain && !RUPA_BAHARU && <ResolusiSuai onTurun={setResolusi} />}
        <Atmosphere />
        {RUPA_BAHARU && !siap && <IramaMuat />}
        <Rain />

        {/* Kanvas kekal kelihatan semasa bahagian dunia masih dimuat. */}
        <Suspense fallback={null}>
          {/* Camera follow player */}
          <CameraFollow />
          {!RUPA_BAHARU && <TandaSiap />}

          {/* Player + Motor */}
          <PlayerController />
          <TelefonTangan />
          <EngineAudio />
          <BayangSentuh />

          {/* World */}
          <WorldEnvironment />
          <Suspense fallback={null}>
            <CityBlocks />
          </Suspense>
          <Suspense fallback={null}>
            <StreetProps />
          </Suspense>
          <WarehouseBuilding />
          <GudangPekerja />
          <ParselMeja />
          <Pameran />
          {(!online || haus) && <WatakTetap />}
          <Destinations />

          {/* Delivery zones */}
          <DeliveryZones />
          <HiasanMusim />
          {!online && <DataranAcara />}
          <PapanIklan />
          <SudutFoto />

          {/* NPC Traffic */}
          <NPCTraffic />
          {(characterSet === "mini" || characterSet === "realistik") && (
            <Suspense fallback={null}>
              {RUPA_BAHARU && characterSet === "realistik" ? (
                <OrangAwam />
              ) : (
                <Pedestrians key={characterSet} realistic={characterSet === "realistik"} />
              )}
            </Suspense>
          )}

          {/* Receiver figures at delivery zones */}
          <Suspense fallback={null}>
            {RUPA_BAHARU && characterSet === "realistik" ? <Penerima /> : <Receiver />}
          </Suspense>
          <Suspense fallback={null}>{RUPA_BAHARU && characterSet === "realistik" && <Pelanggan />}</Suspense>

          {/* Interaction prompt */}
          <InteractionPrompt />

          {/* Delivery system controller */}
          <DeliverySystemController />
          {bermain && !online && <PetiLumba />}
          {bermain && !online && <DuniaPendek />}
          {!online && <PemanduTutorial />}
          {bermain && <LoriRaju />}

          {/* 3D overlay HUD */}
          {!online && <HUD3D />}
          {/* Ukur babak permainan hanya selepas dunia dipasang. */}
          {import.meta.env.DEV && <RenderInfoProbe />}
        </Suspense>

        {(online || ramai) && <RemotePlayers labels={labels} onNames={setRemoteNames} />}
      </Canvas>
      {(online || ramai) &&
        remoteLabelSlots.map(
          (slot) =>
            remoteNames[slot] && (
              <span
                className="online-player-name"
                data-kata={remoteNames[slot].kata ? "" : undefined}
                key={slot}
                ref={(el) => {
                  labels.current[slot] = el;
                }}
              >
                {remoteNames[slot].kata && <em className="online-player-kata">{remoteNames[slot].kata}</em>}
                <span>{remoteNames[slot].name}</span>
                <br />
                <small>{remoteNames[slot].grade}</small>
              </span>
            ),
        )}

      {bermain && (
        <>
          <TouchJoystick />
          {simpan}
          <WarehousePanel />
          {(!online || haus) && <FuelPanel />}
          {(!online || haus) && <ChargePanel />}
          <PanelTempat />
          <TiraiRaju />
          <AdeganTunda />
          <NavArrow />
          <Minimap />
        </>
      )}
      {shouldShowFps(import.meta.env.DEV, window.location.search) && <FpsOverlay />}
    </div>
  );
}
