import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { afterEach, beforeEach, expect, it } from "vitest";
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

it("mengekalkan pilihan Hujan dari menu apabila memulakan permainan atau memuat simpanan", async () => {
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

it("menolak career rosak tanpa menukar keadaan atau menulis semula simpanan", async () => {
  const before = useGameStateStore.getState();
  const career = before.career;
  const raw = { ...buildSave(123), career: { ...career, missions: [career.missions[0], ...career.missions] } };
  const backend = memorySave(raw);
  expect(await loadSaved(backend)).toEqual({ ok: false, error: "Simpanan rosak: Misi harian tidak sah" });
  expect(useGameStateStore.getState()).toBe(before);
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
