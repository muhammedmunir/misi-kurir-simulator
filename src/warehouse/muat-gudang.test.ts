import { readActionButton } from "@/components/3d/player/interact";
import { petakGudang } from "@/components/3d/player/petak-gudang";
import { playerMutable } from "@/components/3d/player/state";
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { beforeEach, expect, it } from "vitest";
import { batalMuat, bertolak, langkahMuat, muat, siapaMuat, useMuat } from "./muat-gudang";
import { TAHAP_GUDANG } from "./naik-gudang";

const game = () => useGameStateStore.getState();
const store = () => useDeliveryStore.getState();

function sediakan(id: string, gudang: number) {
  batalMuat();
  game().createNewGame("Aina");
  useGameStateStore.setState((s) => ({
    player: s.player && { ...s.player, gudang, money: 5000 },
    activeVehicleId: id,
    vehicles: s.vehicles.map((v) => (v.id === id ? { ...v, owned: true } : v)),
    worldMinutes: 600,
  }));
  store().reset();
  const p = petakGudang(id);
  Object.assign(playerMutable, { onFoot: true, transition: null });
  Object.assign(playerMutable.motor, { x: p.x, z: p.z, heading: p.heading, speed: 0 });
  store().setNearbyZone(DELIVERY_ZONES.find((z) => z.type === "pickup") ?? null);
  store().interact(Date.now(), { onFoot: true });
  for (const x of store().session.inbound.slice(0, 3)) {
    if (x.status === "received") store().scan(x.id, Date.now());
    store().load(x.id, Date.now());
  }
}
beforeEach(batalMuat);

it("tahap 1: pekerja mengangkat muatan kereta dan kenderaan menunggu sehingga siap", () => {
  sediakan("hatchback-13", 1);
  expect(siapaMuat()).toEqual({ orang: 1, diPetak: true });
  bertolak(Date.now());
  expect(store().session.phase).toBe("delivering");
  expect(store().session.carry).toEqual([]);
  expect(useMuat.getState().memuat).toBe(true);
  store().setNearbyZone(null);
  playerMutable.pos.set(playerMutable.motor.x, 0, playerMutable.motor.z + 1.6);
  expect(readActionButton()).toEqual({ label: "Pekerja memuat", enabled: false });
  const siap = muat.rancangan?.siap ?? 0;
  for (let t = 0; t < siap + 0.2; t += 0.1) langkahMuat(0.1, false);
  expect(useMuat.getState().memuat).toBe(false);
  expect(store().session.interactionMessage).toMatch(/^Muatan siap/);
  expect(readActionButton()).toEqual({ label: "MASUK KERETA", enabled: true });
});

it("basikal, gudang asal dan kenderaan di luar petak: kurier mengangkat sendiri", () => {
  sediakan("basikal", 3);
  bertolak(Date.now());
  expect(store().session.carry).toEqual(store().session.cargo.map((p) => p.id));
  sediakan("hatchback-13", 0);
  bertolak(Date.now());
  expect(store().session.carry).toEqual(store().session.cargo.map((p) => p.id));
  sediakan("hatchback-13", 2);
  playerMutable.motor.x += 12;
  expect(siapaMuat()?.diPetak).toBe(false);
  bertolak(Date.now());
  expect(store().session.carry).toEqual(store().session.cargo.map((p) => p.id));
  expect(useMuat.getState().memuat).toBe(false);
});

it("naik taraf ditolak daripada wang, tertib, dan tahap 3 mengimbas sendiri", () => {
  sediakan("basikal", 0);
  game().updatePlayer(() => ({ level: 9 }));
  expect(game().naikGudang()).toBe(false);
  game().updatePlayer(() => ({ level: 20 }));
  expect(game().naikGudang()).toBe(true);
  expect(game().player).toMatchObject({ gudang: 1, money: 5000 - TAHAP_GUDANG[1].harga });
  expect(game().naikGudang()).toBe(true);
  expect(game().naikGudang()).toBe(false);
  expect(game().player?.gudang).toBe(2);
  sediakan("basikal", 3);
  expect(store().session.inbound.every((p) => p.status === "ready_to_dispatch")).toBe(true);
  expect(store().session.inbound.length + store().session.cargo.length).toBe(5 + TAHAP_GUDANG[3].tambahan);
});
