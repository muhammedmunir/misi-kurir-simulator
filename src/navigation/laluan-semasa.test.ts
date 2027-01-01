import { restoreWorld } from "@/components/3d/player/world-state";
import { createSession } from "@/lib/delivery-system";
import { RUMAH, useTempat } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { ALAMAT_TUTUP, TUTUP } from "@/world/waktu-kerja";
import { afterEach, beforeEach, expect, it } from "vitest";
import { laluanSemasa, sasaranNav } from "./laluan-semasa";

function pandu(id: string) {
  useGameStateStore.setState(({ vehicles }) => ({
    vehicles: vehicles.map((v) => (v.id === id ? { ...v, owned: true } : v)),
    activeVehicleId: id,
  }));
}

beforeEach(() => {
  useGameStateStore.getState().createNewGame("Kurier Ujian");
  useGameStateStore.setState({ worldMinutes: TUTUP + 30 });
  useDeliveryStore.setState({ session: createSession() });
});
afterEach(() => {
  useTempat.setState({ tuju: null });
  useGameStateStore.getState().resetGame();
});

it("syif malam: basikal ditunjuk ke bilik sewa, van dan lori ke gudang", () => {
  expect(sasaranNav()?.name).toBe(RUMAH.nama);
  useGameStateStore.setState({ worldMinutes: ALAMAT_TUTUP + 5 });
  expect(sasaranNav()?.name).toBe(RUMAH.nama);
  useGameStateStore.setState({ worldMinutes: ALAMAT_TUTUP - 5 });
  expect(sasaranNav()?.type).toBe("pickup");
  useGameStateStore.setState({ worldMinutes: TUTUP + 30 });
  for (const id of ["van-kargo", "lori-kargo"]) {
    pandu(id);
    expect(sasaranNav()?.type).toBe("pickup");
  }
  useTempat.setState({ tuju: RUMAH });
  expect(sasaranNav()?.name).toBe(RUMAH.nama);
});

it("dari halaman gudang, pemandu dibawa ke jalan di depan dahulu, bukan memintas ke simpang", () => {
  const ke = { name: "Bengkel", position: { x: 60, z: -11 }, parking: { x: 60, z: -3 } };
  const di = (x: number, z: number, onFoot = false) =>
    restoreWorld({ pos: { x, z }, onFoot, motor: { x, z, heading: Math.PI / 2 } });
  di(22, 11.7);
  expect(laluanSemasa(ke).slice(0, 2)).toEqual([
    { x: 22, z: 11.7 },
    { x: 22, z: 0 },
  ]);
  // Di atas jalan, laluan bermula di jalan seperti biasa.
  di(22, 3);
  expect(laluanSemasa(ke)[0]).toEqual({ x: 22, z: 0 });
  // Di halaman yang sama dengan petaknya, pemandu terus ke petak itu.
  di(30, 9);
  expect(laluanSemasa({ name: "Gudang", position: { x: 17, z: 10 }, type: "pickup" })).toEqual([]);
});
