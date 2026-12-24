import { EXPRESS_WINDOW_MS, expressDeadline } from "@/delivery/express";
import { useOnlineWorld } from "@/lib/online-world";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { SHOP, deliveringTo } from "@/test/delivery-fixtures";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SaveBackend } from "./backend";
import { loadSaved, saveNow } from "./save-game";
import type { SaveV1 } from "./save-schema";

const MULA = 1_000_000;
const JAM = 3_600_000;
const game = () => useGameStateStore.getState();
const tarikhAkhir = () => expressDeadline(useDeliveryStore.getState().session.cargo[0]);
/** Jam permainan bergerak `saat` saat bersama masa sebenar. */
const main = (saat: number) => {
  vi.advanceTimersByTime(saat * 1000);
  game().advanceWorldClock(saat);
};

let simpanan: SaveV1 | null = null;
const backend: SaveBackend = {
  read: async () => simpanan,
  write: async (data) => {
    simpanan = structuredClone(data) as SaveV1;
  },
  clear: async () => {},
};

beforeEach(() => {
  vi.useFakeTimers({ now: MULA });
  game().createNewGame("Aminah");
  const session = deliveringTo([SHOP], MULA);
  useDeliveryStore.setState({
    session: { ...session, cargo: session.cargo.map((p) => ({ ...p, priority: "express" as const })) },
  });
  main(0.5);
});
afterEach(() => {
  vi.useRealTimers();
  useOnlineWorld.setState({ active: false });
  useDeliveryStore.getState().reset();
  game().resetGame();
});

it("masa ekspres berjalan bersama jam, termasuk apabila tab tersembunyi mengejar masa sebenar", () => {
  for (let i = 0; i < 10; i++) main(0.5);
  main(300);
  expect(tarikhAkhir()).toBe(MULA + EXPRESS_WINDOW_MS);
});

it("masa ekspres berhenti selama jam berhenti di menu atau skrin menegak", () => {
  const { createdAt } = useDeliveryStore.getState().session.manifest ?? { createdAt: 0 };
  vi.advanceTimersByTime(JAM);
  main(0.5);
  expect(tarikhAkhir()).toBe(MULA + EXPRESS_WINDOW_MS + JAM);
  expect(useDeliveryStore.getState().session.manifest?.createdAt).toBe(createdAt + JAM);
  main(0.5);
  expect(tarikhAkhir()).toBe(MULA + EXPRESS_WINDOW_MS + JAM);
});

it("bertolak sejurus selepas jeda tidak mendapat masa tambahan", () => {
  vi.advanceTimersByTime(JAM);
  const session = deliveringTo([SHOP], Date.now() + 200);
  useDeliveryStore.setState({
    session: { ...session, cargo: session.cargo.map((p) => ({ ...p, priority: "express" as const })) },
  });
  main(0.5);
  expect(tarikhAkhir()).toBe(MULA + 500 + JAM + 200 + EXPRESS_WINDOW_MS);
});

it.each([true, false])("menyambung simpanan tidak menjadikan ekspres lewat (jamAkhir disimpan: %s)", async (baharu) => {
  // Disimpan semula di menu, dua minit selepas jam berhenti.
  if (baharu) vi.advanceTimersByTime(120_000);
  expect(await saveNow(backend, Date.now())).toBe(true);
  if (!baharu && simpanan) simpanan.jamAkhir = undefined;
  game().resetGame();
  useDeliveryStore.getState().reset();
  vi.advanceTimersByTime(JAM);
  expect(await loadSaved(backend)).toEqual({ ok: true });
  // Masa di menu selepas simpanan dimuat turut dikecualikan.
  vi.advanceTimersByTime(JAM);
  main(0.5);
  expect(tarikhAkhir()).toBe(MULA + EXPRESS_WINDOW_MS + 2 * JAM + (baharu ? 120_000 : 0));
});

it("online tidak terjejas", () => {
  useOnlineWorld.setState({ active: true });
  vi.advanceTimersByTime(JAM);
  main(0.5);
  expect(tarikhAkhir()).toBe(MULA + EXPRESS_WINDOW_MS);
});
