import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { usePentas } from "@/store/pentas";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { startAutosave } from "./autosave";
import type { SaveBackend } from "./backend";
import { loadSaved, saveNow } from "./save-game";
import { type SaveV1, buildSave } from "./save-schema";
import { TAB_LAIN } from "./tab";

let simpanan: SaveV1 | null = null;
const backend: SaveBackend = {
  read: async () => simpanan,
  write: async (data) => {
    simpanan = structuredClone(data) as SaveV1;
  },
  clear: async () => {
    simpanan = null;
  },
};
const game = () => useGameStateStore.getState();
/** Tab lain menyambung permainan yang sama dan menyimpan lebih banyak wang. */
const mainDiTabLain = (money: number) => {
  localStorage.setItem("mks-tab", `tab-lain-${money}`);
  const save = structuredClone(buildSave(Date.now()));
  simpanan = { ...save, player: { ...save.player, money } };
};
let henti = () => {};

beforeEach(() => {
  simpanan = null;
  game().createNewGame("Aminah");
  henti = startAutosave(backend);
  game().advanceWorldClock(1);
});
afterEach(() => {
  henti();
  vi.restoreAllMocks();
  localStorage.clear();
  useDeliveryStore.getState().reset();
  game().resetGame();
});

it("tab lama tidak menindih simpanan tab yang lebih baharu dan pemain dimaklumkan", async () => {
  expect(await saveNow(backend, 1)).toBe(true);
  mainDiTabLain(999);
  window.dispatchEvent(new Event("pagehide"));
  expect(await saveNow(backend, 2, true)).toBe(false);
  expect(simpanan?.player.money).toBe(999);
  expect(useDeliveryStore.getState().session.interactionMessage).toBe(TAB_LAIN);
});

it("menyambung di tab lama mengambil simpanan terkini, kemudian boleh menyimpan semula", async () => {
  mainDiTabLain(999);
  henti();
  henti = startAutosave(backend);
  await vi.waitFor(() => expect(game().player?.money).toBe(999));
  await vi.waitFor(async () => expect(await saveNow(backend, 3)).toBe(true));
});

it("menu yang dibuka semasa tab lain bermain mengambil kemajuan yang disimpan selepas itu", async () => {
  // Tab menu memuat simpanan ketika tab lain sudah bermain, kemudian tab lain menyimpan sekali lagi.
  expect(await saveNow(backend, 1)).toBe(true);
  henti();
  expect(await loadSaved(backend)).toEqual({ ok: true });
  const dilihat = localStorage.getItem("mks-tab");
  vi.spyOn(usePentas, "getState").mockReturnValue({ aktif: true, sudut: "menu" });
  expect(await saveNow(backend, 2)).toBe(true);
  expect(localStorage.getItem("mks-tab")).toBe(dilihat);
  vi.restoreAllMocks();
  expect(await saveNow(backend, 3)).toBe(true);
  expect(localStorage.getItem("mks-tab")).not.toBe(dilihat);
});

it("bacaan yang gagal tidak membenarkan tab lama menindih simpanan", async () => {
  mainDiTabLain(999);
  henti();
  const baca = vi.spyOn(backend, "read").mockRejectedValue(new Error("IndexedDB"));
  henti = startAutosave(backend);
  await vi.waitFor(() => expect(baca).toHaveBeenCalled());
  await Promise.resolve();
  expect(await saveNow(backend, 4)).toBe(false);
  expect(simpanan?.player.money).toBe(999);
});

it("permainan baharu di tab ini tetap menggantikan simpanan tab lain", async () => {
  mainDiTabLain(999);
  henti();
  game().createNewGame("Kurier Baharu");
  henti = startAutosave(backend);
  expect(await saveNow(backend, 3)).toBe(true);
  expect(simpanan?.player.name).toBe("Kurier Baharu");
});

it("muat semula, storan kosong atau storan disekat tidak menghalang simpanan", async () => {
  localStorage.setItem("mks-tab", "sesi-semalam");
  simpanan = structuredClone(buildSave(1));
  expect(await loadSaved(backend)).toEqual({ ok: true });
  expect(await saveNow(backend, 2)).toBe(true);
  localStorage.clear();
  expect(await saveNow(backend, 3)).toBe(true);
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("disekat");
  });
  expect(await saveNow(backend, 4)).toBe(true);
});
