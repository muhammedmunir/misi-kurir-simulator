import { topiPeranti } from "@/bengkel/kedai-topi";
import { HAUS_BAHARU, pakaiHaus } from "@/bersama/haus";
import { mergePool } from "@/bersama/online-parcel";
import { careerForMinutes } from "@/career/missions";
import { mulaOnline } from "@/components/3d/player/new-game-start";
import { flushVehicleDistance } from "@/components/3d/player/vehicle";
import { getWorldState, restoreWorld } from "@/components/3d/player/world-state";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { turunPentas } from "@/store/pentas";
import { Scene } from "@/types/scene";
import { newGameVehicles } from "@/vehicles/garage";
import { cuacaBersama } from "@/world/musim";
import { create } from "zustand";
import { createSession } from "./delivery-system";
import { hausDalamBilik, laporHaus, mulaHausOnline } from "./haus-online";
import { cancelOnlineAction, sendOnlineAct, useOnline } from "./online-client";
import { onlineIdentity } from "./online-identity";
import { minitBersama } from "./online-jam";
import { remoteTracks, remoteView } from "./online-remotes";

export const useOnlineWorld = create<{
  active: boolean;
  vehicleId: string | null;
  /** Pelayan bilik ini menyimpan keadaan, minyak dan bateri: kenderaan haus, dan bengkel serta stesen dibuka. */
  haus: boolean;
}>(() => ({ active: false, vehicleId: null, haus: false }));

/** Bilik pada pelayan lama atau pemain tetamu: kenderaan tidak haus dan tiada apa-apa dibayar. */
export const bilikTanpaHaus = (): boolean => {
  const { active, haus } = useOnlineWorld.getState();
  return active && !haus;
};

let hentiHaus: (() => void) | undefined;
let solo:
  | {
      game: ReturnType<typeof useGameStateStore.getState>;
      delivery: ReturnType<typeof useDeliveryStore.getState>;
      world: ReturnType<typeof getWorldState>;
    }
  | undefined;

export function enterOnlineWorld(vehicleId: string, name = "Pemain online", look?: string): boolean {
  const vehicle = newGameVehicles().vehicles.find(({ id }) => id === vehicleId);
  if (!vehicle || solo || useOnline.getState().reconnecting) return false;
  // Kedudukan solo dipulangkan dari pentas menu dahulu; jika tidak, ia akan menindih tempat mula online.
  turunPentas();
  solo = { game: useGameStateStore.getState(), delivery: useDeliveryStore.getState(), world: getWorldState() };
  const haus = useOnline.getState().profil?.haus;
  useOnlineWorld.setState({ active: true, vehicleId, haus: !!haus });
  cuacaBersama(true);
  solo.game.createNewGame(name, look);
  const gaya = topiPeranti();
  if (gaya) solo.game.updatePlayer(() => ({ topi: { gaya, milik: [] } }));
  const minit = minitBersama();
  useGameStateStore.setState({
    vehicles: [pakaiHaus({ ...vehicle, owned: true }, haus?.[vehicleId] ?? HAUS_BAHARU)],
    activeVehicleId: vehicleId,
    // Cuaca bilik mengikut jam bersama, bukan pilihan simpanan solo.
    settings: { ...solo.game.settings, rainMode: "auto" },
    ...(minit === null ? {} : { worldMinutes: minit, career: careerForMinutes(minit) }),
  });
  useDeliveryStore.setState({
    session: mergePool(createSession(), useOnline.getState().pool, Date.now()),
    nextCustomer: undefined,
  });
  if (haus) hentiHaus = mulaHausOnline();
  const { playerId } = onlineIdentity();
  restoreWorld(mulaOnline(useOnline.getState().players.findIndex((p) => p.id === playerId)));
  return true;
}

export function leaveOnlineWorld(): void {
  if (!solo) return;
  cancelOnlineAction();
  hentiHaus?.();
  hentiHaus = undefined;
  const { game, delivery, world } = solo;
  solo = undefined;
  useGameStateStore.setState(game, true);
  useDeliveryStore.setState(delivery, true);
  restoreWorld(world);
  remoteTracks.clear();
  remoteView.current = [];
  useOnlineWorld.setState({ active: false, vehicleId: null, haus: false });
  cuacaBersama(false);
}

/** Haus yang belum dilaporkan dihantar sementara sambungan masih terbuka. */
export function laporSebelumKeluar(): void {
  if (!hausDalamBilik()) return;
  flushVehicleDistance();
  laporHaus();
}

export function returnToOnlineLobby(): void {
  laporSebelumKeluar();
  if (useOnlineWorld.getState().active) sendOnlineAct({ t: "act", a: "lobi" });
  useSceneStore.setState({ currentScene: Scene.ONLINE, nextScene: null, isTransitioning: false });
  leaveOnlineWorld();
}
