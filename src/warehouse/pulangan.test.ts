import { performInteract, readActionButton } from "@/components/3d/player/interact";
import { PETAK_KECIL, petakGudang } from "@/components/3d/player/petak-gudang";
import { playerMutable } from "@/components/3d/player/state";
import { useSlip } from "@/delivery/slip-pulangan";
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { sasaranNav } from "@/navigation/laluan-semasa";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { CAFE, SHOP, deliveringTo } from "@/test/delivery-fixtures";
import type { DeliverySession, DeliveryZone } from "@/types/delivery";
import { ALAMAT_TUTUP } from "@/world/waktu-kerja";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { batalMuat, gayaKini, langkahMuat, muat, mulaPunggah, useMuat } from "./muat-gudang";
import { tamatMuat } from "./pekerja";
import { pulangan, pulanganKini } from "./pulangan";

const MEJA = DELIVERY_ZONES[0];
const sesi = () => useDeliveryStore.getState().session;
const label = () => readActionButton().label;
const berdiri = (x: number, z: number, zon: DeliveryZone | null = null) => {
  playerMutable.pos.set(x, 0, z);
  useDeliveryStore.getState().setNearbyZone(zon);
};
const diMotor = () => berdiri(playerMutable.motor.x + 1, playerMutable.motor.z);
const diMeja = () => berdiri(MEJA.position.x, MEJA.position.z, MEJA);
const tekan = () => {
  vi.advanceTimersByTime(400);
  performInteract();
};

function mula(s: DeliverySession, { id = "basikal", gudang = 0, minit = ALAMAT_TUTUP + 5 } = {}) {
  batalMuat();
  useGameStateStore.getState().createNewGame("Aina");
  useGameStateStore.setState((g) => ({
    player: g.player && { ...g.player, gudang },
    activeVehicleId: id,
    vehicles: g.vehicles.map((v) => (v.id === id ? { ...v, owned: true } : v)),
    worldMinutes: minit,
  }));
  useDeliveryStore.setState({ session: { ...s, carry: [], nearbyZone: null, cooldownUntil: 0 } });
  const p = petakGudang(id);
  Object.assign(playerMutable, { onFoot: true, transition: null });
  Object.assign(playerMutable.motor, { x: p.x, z: p.z, heading: p.heading, speed: 0 });
  pulangan.tawar = "auto";
}
const gagal = (s: DeliverySession): DeliverySession => ({
  ...s,
  phase: "returning",
  cargo: s.cargo.map((p) => ({ ...p, status: "failed" as const })),
});

beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
afterEach(() => {
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  batalMuat();
});

it("alamat tutup: meja menolak tangan kosong, kemudian semua parsel diangkat sekali jalan", () => {
  mula(deliveringTo([SHOP, CAFE, SHOP, CAFE]));
  diMeja();
  expect(readActionButton()).toEqual({ label: "AMBIL DI MOTOR", enabled: false });
  tekan();
  expect(sesi().phase).toBe("delivering");
  expect(sesi().interactionMessage).toBe("Ambil parsel di basikal dahulu");

  diMotor();
  expect(readActionButton()).toEqual({ label: "AMBIL PARSEL", enabled: true });
  tekan();
  expect(sesi().carry).toHaveLength(4);
  // Papan arah menunjuk ke meja, bukan ke alamat parsel yang dipegang.
  expect(sasaranNav()?.name).toBe(MEJA.name);

  diMeja();
  expect(label()).toBe("PULANGKAN PARSEL");
  tekan();
  expect(sesi()).toMatchObject({ phase: "complete", carry: [], summary: { disimpan: 4 } });
  expect(useSlip.getState().slip).toEqual({ esok: 4, pulang: 0, diMeja: 4 });
  vi.advanceTimersByTime(3500);
  expect(useSlip.getState().slip).toBeNull();
});

it("parsel ditolak di tangan digabung dengan yang masih dalam motor, dan dicop sebagai dipulangkan", () => {
  const s = gagal(deliveringTo([SHOP, CAFE]));
  mula(s, { id: "kapcai-110", minit: 700 });
  useDeliveryStore.setState({ session: { ...sesi(), carry: [s.cargo[0].id] } });
  diMotor();
  expect(label()).toBe("AMBIL PARSEL");
  tekan();
  expect(sesi().carry).toEqual(s.cargo.map((p) => p.id));
  diMeja();
  tekan();
  expect(useSlip.getState().slip).toEqual({ esok: 0, pulang: 2, diMeja: 2 });
});

it("kurier yang menyimpan semula parselnya boleh naik, dan tawaran kembali selepas menunggang", () => {
  mula(deliveringTo([SHOP]));
  diMotor();
  tekan();
  expect(label()).toBe("LETAK DALAM MOTOR");
  tekan();
  expect(label()).toBe("NAIK BASIKAL");
  playerMutable.onFoot = false;
  pulanganKini();
  playerMutable.onFoot = true;
  expect(label()).toBe("AMBIL PARSEL");
});

it("motor yang ditinggalkan jauh tidak boleh dipulangkan dari meja", () => {
  mula(deliveringTo([SHOP]), { minit: ALAMAT_TUTUP + 30 });
  Object.assign(playerMutable.motor, { x: PETAK_KECIL.x + 60, z: PETAK_KECIL.z });
  diMeja();
  expect(readActionButton()).toEqual({ label: "AMBIL DI MOTOR", enabled: false });
  diMotor();
  expect(label()).toBe("NAIK BASIKAL");
});

it("parsel yang dipegang di pintu pelanggan tidak dibawa balik ke meja oleh papan arah", () => {
  const s = deliveringTo([CAFE]);
  mula(s);
  useDeliveryStore.setState({ session: { ...sesi(), carry: [s.cargo[0].id] } });
  Object.assign(playerMutable.motor, { x: CAFE.position.x - 3, z: CAFE.position.z });
  diMotor();
  expect(sasaranNav()?.name).toBe(CAFE.name);
});

it("siang hari tiada apa-apa ditawarkan di gudang", () => {
  mula(deliveringTo([SHOP]), { minit: 700 });
  diMotor();
  expect(pulanganKini().perlu).toEqual([]);
  expect(label()).toBe("NAIK BASIKAL");
});

it("gudang dengan pekerja: kereta di petak muat dipunggah sendiri dan kurier hanya mengesahkan", () => {
  mula(deliveringTo([SHOP, CAFE]), { id: "hatchback-13", gudang: 1 });
  diMotor();
  expect(mulaPunggah(Date.now())).toBe(true);
  expect(mulaPunggah(Date.now())).toBe(false);
  expect(readActionButton()).toEqual({ label: "Pekerja memunggah", enabled: false });
  const r = muat.rancangan;
  if (!r) throw new Error("tiada rancangan");
  // Keluar dengan tangan kosong, kembali dengan parsel, tanpa lompatan.
  let lama = gayaKini(0);
  let keluarKosong = false;
  let masukBerisi = false;
  const tamat = tamatMuat(r);
  for (let t = 0; t < tamat - 0.05; t += 0.05) {
    langkahMuat(0.05, false);
    const g = gayaKini(0);
    expect(Math.hypot(g.x - lama.x, g.z - lama.z)).toBeLessThan(0.13);
    if (g.babak === "balik" && !g.bawa) keluarKosong = true;
    if (g.babak === "angkut" && g.bawa) {
      masukBerisi = true;
      // Menghadap arah dia berjalan.
      expect(Math.sin(g.arah) * (g.x - lama.x) + Math.cos(g.arah) * (g.z - lama.z)).toBeGreaterThanOrEqual(-1e-6);
    }
    lama = g;
  }
  expect([keluarKosong, masukBerisi, useMuat.getState().memuat]).toEqual([true, true, false]);
  diMeja();
  expect(label()).toBe("PULANGKAN PARSEL");
  tekan();
  expect(sesi().summary?.disimpan).toBe(2);
  expect(useSlip.getState().slip).toMatchObject({ esok: 2, diMeja: 0 });
  // Esok parsel yang sama dimuat semula; ia belum dipunggah.
  pulanganKini();
  expect(pulangan.dipunggah.size).toBe(0);
});

it("gudang asal dan motosikal: kurier mengangkat sendiri walaupun di petak", () => {
  for (const pilihan of [{ id: "hatchback-13" }, { id: "kapcai-110", gudang: 3 }]) {
    mula(deliveringTo([SHOP]), pilihan);
    diMotor();
    expect(mulaPunggah(Date.now())).toBe(false);
    expect(label()).toBe("AMBIL PARSEL");
  }
});

it("palet hilang dari lori satu demi satu semasa dipunggah, dan lori berikutnya bermula penuh", () => {
  const s = gagal(deliveringTo([SHOP, CAFE]));
  mula({ ...s, cargo: s.cargo.map((p) => ({ ...p, pallet: true })) }, { id: "lori-kargo", gudang: 3, minit: 700 });
  diMotor();
  expect(mulaPunggah(Date.now())).toBe(true);
  expect(useMuat.getState().palet).toBe(0);
  const dilihat: number[] = [];
  for (let i = 0; i < 2_000 && muat.rancangan; i++) {
    langkahMuat(0.05, false);
    const { palet } = useMuat.getState();
    if (palet !== dilihat.at(-1)) dilihat.push(palet);
  }
  expect(dilihat).toEqual([0, 1, 2]);
  langkahMuat(0.05, false);
  expect(useMuat.getState().palet).toBe(2);

  diMeja();
  tekan();
  expect(useSlip.getState().slip).toEqual({ esok: 0, pulang: 2, diMeja: 0 });
  pulanganKini();
  langkahMuat(0.05, false);
  expect(useMuat.getState().palet).toBe(0);
});
