import { codChange } from "@/delivery/cod";
import { useDeliveryStore } from "@/store/delivery";
import { DEFAULT_VEHICLES, useGameStateStore } from "@/store/gamestate";
import { CAFE, SHOP, deliveringTo, testDeps } from "@/test/delivery-fixtures";
import { modelOf } from "@/vehicles/catalog";
import { afterEach, beforeEach, expect, it } from "vitest";
import { startAutosave } from "./autosave";
import type { SaveBackend } from "./backend";
import { loadSaved, saveNow } from "./save-game";
import { buildSave, validateSave } from "./save-schema";

beforeEach(() => {
  useGameStateStore.getState().createNewGame("Kurir Ujian");
  useDeliveryStore.getState().reset();
});
afterEach(() => useGameStateStore.getState().resetGame());

function memorySave(initial: unknown = null): SaveBackend {
  let data: unknown = initial;
  return {
    async read() {
      return data;
    },
    async write(value) {
      data = structuredClone(value);
    },
    async clear() {
      data = null;
    },
  };
}

it("permainan baharu hanya memiliki basikal dan memulihkannya sebagai kenderaan aktif", async () => {
  const game = useGameStateStore.getState();
  expect(game.activeVehicleId).toBe("basikal");
  expect(game.vehicles.filter((v) => v.owned).map((v) => v.id)).toEqual(["basikal"]);
  const backend = memorySave();
  expect(await saveNow(backend, 123)).toBe(true);
  expect(await backend.read()).toMatchObject({ version: 1, activeVehicleId: "basikal" });
  game.resetGame();
  expect(await loadSaved(backend)).toEqual({ ok: true });
  expect(useGameStateStore.getState()).toMatchObject({ activeVehicleId: "basikal", vehicles: game.vehicles });
});

it.each([undefined, "tidak-wujud", 42])("memulihkan skuter UUID v1 dengan pilihan aktif %s", async (activeId) => {
  const scooter = DEFAULT_VEHICLES.find((v) => v.id === "gen-2-matic");
  if (!scooter) throw new Error("Rekod skuter ujian tiada");
  const legacy = {
    ...scooter,
    id: "9eaa5296-6727-49ac-81a1-3d9b227af97b",
    owned: true,
    fuel: 3.2,
    specs: { ...scooter.specs, cargoCapacity: 32, cargoWeight: 25, fuelCapacity: 8, acceleration: 0.8 },
  };
  const { activeVehicleId: _active, ...save } = buildSave(123);
  const raw = {
    ...save,
    vehicles: [legacy, legacy, ...DEFAULT_VEHICLES.filter((v) => v.id === "bebek-classic")],
    ...(activeId !== undefined && { activeVehicleId: activeId }),
  };
  const backend = memorySave(raw);
  expect(await loadSaved(backend)).toEqual({ ok: true });
  const { vehicles, activeVehicleId } = useGameStateStore.getState();
  expect(activeVehicleId).toBe("gen-2-matic");
  // Nama mengikut katalog supaya simpanan lama terbuka dalam bahasa semasa.
  expect(vehicles.find((v) => v.id === activeVehicleId)).toEqual({
    ...legacy,
    id: "gen-2-matic",
    name: modelOf("gen-2-matic")?.name,
  });
  expect(
    vehicles
      .filter((v) => v.owned)
      .map((v) => v.id)
      .sort(),
  ).toEqual(["basikal", "gen-2-matic"]);
  expect(new Set(vehicles.map((v) => v.id)).size).toBe(vehicles.length);
  expect(await backend.read()).toBe(raw);
  expect(await saveNow(backend, 456)).toBe(true);
  expect(await backend.read()).toMatchObject({ version: 1, activeVehicleId });
  useGameStateStore.getState().createNewGame("Kurir Kedua");
  expect(await loadSaved(backend)).toEqual({ ok: true });
  expect(useGameStateStore.getState()).toMatchObject({ vehicles, activeVehicleId });
});

it.each([false, true])("mengira setiap paket COD sekali (muat semula: %s)", async (reload) => {
  const session = deliveringTo([SHOP, CAFE]);
  useDeliveryStore.setState({
    deps: testDeps([0]),
    session: { ...session, cargo: session.cargo.map((p) => ({ ...p, paymentMethod: "cod", codAmount: 14 })) },
  });
  const delivery = useDeliveryStore.getState();
  const game = useGameStateStore.getState;
  const progress = () => game().career.missions.find((m) => m.kind === "codCollected")?.progress;
  const player = game().player;
  if (!player) throw new Error("Pemain ujian belum diwujudkan");
  const collect = (zone: typeof SHOP, now: number) => {
    delivery.setNearbyZone(zone);
    expect(delivery.interact(now, { onFoot: true }).result?.action).toBe("open_handover");
    delivery.collectCod(codChange(14), now + 1);
    expect(useDeliveryStore.getState().session.handover?.codCollected).toBe(true);
    delivery.cancelHandover();
  };

  const backend = memorySave(buildSave(4000));
  const stop = reload ? startAutosave(backend) : () => {};
  try {
    collect(SHOP, 5000);
    expect(progress()).toBe(1);
    if (reload) {
      delivery.reset();
      game().createNewGame("Kurir Kedua");
      expect(await loadSaved(backend)).toEqual({ ok: true });
      expect(progress()).toBe(1);
      useDeliveryStore.setState({ deps: testDeps([0]) });
    }

    collect(SHOP, 6000);
    expect(progress()).toBe(1);
    expect(game().player).toMatchObject({ money: player.money, xp: player.xp });

    collect(CAFE, 7000);
    expect(progress()).toBe(2);
    expect(game().player).toMatchObject({ money: player.money + 8, xp: player.xp + 25 });
  } finally {
    stop();
  }
});

it("menyimpan dan memulihkan minit permainan dalam save v1", async () => {
  const backend = memorySave();
  useGameStateStore.setState({ worldMinutes: 1170.5 });
  expect(await saveNow(backend, 123)).toBe(true);
  expect(await backend.read()).toMatchObject({ version: 1, worldMinutes: 1170.5 });
  useGameStateStore.setState({ worldMinutes: 480 });
  expect(await loadSaved(backend)).toEqual({ ok: true });
  expect(useGameStateStore.getState().worldMinutes).toBe(1170.5);
});

it("memulihkan save lama tanpa jam atau pilihan hujan", async () => {
  const oldSave = buildSave(123);
  const raw = { ...oldSave, worldMinutes: undefined, settings: { ...oldSave.settings, rainMode: undefined } };
  useGameStateStore.setState({ worldMinutes: 1170 });
  expect(await loadSaved(memorySave(raw))).toEqual({ ok: true });
  expect(useGameStateStore.getState()).toMatchObject({ worldMinutes: 480, settings: { rainMode: "auto" } });
});

it("simpanan lama dengan hujan dipaksa kembali mengikut jam permainan", async () => {
  const oldSave = buildSave(123);
  const raw = { ...oldSave, settings: { ...oldSave.settings, rainMode: "off" } };
  useGameStateStore.setState({ rainModeOverride: null });
  expect(await loadSaved(memorySave(raw))).toEqual({ ok: true });
  expect(useGameStateStore.getState().settings.rainMode).toBe("auto");
});

it("mengekalkan hujan mod ujian apabila memulakan permainan atau memuat simpanan", async () => {
  const previous = memorySave(buildSave(123));
  useGameStateStore.getState().setRainMode("on");
  useGameStateStore.getState().createNewGame("Kurir Kedua");
  expect(useGameStateStore.getState().settings.rainMode).toBe("on");
  expect(await loadSaved(previous)).toEqual({ ok: true });
  expect(useGameStateStore.getState().settings.rainMode).toBe("on");
});

it.each([-1, 1440, Number.NaN, "480"])("menolak minit permainan yang tidak sah: %s", (worldMinutes) => {
  expect(validateSave({ ...buildSave(123), worldMinutes })).toMatchObject({ ok: false });
});

it("memuat simpanan v1 tanpa career dan menjana misi hari semasa", async () => {
  const { career: _career, ...raw } = buildSave(123);
  useGameStateStore.getState().recordMissionEvents(["delivered"]);
  expect(await loadSaved(memorySave(raw))).toEqual({ ok: true });
  const { career } = useGameStateStore.getState();
  expect(career.day).toBe(0);
  expect(career.missions.map((m) => m.progress)).toEqual([0, 0, 0]);
});

it("career rosak dibuang dan dijana semula tanpa menolak data lain atau menulis semula simpanan", async () => {
  const career = useGameStateStore.getState().career;
  const raw = { ...buildSave(123), career: { ...career, missions: [career.missions[0], ...career.missions] } };
  const backend = memorySave(raw);
  useGameStateStore.getState().recordMissionEvents(["delivered"]);
  expect(await loadSaved(backend)).toEqual({ ok: true });
  const state = useGameStateStore.getState();
  expect(state.player).toEqual(raw.player);
  expect(state.career.missions.map((m) => m.progress)).toEqual([0, 0, 0]);
  expect(await backend.read()).toBe(raw);
});

it("memulihkan kemajuan tanpa kredit berganda dan menggilirkan misi pada tengah malam", async () => {
  const game = useGameStateStore.getState();
  if (!game.player) throw new Error("Pemain ujian belum diwujudkan");
  game.recordMissionEvents(["parkedProper", "delivered", "delivered", "delivered"]);
  const { player, career } = useGameStateStore.getState();
  expect(player?.money).toBe(game.player.money + 12);
  expect(player?.xp).toBe(game.player.xp + 40);
  expect(career.missions.find((m) => m.kind === "parkedProper")?.progress).toBe(1);
  useGameStateStore.setState({ worldMinutes: 1439 });
  const backend = memorySave();
  expect(await saveNow(backend, 123)).toBe(true);
  game.createNewGame("Kurir Kedua");
  expect(await loadSaved(backend)).toEqual({ ok: true });
  expect(useGameStateStore.getState()).toMatchObject({ player, career });
  game.recordMissionEvents(["delivered"]);
  expect(useGameStateStore.getState().player).toEqual(player);
  game.advanceWorldClock(2);
  expect(useGameStateStore.getState()).toMatchObject({ worldMinutes: 1, career: { day: 1 } });
  expect(useGameStateStore.getState().career.missions.map((m) => [m.kind, m.progress])).toEqual([
    ["delivered", 0],
    ["parkedProper", 0],
    ["expressOnTime", 0],
  ]);
});
