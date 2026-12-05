import { getWorldState, performInteract, restoreWorld } from "@/components/3d/PlayerController";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { expect, it } from "vitest";
import { FUEL_STATIONS, useFuelStation } from "./fuel-stations";

it("E di stesen membuka panel hanya apabila berjalan kaki", () => {
  const previous = getWorldState();
  const [{ position }] = FUEL_STATIONS;
  useDeliveryStore.getState().reset();
  try {
    restoreWorld({ pos: position, onFoot: true, motor: { x: 2, z: 2, heading: 0 } });
    performInteract();
    expect(useFuelStation.getState().station?.position).toEqual(position);
    useFuelStation.setState({ station: null });
    restoreWorld({ pos: position, onFoot: false, motor: { ...position, heading: 0 } });
    performInteract();
    expect(useFuelStation.getState().station).toBeNull();
  } finally {
    restoreWorld(previous);
  }
});

it("menggunakan baki sen penuh untuk isi separa", () => {
  const game = useGameStateStore.getState();
  game.createNewGame("Kurir Ujian");
  try {
    useGameStateStore.setState(({ vehicles }) => ({
      vehicles: vehicles.map((v) => (v.id === "kapcai-110" ? { ...v, owned: true, fuel: 0 } : v)),
      activeVehicleId: "kapcai-110",
    }));
    game.updatePlayer(() => ({ money: 0.29 }));
    expect(game.refillActive(true)).toBe(true);
    expect(useGameStateStore.getState().player?.money).toBe(0);
    expect(useGameStateStore.getState().vehicles.find((v) => v.id === "kapcai-110")?.fuel).toBeCloseTo(0.29 / 2.05);
  } finally {
    game.resetGame();
  }
});
