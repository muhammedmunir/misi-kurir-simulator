import { playerMutable } from "@/components/3d/player/state";
import { BENGKEL, useTempat } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import type { Vehicle } from "@/types/game";
import { rekodPinjaman } from "@/vehicles/garage";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  amaranKeadaan,
  baikiPercuma,
  beritahuHaus,
  destinasiBantuan,
  masalahKenderaan,
  mintaPetrol,
  panggilRaju,
  perluBantuan,
  useRaju,
} from "./bantuan";

const sedia = (id: string, ubah: Partial<Vehicle>, money = 500, successfulDeliveries = 10) => {
  useGameStateStore.getState().createNewGame("Ali");
  useGameStateStore.setState((s) => ({
    vehicles: [{ ...rekodPinjaman(id), ...ubah }],
    activeVehicleId: id,
    worldMinutes: 600,
    player: s.player && { ...s.player, money, successfulDeliveries },
  }));
};
const kini = () => useGameStateStore.getState();

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(playerMutable.motor, { x: 0, z: 0, heading: 0, speed: 0 });
  playerMutable.vehicleMetres = 0;
  useTempat.setState({ buka: null, tuju: null });
  useRaju.setState({ tirai: null });
});
afterEach(() => vi.useRealTimers());

it("kenderaan pada 5% mati, kecuali bagi pemain baharu", () => {
  sedia("kapcai-110", { condition: 5 });
  expect(masalahKenderaan()).toBe("rosak");
  sedia("kapcai-110", { condition: 5 }, 500, 2);
  expect(masalahKenderaan()).toBeNull();
  sedia("kapcai-110", { condition: 6 });
  expect(masalahKenderaan()).toBeNull();
});

it("tangki kosong memerlukan bantuan, tetapi tidak di stesen dan tidak bagi basikal", () => {
  sedia("kapcai-110", { fuel: 0 });
  expect(perluBantuan()).toBe("habis");
  Object.assign(playerMutable.motor, { x: -20, z: -132 });
  expect(perluBantuan()).toBeNull();
  sedia("basikal", { fuel: 0 });
  expect(masalahKenderaan()).toBeNull();
});

it("Raju menunda ke bengkel, mengambil bayaran dan membuka bengkel", () => {
  sedia("kapcai-110", { condition: 5 }, 100);
  expect(panggilRaju("rosak")).toBe(true);
  expect(kini().player?.money).toBe(90);
  expect(kini().worldMinutes).toBe(615);
  expect(playerMutable.motor).toMatchObject({ x: BENGKEL.parking.x, z: BENGKEL.parking.z });
  expect(useRaju.getState().tirai).not.toBeNull();
  expect(panggilRaju("rosak"), "tekan dua kali tidak membayar dua kali").toBe(false);
  vi.runAllTimers();
  expect(useTempat.getState().buka).toBe(BENGKEL);
});

it("tanpa wang, tundaan dan pembaikan asas percuma", () => {
  sedia("lori-kargo", { condition: 5 }, 3);
  expect(panggilRaju("rosak")).toBe(true);
  expect(kini().player?.money).toBe(3);
  expect(baikiPercuma()).toBe(true);
  expect(kini().vehicles[0].condition).toBe(20);
  expect(masalahKenderaan()).toBeNull();
  expect(baikiPercuma()).toBe(false);
});

it("tundaan lewat petang tidak menolak jam melepasi 9 malam", () => {
  sedia("kapcai-110", { condition: 5 });
  useGameStateStore.setState({ worldMinutes: 1255 });
  panggilRaju("rosak");
  expect(kini().worldMinutes).toBeLessThan(1260);
});

it("petrol dihantar ke tempat kenderaan; kenderaan elektrik ditunda ke stesen cas", () => {
  sedia("kapcai-110", { fuel: 0 }, 100);
  expect(mintaPetrol()).toBe(true);
  expect(kini().vehicles[0].fuel).toBeGreaterThan(1);
  expect(playerMutable.motor).toMatchObject({ x: 0, z: 0 });
  vi.runAllTimers();
  sedia("gen-2-matic", { fuel: 0 }, 0);
  expect(mintaPetrol()).toBe(false);
  expect(destinasiBantuan("habis").jenis).toBe("stesen");
  expect(panggilRaju("habis")).toBe(true);
  expect(kini().vehicles[0].fuel, "cas permulaan percuma").toBeGreaterThan(0);
  expect(masalahKenderaan()).toBeNull();
});

it("amaran muncul sekali pada 30% dan 15%, dan apabila minyak habis", () => {
  expect(amaranKeadaan(31, 29)).toContain("Perlu servis");
  expect(amaranKeadaan(29, 28)).toBe("");
  expect(amaranKeadaan(16, 12)).toContain("Hampir rosak");
  sedia("kapcai-110", { fuel: 0 });
  const notis = vi.spyOn(useDeliveryStore.getState(), "notify");
  expect(beritahuHaus({ condition: 100, fuel: 0.1 })).toBe(true);
  expect(notis).toHaveBeenCalledWith(expect.stringContaining("Minyak habis"), expect.any(Number));
  expect(beritahuHaus({ condition: 100, fuel: 0 })).toBe(false);
});
