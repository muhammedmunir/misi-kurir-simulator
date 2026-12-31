import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { SHOP, deliveringTo, testDeps } from "@/test/delivery-fixtures";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HandoverPanel } from "./HandoverPanel";
import { HAD_IMBAS, MASA_IMBAS, SISI_QR, bayar, bolehQr, corakQr, hentiBayar, mulaBayar } from "./bayar";
import { codChange } from "./cod";
import { pecahBaki } from "./wang-kertas";

it("baki dipecahkan kepada wang kertas dan syiling yang jumlahnya tepat", () => {
  expect(pecahBaki(12.5)).toEqual({ kertas: [10, 1, 1], syiling: [50] });
  for (let amaun = 10; amaun <= 200; amaun += 0.5) {
    const { kertas, syiling } = pecahBaki(codChange(amaun));
    expect(kertas.reduce((a, b) => a + b, 0) + syiling.reduce((a, b) => a + b, 0) / 100).toBeCloseTo(codChange(amaun));
  }
});

it("lebih kurang enam daripada sepuluh pelanggan boleh membayar QR, dan jawapannya tetap", () => {
  const semua = Array.from({ length: 1000 }, (_, i) => bolehQr(`MKS-${i}`));
  expect(semua).toEqual(Array.from({ length: 1000 }, (_, i) => bolehQr(`MKS-${i}`)));
  expect(semua.filter(Boolean).length / 1000).toBeGreaterThan(0.5);
  expect(semua.filter(Boolean).length / 1000).toBeLessThan(0.7);
  expect(corakQr("a")).toHaveLength(SISI_QR ** 2);
});

describe("bayaran QR dalam panel", () => {
  let container: HTMLDivElement;
  let root: Root;
  const butang = (teks: string) =>
    [...container.querySelectorAll("button")].find((b) => b.textContent?.trim() === teks);
  const kod = Array.from({ length: 30 }, (_, i) => `QR-${i}`);
  const buka = (trackingNumber: string) => {
    const sesi = deliveringTo([SHOP]);
    const cargo = sesi.cargo.map((p) => ({ ...p, trackingNumber, paymentMethod: "cod" as const, codAmount: 37.5 }));
    useDeliveryStore.setState({ deps: testDeps(), session: { ...sesi, cargo, nearbyZone: SHOP } });
    act(() => void useDeliveryStore.getState().interact(2000, { onFoot: true }));
    act(() => root.render(<HandoverPanel />));
  };
  beforeEach(() => {
    vi.useFakeTimers();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    useGameStateStore.getState().createNewGame("QR");
    useDeliveryStore.getState().reset();
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    hentiBayar();
    useDeliveryStore.getState().reset();
    vi.useRealTimers();
  });

  it("dikutip selepas pelanggan mengimbas, tanpa mengira baki", () => {
    buka(kod.find(bolehQr) as string);
    act(() => butang("Terima bayaran QR")?.click());
    expect(container.querySelector('[aria-label^="Baki"]')).toBeNull();
    expect(container.textContent).toContain("sedang mengimbas");
    act(() => void vi.advanceTimersByTime(100));
    bayar.bermula = performance.now();
    act(() => void vi.advanceTimersByTime(MASA_IMBAS - 300));
    expect(useDeliveryStore.getState().session.handover?.codCollected).toBeFalsy();
    act(() => void vi.advanceTimersByTime(600));
    expect(useDeliveryStore.getState().session.handover?.codCollected).toBe(true);
    expect(bayar).toMatchObject({ cara: "qr", siap: true });
    expect(container.textContent).toContain("COD diterima");
  });

  it("pelanggan yang tidak muncul tidak menyekat bayaran, dan Batal menghentikannya", () => {
    buka(kod.find(bolehQr) as string);
    act(() => butang("Terima bayaran QR")?.click());
    act(() => void vi.advanceTimersByTime(HAD_IMBAS + 300));
    expect(useDeliveryStore.getState().session.handover?.codCollected).toBe(true);
    act(() => useDeliveryStore.getState().cancelHandover());
    expect(bayar.id).toBe(0);
  });

  it("pelanggan tanpa aplikasi bank hanya membayar tunai", () => {
    buka(kod.find((k) => !bolehQr(k)) as string);
    expect(butang("Terima bayaran QR")).toBeUndefined();
    act(() => container.querySelector<HTMLButtonElement>('[aria-label="Baki 12.50"]')?.click());
    expect(bayar).toMatchObject({ cara: "tunai", baki: 12.5, jumlah: 37.5 });
  });
});

it("wang bergerak dari pelanggan ke kurier, dan baki kembali kepada pelanggan", async () => {
  const { Pertukaran, tanganBayar, kurierBerbayar } = await import("@/components/3d/player/tangan-bayar");
  const { Group } = await import("three");
  const g = new Group();
  const tukar = new Pertukaran();
  hentiBayar();
  const maju = (saat: number, menunggu: boolean) => {
    let guna = false;
    for (let t = 0; t < saat; t += 1 / 60) guna = tukar.kemas(1 / 60, g, menunggu, true);
    return guna;
  };
  const [wang, baki] = tukar.akar.children;
  expect(maju(1.3, true)).toBe(true);
  expect(wang.visible).toBe(true);
  const dihulur = wang.position.clone();
  expect(kurierBerbayar()).toBe(false);
  mulaBayar("tunai", 37.5, 12.5);
  maju(0.56, false);
  expect(tanganBayar.kurier.titik.distanceTo(tanganBayar.pelanggan.titik)).toBeLessThan(0.3);
  expect(wang.position.distanceTo(dihulur)).toBeLessThan(0.08);
  maju(0.8, false);
  expect(wang.visible).toBe(false);
  maju(0.8, false);
  expect(baki.visible).toBe(true);
  expect(baki.position.distanceTo(dihulur)).toBeLessThan(0.08);
  expect(maju(1.2, false)).toBe(false);
  expect(baki.visible).toBe(false);
  hentiBayar();
});
