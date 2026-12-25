import { restoreWorld } from "@/components/3d/player/world-state";
import { BENGKEL } from "@/malam/tempat";
import { useGameStateStore } from "@/store/gamestate";
import { scooterOf } from "@/vehicles/scooter-economy";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BengkelPanel } from "./BengkelPanel";
import { cubaTopi } from "./cuba-topi";

let root: Root;
let container: HTMLDivElement;
const game = () => useGameStateStore.getState();
const scooter = () => scooterOf(game().vehicles);
const cari = (label: string) =>
  [...container.querySelectorAll("button")].find((b) => (b.ariaLabel ?? b.textContent ?? "").startsWith(label));
const button = (label: string) => {
  const b = cari(label);
  if (!b) throw new Error(`Butang tiada: ${label}`);
  return b;
};
const papar = (motor: { x: number; z: number }) => {
  restoreWorld({ pos: BENGKEL.position, onFoot: true, motor: { ...motor, heading: 0 } });
  act(() => root.render(<BengkelPanel />));
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  game().createNewGame("Kurier Ujian");
  game().updatePlayer(() => ({ level: 2 }));
  useGameStateStore.setState(({ vehicles }) => ({
    vehicles: vehicles.map((v) => (v.id === "gen-2-matic" ? { ...v, owned: true } : v)),
    activeVehicleId: "gen-2-matic",
  }));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  game().resetGame();
  vi.unstubAllGlobals();
});

it("membeli sekali setiap klik dan mengunci dana kurang atau tahap maksimum", () => {
  papar(BENGKEL.parking);
  const buy = () => button("Naik taraf kapasiti");
  act(() => game().updatePlayer(() => ({ money: 119 })));
  expect(buy().disabled).toBe(true);
  act(() => game().updatePlayer(() => ({ money: 1000 })));
  act(() => buy().click());
  expect(scooter()?.specs.cargoCapacity).toBe(26);
  expect(game().player?.money).toBe(880);
  act(() => buy().click());
  act(() => buy().click());
  expect(buy().disabled).toBe(true);
  expect(container.textContent).toContain("Tahap 3/3 · Maksimum");
  expect(scooter()?.specs.cargoCapacity).toBe(40);
  expect(game().player?.money).toBe(180);
});

it("kenderaan yang ditinggalkan di tempat lain tidak boleh dinaik taraf atau diservis", () => {
  papar({ x: 0, z: 0 });
  expect(container.textContent).toContain("Bawa kenderaan anda ke hadapan bengkel");
  expect(cari("Naik taraf")).toBeUndefined();
  expect(cari("Servis")).toBeUndefined();
});

it("servis memulihkan keadaan dan menolak wang sekali", () => {
  papar(BENGKEL.parking);
  expect(button("Servis").disabled).toBe(true);
  act(() =>
    useGameStateStore.setState(({ vehicles }) => ({
      vehicles: vehicles.map((v) => (v.id === "gen-2-matic" ? { ...v, condition: 50 } : v)),
    })),
  );
  act(() => game().updatePlayer(() => ({ money: 1000 })));
  act(() => button("Servis").click());
  expect(scooter()?.condition).toBe(100);
  expect(game().player?.money).toBeLessThan(1000);
  expect(button("Servis").disabled).toBe(true);
});

it("kedai topi dibuka tanpa kenderaan, mencuba gaya sebelum membeli dan memakainya selepas dibayar", () => {
  papar({ x: 0, z: 0 });
  act(() => button("Topi keledar").click());
  expect(button("Sedang dipakai").disabled).toBe(true);
  const pilih = (nama: string) => {
    const label = [...container.querySelectorAll("label")].find((l) => l.textContent?.startsWith(nama));
    act(() => label?.querySelector("input")?.click());
  };
  act(() => game().updatePlayer(() => ({ money: 100 })));
  pilih("Merah");
  pilih("Songket");
  expect(cubaTopi.gaya).toBe("merah-songket-asal");
  expect(button("Beli dan pakai").disabled).toBe(true);
  expect(container.textContent).toContain("Kurang");
  act(() => game().updatePlayer(() => ({ money: 300 })));
  act(() => button("Beli dan pakai").click());
  expect(game().player).toMatchObject({ money: 40, topi: { gaya: "merah-songket-asal" } });
  expect(button("Sedang dipakai").disabled).toBe(true);
  pilih("Polos");
  act(() => button("Pakai").click());
  expect(game().player).toMatchObject({ money: 40, topi: { gaya: "merah-polos-asal" } });
  act(() => button("Kenderaan").click());
  expect(cubaTopi.gaya).toBeNull();
});
