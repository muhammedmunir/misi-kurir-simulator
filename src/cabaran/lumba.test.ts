import { GARISAN, KIRAAN_MS, hariCabaran, petiHari } from "@/bersama/cabaran";
import { PETAK_KECIL } from "@/components/3d/player/petak-gudang";
import { getWorldState, playerState } from "@/components/3d/player/world-state";
import { isProfileOpen, setProfileOpen } from "@/lib/profile-panel";
import { kirimanDi, useTempat } from "@/malam/tempat";
import { buildSave } from "@/save/save-schema";
import { createPlayer, useGameStateStore } from "@/store/gamestate";
import { STARTER_VEHICLE_ID } from "@/vehicles/catalog";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PanelLumba } from "./LumbaRisalah";
import {
  batalLumba,
  formatMasa,
  langkahLumba,
  mulaLumba,
  rekodHariIni,
  sasaranLumba,
  sedangLumba,
  useLumba,
} from "./lumba";

const jauh = { x: 500, z: 500 };

beforeEach(() => {
  localStorage.clear();
  useGameStateStore.setState({ activeVehicleId: "kapcai-110" });
});
afterEach(() => {
  batalLumba();
  useLumba.setState({ fasa: "tiada", buka: false });
  setProfileOpen(false);
  vi.restoreAllMocks();
});

/** Mula lumba dan langkau kiraan 3, 2, 1. */
async function mula() {
  await mulaLumba();
  expect(useLumba.getState().fasa).toBe("kira");
  const { mula: detik } = useLumba.getState();
  langkahLumba(jauh, detik);
  return detik;
}

describe("Lumba Risalah", () => {
  it("bermula dengan basikal dan mengunci kawalan sepanjang kiraan", async () => {
    await mulaLumba();
    expect(useGameStateStore.getState().activeVehicleId).toBe(STARTER_VEHICLE_ID);
    expect(playerState.isOnFoot()).toBe(false);
    expect(isProfileOpen()).toBe(true);
    const { mula: detik } = useLumba.getState();
    expect(detik - performance.now()).toBeLessThanOrEqual(KIRAAN_MS);
    langkahLumba(jauh, detik - 1);
    expect(useLumba.getState().fasa).toBe("kira");
    langkahLumba(jauh, detik);
    expect(useLumba.getState().fasa).toBe("lumba");
    expect(isProfileOpen()).toBe(false);
  });

  it("menerima peti dalam sebarang susunan, dan garis tamat hanya selepas kesemuanya", async () => {
    const detik = await mula();
    const peti = petiHari(hariCabaran(Date.now()));
    langkahLumba(GARISAN, detik + 1_000);
    expect(useLumba.getState().fasa).toBe("lumba");
    for (const p of [...peti].reverse()) langkahLumba(p.titik, detik + 50_000);
    expect(useLumba.getState().siap).toHaveLength(peti.length);
    expect(sasaranLumba(jauh)?.name).toBe("Garis tamat");
    langkahLumba(GARISAN, detik + 83_456);
    expect(useLumba.getState()).toMatchObject({ fasa: "tamat", ms: 83_456, rekodBaharu: true, buka: true });
    expect(rekodHariIni()).toBe(83_456);
    expect(useGameStateStore.getState().activeVehicleId).toBe("kapcai-110");
  });

  it("menunjuk ke peti terdekat yang belum dilawati", async () => {
    await mula();
    const [a] = useLumba.getState().peti;
    expect(sasaranLumba(a.titik)?.name).toBe(a.nama);
    langkahLumba(a.titik, performance.now());
    expect(sasaranLumba(a.titik)?.name).not.toBe(a.nama);
  });

  it("mengekalkan rekod terbaik hari itu dan mengabaikan rekod semalam", async () => {
    const hari = hariCabaran(Date.now());
    localStorage.setItem("mks-lumba", JSON.stringify({ hari: hari - 1, ms: 10 }));
    expect(rekodHariIni()).toBeNull();
    localStorage.setItem("mks-lumba", JSON.stringify({ hari, ms: 60_000 }));
    const detik = await mula();
    for (const p of useLumba.getState().peti) langkahLumba(p.titik, detik + 1);
    langkahLumba(GARISAN, detik + 70_000);
    expect(useLumba.getState().rekodBaharu).toBe(false);
    expect(rekodHariIni()).toBe(60_000);
  });

  it("batal memulangkan kenderaan asal dan kawalan", async () => {
    await mulaLumba();
    batalLumba();
    expect(sedangLumba()).toBe(false);
    expect(isProfileOpen()).toBe(false);
    expect(useGameStateStore.getState().activeVehicleId).toBe("kapcai-110");
    expect(playerState.isOnFoot()).toBe(true);
  });

  it("panel lain yang ditutup semasa kiraan tidak melepaskan kawalan", async () => {
    await mulaLumba();
    setProfileOpen(true);
    setProfileOpen(false);
    expect(isProfileOpen()).toBe(true);
  });

  it("simpanan semasa lumba memegang kenderaan asal di petaknya", async () => {
    useGameStateStore.setState({ player: createPlayer("Ali") });
    await mula();
    const { activeVehicleId, world } = buildSave(1);
    expect(activeVehicleId).toBe("kapcai-110");
    expect(world).toMatchObject({ onFoot: true, motor: { x: PETAK_KECIL.x, z: PETAK_KECIL.z } });
    batalLumba();
    expect(getWorldState()).toMatchObject(world);
  });

  it("kiriman yang sudah diterima tidak dilupakan selepas lumba", async () => {
    const kiriman = kirimanDi("zone-delivery-2", "Mei Ling");
    useTempat.setState({ kiriman, tuju: kiriman });
    await mula();
    batalLumba();
    expect(useTempat.getState()).toMatchObject({ kiriman, tuju: kiriman });
    useTempat.setState({ kiriman: null, tuju: null });
  });

  it("panel yang ditutup sebelum papan menjawab tidak mengunci lumba seterusnya", async () => {
    useLumba.setState({ fasa: "tamat", buka: true, papan: "menghantar" });
    const bekas = document.createElement("div");
    const akar = createRoot(bekas);
    await act(async () => akar.render(createElement(PanelLumba)));
    const tutup = [...bekas.querySelectorAll("button")].find((b) => b.textContent === "Tutup");
    act(() => tutup?.click());
    expect(useLumba.getState()).toMatchObject({ buka: false, fasa: "tiada", papan: null });
    act(() => akar.unmount());
    expect(isProfileOpen()).toBe(false);
  });

  it("menulis masa dengan minit, saat dan persepuluh", () => {
    expect(formatMasa(0)).toBe("0:00.0");
    expect(formatMasa(83_456)).toBe("1:23.4");
    expect(formatMasa(119_999)).toBe("1:59.9");
  });
});
