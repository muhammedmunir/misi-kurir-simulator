import { MATA_AWAL, sampaiAwal } from "@/delivery/express";
import { ambilPesananUjian } from "@/delivery/makanan.ujian";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import type { Packet } from "@/types/game";
import { afterEach, beforeEach, expect, it } from "vitest";
import { beriGaya, kosongkanGaya, useGaya } from "./gaya";

const stor = useDeliveryStore.getState;
const xp = () => useGameStateStore.getState().player?.xp ?? 0;
beforeEach(() => {
  useGameStateStore.getState().createNewGame("Ujian");
  kosongkanGaya();
});
afterEach(() => {
  stor().reset();
  useGameStateStore.getState().resetGame();
});

it("serahan menukar mata gaya kepada XP, menyebutnya dalam notis, dan mengosongkannya", () => {
  beriGaya("selit", 350);
  ambilPesananUjian();
  const mesej = stor().session.completeMessage ?? "";
  // 350, kemudian "sampai awal" sebagai aksi kedua dalam kombo.
  expect(Math.floor((350 + MATA_AWAL * 2) / 150)).toBe(4);
  expect(mesej).toContain("gaya +4 XP");
  const asas = Number(/· \+(\d+) XP/.exec(mesej)?.[1]);
  expect(xp()).toBe(asas + 4);
  expect(useGaya.getState()).toMatchObject({ kombo: 0, simpanan: 0 });
});

it("sampai awal hanya apabila satu pertiga masa ekspres masih berbaki", () => {
  const parsel = { priority: "express", history: [{ status: "out_for_delivery", timestamp: 0 }] } as unknown as Packet;
  expect([160_000, 160_001, 240_001].map((t) => sampaiAwal(parsel, t))).toEqual([true, false, false]);
  expect(sampaiAwal({ ...parsel, priority: "normal" } as unknown as Packet, 0)).toBe(false);
});
