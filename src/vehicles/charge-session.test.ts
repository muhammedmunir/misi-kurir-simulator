import { getWorldState, performInteract, restoreWorld } from "@/components/3d/PlayerController";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { expect, it } from "vitest";
import { advanceCharging, useCharging } from "./charge-session";
import { CHARGE_STATIONS } from "./charge-stations";
import { useIsian } from "./isian";

it("cas di lot hanya semasa sesi terbuka dan menghadkan langkah bingkai panjang", () => {
  const previous = getWorldState();
  useDeliveryStore.getState().reset();
  const game = useGameStateStore.getState();
  game.createNewGame("Ujian cas");
  const station = CHARGE_STATIONS[0];
  const world = { pos: station.position, motor: { ...station.position, heading: 0 }, onFoot: true };
  try {
    useGameStateStore.setState(({ vehicles }) => ({
      vehicles: vehicles.map((v) => (v.id === "e-moto-pantas" ? { ...v, owned: true, fuel: 1 } : v)),
      activeVehicleId: "e-moto-pantas",
    }));
    restoreWorld(world);
    performInteract();
    expect(useCharging.getState().station).toBe(station);
    useCharging.setState({ charging: true });
    const money = () => useGameStateStore.getState().player?.money ?? 0;
    const before = money();
    // Kabel masih dibawa ke kenderaan: tiada tenaga dan tiada bayaran lagi.
    useIsian.setState({ menyambung: true });
    advanceCharging(10);
    expect(money()).toBe(before);
    expect(useCharging.getState().charging).toBe(true);
    useIsian.setState({ menyambung: false });
    advanceCharging(10);
    expect(before - money()).toBeCloseTo(0.075);
    restoreWorld(world);
    advanceCharging(0.25);
    expect(before - money()).toBeCloseTo(0.075);
    expect(useCharging.getState()).toMatchObject({ station: null, charging: false });
  } finally {
    useIsian.setState({ menyambung: false });
    game.resetGame();
    restoreWorld(previous);
  }
});
