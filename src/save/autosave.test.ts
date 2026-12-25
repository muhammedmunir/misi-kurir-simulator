import { performInteract, playerState, restoreWorld } from "@/components/3d/PlayerController";
import { createSession } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { SHOP, deliveringTo } from "@/test/delivery-fixtures";
import { advanceCharging, stopCharging, useCharging } from "@/vehicles/charge-session";
import { expect, it, vi } from "vitest";
import { pauseAutosave, resumeAutosave, startAutosave } from "./autosave";
import type { SaveBackend } from "./backend";

// Aliran alamat kini membuka serah terima. Suntik hasil terus `deliver`
// untuk menguji susunan kredit pada cabang yang masih dikendalikan oleh stor.
vi.mock(import("@/lib/delivery-system"), async (load) => ({
  ...(await load()),
  interact: (session: ReturnType<typeof createSession>) => ({
    result: { action: "deliver", message: "Paket diterima", reward: 12, xpReward: 5 },
    session: { ...session, phase: "complete" },
  }),
}));

it("menyimpan wang dan XP baharu apabila interact menamatkan penghantaran", async () => {
  const game = useGameStateStore.getState();
  const delivery = useDeliveryStore.getState();
  game.createNewGame("Kurir Ujian");
  const before = useGameStateStore.getState().player;
  if (!before) throw new Error("Pemain ujian tiada");
  const nearbyZone = delivery.zones.find((zone) => zone.id === "zone-delivery-1");
  if (!nearbyZone) throw new Error("Zon ujian tiada");
  useDeliveryStore.setState({ session: { ...createSession(), phase: "delivering", nearbyZone } });
  let latest: unknown = null;
  const backend: SaveBackend = {
    async read() {
      return latest;
    },
    async write(data) {
      latest = structuredClone(data);
    },
    async clear() {
      latest = null;
    },
  };

  const stop = startAutosave(backend);
  try {
    expect(delivery.interact(123, { onFoot: true }).result?.action).toBe("deliver");
    const player = useGameStateStore.getState().player;
    expect(player).toMatchObject({ money: before.money + 12, xp: before.xp + 5 });
    expect(await backend.read()).toMatchObject({ player: { money: player?.money, xp: player?.xp } });
  } finally {
    stop();
    delivery.reset();
    game.resetGame();
  }
});

it("pauseAutosave mematikan tulisan semasa meninggalkan halaman tetapi bukan autosave titik selamat", async () => {
  const game = useGameStateStore.getState();
  game.createNewGame("Kurir Ujian");
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  let latest: unknown = null;
  const backend: SaveBackend = {
    async read() {
      return latest;
    },
    async write(data) {
      latest = structuredClone(data);
    },
    async clear() {
      latest = null;
    },
  };
  const stop = startAutosave(backend);
  try {
    // Tulisan pertama: pembelian kenderaan (vehicleSaveRevision) → autosave titik selamat.
    const delivery = useDeliveryStore.getState();
    const pickup = delivery.zones.find((zone) => zone.type === "pickup");
    if (!pickup) throw new Error("Zon gudang tiada");
    delivery.reset();
    delivery.setNearbyZone(pickup);
    useGameStateStore.getState().updatePlayer(() => ({ money: 900, level: 5 }));
    expect(useGameStateStore.getState().buyVehicle("kapcai-110")).toEqual({ ok: true });
    const firstMoney = useGameStateStore.getState().player?.money;
    expect(await backend.read()).toMatchObject({ player: { money: firstMoney } });

    // Paused: tulisan semasa meninggalkan halaman tidak lagi menulis.
    expect(pauseAutosave()).toBe(1);
    useGameStateStore.getState().addMoney(7);
    const pausedMoney = useGameStateStore.getState().player?.money;
    window.dispatchEvent(new Event("pagehide"));
    visibility.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(await backend.read()).toMatchObject({ player: { money: firstMoney } });

    // Autosave titik selamat masih hidup selepas pause: pertukaran fasa masih menulis.
    const nearbyZone = delivery.zones.find((zone) => zone.id === "zone-delivery-1");
    if (!nearbyZone) throw new Error("Zon ujian tiada");
    useDeliveryStore.setState({ session: { ...createSession(), phase: "delivering", nearbyZone } });
    expect(await backend.read()).toMatchObject({ player: { money: pausedMoney } });
  } finally {
    stop();
    resumeAutosave();
    visibility.mockRestore();
    useDeliveryStore.getState().reset();
    game.resetGame();
  }
});

it("menyimpan pada hidden dan pagehide hanya sepanjang autosave aktif", async () => {
  const game = useGameStateStore.getState();
  game.createNewGame("Kurir Ujian");
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  let latest: unknown = null;
  const backend: SaveBackend = {
    async read() {
      return latest;
    },
    async write(data) {
      latest = structuredClone(data);
    },
    async clear() {
      latest = null;
    },
  };
  const stop = startAutosave(backend);
  try {
    document.dispatchEvent(new Event("visibilitychange"));
    expect(await backend.read()).toBeNull();

    useGameStateStore.getState().addMoney(12);
    const hiddenMoney = useGameStateStore.getState().player?.money;
    visibility.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(await backend.read()).toMatchObject({ player: { money: hiddenMoney } });

    useGameStateStore.getState().addMoney(7);
    const pagehideMoney = useGameStateStore.getState().player?.money;
    window.dispatchEvent(new Event("pagehide"));
    expect(await backend.read()).toMatchObject({ player: { money: pagehideMoney } });

    stop();
    useGameStateStore.getState().addMoney(23);
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("pagehide"));
    expect(await backend.read()).toMatchObject({ player: { money: pagehideMoney } });
  } finally {
    stop();
    visibility.mockRestore();
    useDeliveryStore.getState().reset();
    game.resetGame();
  }
});

it("menolak pertukaran di luar gudang, dengan paket di tangan atau semasa peralihan tunggangan", () => {
  const game = useGameStateStore.getState();
  const delivery = useDeliveryStore.getState();
  game.createNewGame("Kurir Garaj");
  game.updatePlayer(() => ({ money: 900, level: 5 }));
  const pickup = delivery.zones.find((zone) => zone.type === "pickup");
  if (!pickup) throw new Error("Zon gudang tiada");
  const beside = { pos: { x: 3, z: 2 }, onFoot: true, motor: { x: 2, z: 2, heading: 0 } };
  try {
    delivery.reset();
    expect(game.buyVehicle("kapcai-110")).toEqual({ ok: true });
    const revision = useGameStateStore.getState().vehicleSaveRevision;
    expect(game.switchVehicle("kapcai-110")).toEqual({ ok: false, reason: "Tukar kenderaan di gudang" });
    restoreWorld(beside);
    useDeliveryStore.setState(({ session }) => ({ session: { ...session, nearbyZone: pickup, carry: ["pkt"] } }));
    expect(game.switchVehicle("kapcai-110")).toEqual({ ok: false, reason: "Kosongkan muatan dan tangan dahulu" });
    useDeliveryStore.setState({ session: { ...deliveringTo([SHOP]), carry: [], nearbyZone: pickup } });
    expect(game.switchVehicle("kapcai-110")).toEqual({ ok: false, reason: "Kosongkan muatan dan tangan dahulu" });
    delivery.reset();
    performInteract();
    expect(playerState.motorTransition()).toBe("mounting");
    delivery.setNearbyZone(pickup);
    expect(game.switchVehicle("kapcai-110")).toEqual({ ok: false, reason: "Turun dari kenderaan dahulu" });
    expect(useGameStateStore.getState()).toMatchObject({ activeVehicleId: "basikal", vehicleSaveRevision: revision });
  } finally {
    restoreWorld(beside);
    delivery.reset();
    game.resetGame();
  }
});

it("menyimpan pembelian dan pertukaran bersama kedudukan parkir gudang", async () => {
  const game = useGameStateStore.getState();
  const delivery = useDeliveryStore.getState();
  game.createNewGame("Kurir Garaj");
  game.updatePlayer(() => ({ money: 900, level: 5 }));
  const pickup = delivery.zones.find((zone) => zone.type === "pickup");
  if (!pickup) throw new Error("Zon gudang tiada");
  delivery.reset();
  delivery.setNearbyZone(pickup);
  let latest: unknown;
  const backend: SaveBackend = {
    async read() {
      return latest;
    },
    async write(data) {
      latest = structuredClone(data);
    },
    async clear() {
      latest = undefined;
    },
  };
  const stop = startAutosave(backend);
  try {
    expect(game.buyVehicle("kapcai-110")).toEqual({ ok: true });
    expect(await backend.read()).toMatchObject({ player: { money: 100 }, activeVehicleId: "basikal" });
    restoreWorld({ pos: pickup.position, onFoot: true, motor: { x: 19, z: 23, heading: 1 } });
    expect(game.switchVehicle("kapcai-110")).toEqual({ ok: true });
    expect(await backend.read()).toMatchObject({
      activeVehicleId: "kapcai-110",
      world: { motor: { x: 17, z: 10, heading: Math.PI } },
      vehicles: expect.arrayContaining([expect.objectContaining({ id: "kapcai-110", owned: true, fuel: 4 })]),
    });
  } finally {
    stop();
    delivery.reset();
    game.resetGame();
  }
});

it("menyimpan bateri dan wang selepas cas dan naik taraf, bukan setiap susutan", async () => {
  const game = useGameStateStore.getState();
  game.createNewGame("Kurir Ujian");
  useGameStateStore.setState(({ vehicles }) => ({
    vehicles: vehicles.map((v) => (v.id === "gen-2-matic" ? { ...v, owned: true } : v)),
    activeVehicleId: "gen-2-matic",
  }));
  const savedScooter = async () => {
    const save = (await backend.read()) as { vehicles: { id: string }[] } | null;
    return save?.vehicles.find((v) => v.id === "gen-2-matic");
  };
  const initialMoney = useGameStateStore.getState().player?.money ?? 0;
  let latest: unknown = null;
  const backend: SaveBackend = {
    async read() {
      return latest;
    },
    async write(data) {
      latest = structuredClone(data);
    },
    async clear() {
      latest = null;
    },
  };
  const stop = startAutosave(backend);
  try {
    game.drainActive(4000);
    expect(await backend.read()).toBeNull();
    useDeliveryStore.setState((s) => ({ session: { ...s.session, panelOpen: true } }));
    useCharging.setState({ charging: true });
    advanceCharging(0.25);
    expect(await backend.read()).toBeNull();
    stopCharging();
    expect(await backend.read()).toMatchObject({ player: { money: initialMoney - 0.04 } });
    expect(await savedScooter()).toHaveProperty("fuel", 4.0375);
    expect(game.buyScooterUpgrade("kapasiti")).toBe(true);
    expect(await backend.read()).toMatchObject({ player: { money: initialMoney - 120.04 } });
    expect(await savedScooter()).toHaveProperty("specs.cargoCapacity", 26);
  } finally {
    stop();
    useDeliveryStore.getState().reset();
    game.resetGame();
  }
});
