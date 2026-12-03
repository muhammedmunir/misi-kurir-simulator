import { createSession } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { expect, it, vi } from "vitest";
import { startAutosave } from "./autosave";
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

it("menyimpan bateri dan wang selepas cas dan naik taraf, bukan setiap susutan", async () => {
  const game = useGameStateStore.getState();
  game.createNewGame("Kurir Ujian");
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
    game.drainScooter(4000);
    expect(await backend.read()).toBeNull();
    expect(game.chargeScooter()).toBe(true);
    expect(await backend.read()).toMatchObject({ player: { money: initialMoney - 1 } });
    expect(await backend.read()).toHaveProperty("vehicles.0.fuel", 5);
    expect(game.buyScooterUpgrade("kapasiti")).toBe(true);
    expect(await backend.read()).toMatchObject({ player: { money: initialMoney - 121 } });
    expect(await backend.read()).toHaveProperty("vehicles.0.specs.cargoCapacity", 26);
  } finally {
    stop();
    useDeliveryStore.getState().reset();
    game.resetGame();
  }
});
