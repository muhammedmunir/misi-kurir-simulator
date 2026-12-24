import { getWorldState, performInteract, readActionButton, restoreWorld } from "@/components/3d/PlayerController";
import { stepPlayerFrame } from "@/components/3d/player/frame";
import { playerMutable } from "@/components/3d/player/state";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { Object3D } from "three";
import { expect, it } from "vitest";
import { advanceCharging, stopCharging, useCharging } from "./charge-session";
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

it("menutup panel tanpa cas penuh membenarkan pemain naik; menjauh menawarkan stesen semula", () => {
  const previous = getWorldState();
  useDeliveryStore.getState().reset();
  const game = useGameStateStore.getState();
  game.createNewGame("Ujian cas");
  const station = CHARGE_STATIONS[0];
  const world = { pos: station.position, motor: { ...station.position, heading: 0 }, onFoot: true };
  const ctx = {
    refs: { player: new Object3D(), motor: null, rider: null, parcel: null, boxes: [], bulk: null, sack: null },
    bicycle: false,
    mini: false,
    riderOffset: [0, 0, 0] as [number, number, number],
  };
  try {
    useGameStateStore.setState(({ vehicles, player }) => ({
      vehicles: vehicles.map((v) => (v.id === "e-moto-pantas" ? { ...v, owned: true, fuel: 1 } : v)),
      activeVehicleId: "e-moto-pantas",
      player: player && { ...player, money: 0 },
    }));
    restoreWorld(world);
    const label = readActionButton().label;
    expect(label).toMatch(/BATERI$/);
    performInteract();
    expect(useCharging.getState().station).toBe(station);
    stopCharging(true);
    expect(readActionButton()).toEqual({ label: "NAIK MOTOR", enabled: true });

    // Menjauh, kemudian kembali.
    playerMutable.pos.x += 12;
    stepPlayerFrame(1 / 60, ctx);
    playerMutable.pos.x -= 12;
    expect(readActionButton().label).toBe(label);

    performInteract();
    stopCharging(true);
    performInteract();
    expect(playerMutable.transition?.kind).toBe("mounting");
    expect(playerMutable.onFoot).toBe(false);
    expect(useCharging.getState()).toMatchObject({ station: null, ditolak: null });
  } finally {
    game.resetGame();
    restoreWorld(previous);
  }
});
