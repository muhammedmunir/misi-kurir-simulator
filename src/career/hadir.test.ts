import { useGameStateStore } from "@/store/gamestate";
import { beforeEach, describe, expect, it } from "vitest";
import { UPAH_HADIR, copKad, copMenunggu, hariSebenar, sahHadir } from "./hadir";
import { careerForMinutes, nextDay } from "./missions";
import { restoreCareer } from "./restore";

describe("kad kehadiran", () => {
  it("satu cop sehari, dan hari yang terlepas tidak memadam cop", () => {
    const pertama = copMenunggu(undefined, 100);
    expect(pertama).toEqual({ ke: 0, upah: 10, hadir: { hari: 100, cop: 1 } });
    expect(copMenunggu(pertama?.hadir, 100)).toBeNull();
    // Jam peranti yang diundurkan tidak memberi cop kedua.
    expect(copMenunggu(pertama?.hadir, 99)).toBeNull();
    expect(copMenunggu(pertama?.hadir, 109)).toEqual({ ke: 1, upah: 15, hadir: { hari: 109, cop: 2 } });
  });

  it("kad ketujuh paling besar, kemudian kad baharu bermula", () => {
    expect(copMenunggu({ hari: 1, cop: 6 }, 2)?.upah).toBe(Math.max(...UPAH_HADIR));
    expect(copKad({ hari: 2, cop: 7 })).toBe(7);
    expect(copMenunggu({ hari: 2, cop: 7 }, 3)?.ke).toBe(0);
    expect(copKad({ hari: 3, cop: 8 })).toBe(1);
    expect(copKad(undefined)).toBe(0);
  });

  it("hari bertukar pada tengah malam waktu peranti", () => {
    const malam = hariSebenar(new Date(2026, 11, 24, 23, 59));
    expect(hariSebenar(new Date(2026, 11, 24, 0, 1))).toBe(malam);
    expect(hariSebenar(new Date(2026, 11, 25, 0, 1))).toBe(malam + 1);
  });

  it("kekal selepas simpan, muat dan hari permainan bertukar", () => {
    const hadir = { hari: 20_000, cop: 3 };
    const career = nextDay({ ...careerForMinutes(480), hadir }, 1500);
    expect(career.hadir).toEqual(hadir);
    expect(restoreCareer(career, 0, 0).hadir).toEqual(hadir);
    expect(sahHadir({ hari: "x", cop: 1 })).toBeUndefined();
    expect(sahHadir({ hari: 1, cop: -1 })).toBeUndefined();
  });
});

describe("mengambil cop", () => {
  beforeEach(() => useGameStateStore.getState().createNewGame("Hadir"));

  it("permainan baharu bermula esok; selepas itu wang masuk sekali sehari dan disimpan", () => {
    const g = useGameStateStore.getState;
    expect(g().ambilHadir()).toBeNull();
    useGameStateStore.setState((s) => ({ career: { ...s.career, hadir: { hari: hariSebenar() - 1, cop: 1 } } }));
    const { player, vehicleSaveRevision } = g();
    expect(g().ambilHadir()).toBe(15);
    expect(g().ambilHadir()).toBeNull();
    expect(g().player?.money).toBe((player?.money ?? 0) + 15);
    expect(g().vehicleSaveRevision).toBe(vehicleSaveRevision + 1);
  });
});
