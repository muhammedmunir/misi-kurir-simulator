import { MOTOR_START } from "@/components/3d/player/constants";
import { getWorldState, restoreWorld } from "@/components/3d/player/world-state";
import { ONLINE_SPAWN } from "@/online/presence";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { Scene } from "@/types/scene";
import { newGameVehicles } from "@/vehicles/garage";
import { create } from "zustand";
import { createSession } from "./delivery-system";
import { remoteTracks, remoteView } from "./online-remotes";

export const useOnlineWorld = create<{ active: boolean; vehicleId: string | null }>(() => ({
  active: false,
  vehicleId: null,
}));

let solo:
  | {
      game: ReturnType<typeof useGameStateStore.getState>;
      delivery: ReturnType<typeof useDeliveryStore.getState>;
      world: ReturnType<typeof getWorldState>;
    }
  | undefined;

export function enterOnlineWorld(vehicleId: string, name = "Pemain online"): boolean {
  const vehicle = newGameVehicles().vehicles.find(({ id }) => id === vehicleId);
  if (!vehicle || solo) return false;
  solo = { game: useGameStateStore.getState(), delivery: useDeliveryStore.getState(), world: getWorldState() };
  useOnlineWorld.setState({ active: true, vehicleId });
  solo.game.createNewGame(name);
  useGameStateStore.setState({
    vehicles: [{ ...vehicle, owned: true }],
    activeVehicleId: vehicleId,
    settings: solo.game.settings,
  });
  useDeliveryStore.setState({ session: createSession(), nextCustomer: undefined });
  restoreWorld({ pos: ONLINE_SPAWN, onFoot: true, motor: { ...MOTOR_START, heading: 0 } });
  return true;
}

export function leaveOnlineWorld(): void {
  if (!solo) return;
  const { game, delivery, world } = solo;
  solo = undefined;
  useGameStateStore.setState(game, true);
  useDeliveryStore.setState(delivery, true);
  restoreWorld(world);
  remoteTracks.clear();
  remoteView.current = [];
  useOnlineWorld.setState({ active: false, vehicleId: null });
}

export function returnToOnlineLobby(): void {
  useSceneStore.setState({ currentScene: Scene.ONLINE, nextScene: null, isTransitioning: false });
  leaveOnlineWorld();
}
