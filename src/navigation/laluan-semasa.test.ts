import { createSession } from "@/lib/delivery-system";
import { RUMAH, useTempat } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { TUTUP } from "@/world/waktu-kerja";
import { afterEach, beforeEach, expect, it } from "vitest";
import { sasaranNav } from "./laluan-semasa";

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
  for (const id of ["van-kargo", "lori-kargo"]) {
    pandu(id);
    expect(sasaranNav()?.type).toBe("pickup");
  }
  useTempat.setState({ tuju: RUMAH });
  expect(sasaranNav()?.name).toBe(RUMAH.nama);
});
