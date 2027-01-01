import type { Hadir } from "@/career/hadir";
import { restoreWorld } from "@/components/3d/player/world-state";
import type { CustomerMood } from "@/delivery/customer";
import { DELIVERY_ZONES, createSession } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { CAFE, SHOP, deliveringTo, testDeps } from "@/test/delivery-fixtures";
import type { DeliverySession } from "@/types/delivery";
import { type ReactNode, act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ButangBonus, Tutorial } from "./Tutorial";
import { KUNCI_TUTORIAL, useTutorial } from "./simpanan";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
const render = (isi: ReactNode) => {
  root = createRoot(document.body.appendChild(document.createElement("div")));
  act(() => root.render(isi));
};
const cleanup = () => {
  act(() => root.unmount());
  document.body.innerHTML = "";
};
const tekan = (key: string) =>
  act(() => void document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));

const SIANG = 10 * 60;
const AKHIR = 20 * 60 + 30;
const MALAM = 22 * 60;

const sesi = (session: DeliverySession) => useDeliveryStore.setState({ session });
const serahan = (successfulDeliveries: number) =>
  useGameStateStore.getState().updatePlayer(() => ({ successfulDeliveries }));
const hadir = (h?: Hadir) => useGameStateStore.setState((s) => ({ career: { ...s.career, hadir: h } }));
const jam = (worldMinutes: number) => useGameStateStore.setState({ worldMinutes });
/** Kenderaan diletak di `motor`, kurier berdiri di `pos`. */
const di = (motor: { x: number; z: number }, pos = motor) =>
  restoreWorld({ pos: { x: pos.x, z: pos.z }, onFoot: true, motor: { x: motor.x, z: motor.z, heading: 0 } });
const teks = () => document.querySelector(".ajar")?.textContent ?? "";

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  window.history.replaceState(null, "", "?touch=0");
  useTutorial.setState({ selesai: false, mula: false, ulang: false, petua: [] });
  useGameStateStore.getState().createNewGame("Ujian");
  jam(SIANG);
  hadir();
  useDeliveryStore.setState({ session: createSession(), deps: testDeps(), nextCustomer: undefined });
  di({ x: 20, z: 8 });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("tutorial bersambung selepas serahan pertama walaupun HUD dipasang semula atau halaman dimuat semula", () => {
  render(<Tutorial />);
  expect(teks()).toContain("Tutorial 1/8");
  cleanup();
  serahan(1);
  sesi({ ...createSession(), phase: "returning" });
  render(<Tutorial />);
  expect(teks()).toContain("Tutorial 8/8");
  expect(JSON.parse(localStorage.getItem(KUNCI_TUTORIAL) ?? "{}")).toMatchObject({ mula: true, selesai: false });

  act(() => document.querySelector<HTMLElement>(".ajar__langkau")?.click());
  expect(teks()).not.toContain("Tutorial");
  expect(useTutorial.getState()).toMatchObject({ selesai: true, mula: false });
});

it("pemain lama tanpa rekod tutorial tetap mendapat butang Bonus pada waktu malam", () => {
  serahan(5);
  jam(MALAM);
  render(
    <>
      <ButangBonus disabled={false} />
      <Tutorial />
    </>,
  );
  expect(document.querySelector(".hud-bonus")).not.toBeNull();
  expect(teks()).toContain("Bungkusan hari ini");
});

it("Tab menuju ke butang Ambil tanpa menutup kad kehadiran; kekunci lain menutupnya", () => {
  serahan(5);
  render(<Tutorial />);
  act(() => vi.advanceTimersByTime(2000));
  tekan("Shift");
  tekan("Tab");
  expect(teks()).toContain("Bungkusan hari ini");
  tekan("w");
  expect(teks()).not.toContain("Bungkusan hari ini");
});

function diPintu(cod: number[], mood: CustomerMood) {
  const s = deliveringTo([SHOP, SHOP]);
  const cargo = s.cargo.map((p, i) =>
    cod[i]
      ? { ...p, paymentMethod: "cod" as const, codAmount: cod[i] }
      : { ...p, paymentMethod: "prepaid" as const, codAmount: 0 },
  );
  sesi({ ...s, cargo, nearbyZone: SHOP });
  useDeliveryStore.setState({ nextCustomer: mood });
  useDeliveryStore.getState().interact(10_000, { onFoot: true });
}

it("baki tunai disebut walaupun hanya parsel kedua bagi alamat itu COD", () => {
  diPintu([0, 24], "home");
  render(<Tutorial />);
  expect(teks()).toMatch(/Kira bakinya/);
});

it("pelanggan menolak: kad menyebut butang yang benar-benar ada", () => {
  diPintu([0, 0], "refuse");
  render(<Tutorial />);
  expect(teks()).toMatch(/Dia tak nak pula/);
  // Tersangkut: cara membuatnya disebut.
  act(() => vi.advanceTimersByTime(9500));
  expect(teks()).toMatch(/Tekan Pelanggan menolak/);
  expect(teks()).not.toMatch(/jiran/);
});

it("pemain ke alamat kedua dahulu: arahan mengikut parsel di situ, bukan sasaran papan arah", () => {
  const s = deliveringTo([SHOP, CAFE]);
  di(CAFE.position);
  sesi({ ...s, carry: [] });
  render(<Tutorial />);
  expect(teks()).toMatch(/Ambil parsel dari bakul/);
  sesi({ ...s, carry: [s.cargo[1].id] });
  act(() => vi.advanceTimersByTime(300));
  expect(teks()).toMatch(/Bawa ke pintu rumah/);
});

it("parsel gagal di tangan disimpan semula sebelum perkara lain", () => {
  const s = deliveringTo([SHOP, CAFE]);
  di(SHOP.position);
  sesi({ ...s, cargo: [{ ...s.cargo[0], status: "failed" }, s.cargo[1]], carry: [s.cargo[0].id] });
  render(<Tutorial />);
  expect(teks()).toMatch(/Simpan semula dalam bakul.*Tutorial 7\/8/);
});

it("selepas 8 malam parsel diambil dari bakul dahulu, kemudian dibawa ke meja isihan", () => {
  jam(AKHIR);
  const s = deliveringTo([SHOP]);
  sesi({ ...s, carry: [] });
  render(<Tutorial />);
  expect(teks()).toMatch(/Ambil parsel dari bakul/);
  sesi({ ...s, carry: [s.cargo[0].id] });
  act(() => vi.advanceTimersByTime(300));
  expect(teks()).toMatch(/Pulangkan parsel di meja isihan/);
  sesi({ ...s, carry: [] });
  di({ x: -100, z: 20 });
  act(() => vi.advanceTimersByTime(300));
  expect(teks()).toMatch(/Alamat dah tutup\. Balik ke gudang/);
});

it("petua hilang sebaik nasihatnya diikuti", () => {
  useTutorial.setState({ selesai: true });
  hadir({ hari: 99_999_999, cop: 1 });
  const haus = (condition: number) =>
    useGameStateStore.setState((s) => ({ vehicles: s.vehicles.map((v) => ({ ...v, condition })) }));
  haus(5);
  render(<Tutorial />);
  act(() => vi.advanceTimersByTime(1600));
  expect(teks()).toMatch(/Servis/);
  haus(100);
  act(() => vi.advanceTimersByTime(1600));
  expect(teks()).not.toMatch(/Servis/);
});

it("serahan pertama dalam tutorial memberi hadiah sekali dan menunjukkan kenderaan seterusnya", () => {
  render(<Tutorial />);
  const wang = () => useGameStateStore.getState().player?.money;
  expect(wang()).toBe(500);
  act(() => {
    serahan(1);
    sesi({ ...createSession(), phase: "returning", tally: { earned: 5, xp: 30 } });
  });
  expect(wang()).toBe(520);
  expect(teks()).toContain("+RM25.00");
  expect(teks()).toContain("E-Skuter");
  act(() => document.querySelector<HTMLElement>(".ajar__tekan")?.click());
  act(() => vi.advanceTimersByTime(300));
  expect(teks()).toContain("Tutorial 8/8");
  expect(wang()).toBe(520);
});

it("parsel pertama tutorial dekat, tanpa COD, dan penerimanya ada; selepas tutorial kumpulan parsel tidak disentuh", () => {
  const buka = (mula: boolean) => {
    useTutorial.setState({ mula, selesai: false });
    // Setiap parsel yang dijana ialah COD.
    useDeliveryStore.setState({
      session: { ...createSession(), nearbyZone: DELIVERY_ZONES[0] },
      deps: { ...testDeps(), rng: () => 0.3 },
    });
    useDeliveryStore.getState().interact(1000, { onFoot: true });
    return useDeliveryStore.getState().session;
  };
  const s = buka(true);
  expect(s.inbound[0]).toMatchObject({
    codAmount: 0,
    paymentMethod: "prepaid",
    receiverAddress: "Kedai Runcit Mak Minah",
  });
  expect(s.targets[s.inbound[0].id]).toBe("zone-delivery-1");
  expect(s.inbound[1].codAmount).toBeGreaterThan(0);
  expect(buka(false).inbound[0].codAmount).toBeGreaterThan(0);
});
