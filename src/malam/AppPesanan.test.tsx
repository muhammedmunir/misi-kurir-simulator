import { ambilPesananUjian } from "@/delivery/makanan.ujian";
import { createSession } from "@/lib/delivery-system";
import { sasaranNav } from "@/navigation/laluan-semasa";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ButangPesanan, NotisPesanan, PanelPesanan, usePesanan } from "./AppPesanan";
import { PanelTempat } from "./PanelTempat";
import { kerjaDahulu, tawaran } from "./pesanan";
import { GERAI, useTempat } from "./tempat";

const dering = vi.hoisted(() => vi.fn());
vi.mock("@/audio/sound", async (asal) => ({ ...(await asal<object>()), deringTelefon: dering }));

let root: Root;
let container: HTMLDivElement;
const game = useGameStateStore.getState;
const butang = (nama: RegExp) =>
  [...container.querySelectorAll("button")].filter((b) =>
    nama.test(b.getAttribute("aria-label") ?? b.textContent ?? ""),
  );
const jam = (minit: number) => act(() => useGameStateStore.setState({ worldMinutes: minit }));

function Skrin() {
  const buka = usePesanan((s) => s.buka);
  return (
    <>
      <ButangPesanan disabled={false} />
      <NotisPesanan />
      {buka && <PanelPesanan />}
      <PanelTempat />
    </>
  );
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  dering.mockClear();
  game().createNewGame("Kurier Ujian");
  game().updatePlayer(() => ({ level: 3 }));
  game().updatePlayer(() => ({ successfulDeliveries: 1, totalDeliveries: 1 }));
  useGameStateStore.setState({ worldMinutes: 18 * 60 + 59 });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<Skrin />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  usePesanan.setState({ buka: false });
  useTempat.setState({ buka: null, tuju: null, pesanan: null });
  useDeliveryStore.setState({ session: createSession() });
  game().resetGame();
  vi.unstubAllGlobals();
});

describe("app pesanan makanan", () => {
  it("menyenaraikan pesanan berbeza dari kedua-dua gerai, yang paling dekat dahulu", () => {
    for (let n = 0; n < 6; n++) {
      const senarai = tawaran({ x: 20, z: 10 }, n);
      expect(new Set(senarai.map((t) => `${t.gerai.nama}|${t.pesanan.zon.id}`)).size).toBe(senarai.length);
      expect(new Set(senarai.map((t) => t.gerai.nama)).size).toBe(2);
      const jumlah = senarai.map((t) => t.keGerai + t.pesanan.jarak);
      expect(jumlah).toEqual([...jumlah].sort((a, b) => a - b));
    }
  });

  it("berbunyi sekali pada pukul 7 malam, dan hanya untuk basikal atau motor", () => {
    expect(butang(/Pesanan/)).toHaveLength(0);
    jam(19 * 60);
    jam(19 * 60 + 1);
    expect(dering).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain("Pesanan makanan dibuka");
    expect(butang(/Pesanan/)).toHaveLength(1);
    jam(18 * 60 + 59);
    act(() => useGameStateStore.setState({ activeVehicleId: "van-kargo" }));
    jam(19 * 60);
    expect(dering).toHaveBeenCalledTimes(1);
    expect(butang(/Pesanan/)).toHaveLength(0);
  });

  it("tidak mengganggu kurier yang belum membuat serahan pertama", () => {
    act(() => game().updatePlayer(() => ({ successfulDeliveries: 0 })));
    jam(19 * 60);
    expect(dering).not.toHaveBeenCalled();
    expect(butang(/Pesanan/)).toHaveLength(0);
  });

  it("Terima menetapkan papan arah ke gerai, dan gerai menyerahkan pesanan yang sama", () => {
    jam(20 * 60);
    act(() => butang(/^Pesanan/)[0].click());
    const senarai = butang(/^Terima:/);
    expect(senarai.length).toBeGreaterThanOrEqual(2);
    act(() => senarai[senarai.length - 1].click());
    const { pesanan } = useTempat.getState();
    if (!pesanan) throw new Error("Pesanan tidak diterima");
    expect(usePesanan.getState().buka).toBe(false);
    expect(sasaranNav()?.name).toBe(pesanan.gerai.nama);
    act(() => useTempat.setState({ buka: pesanan.gerai }));
    expect(container.textContent).toContain("Pesanan anda sudah siap");
    expect(container.textContent).toContain(pesanan.pesanan.zon.name);
    act(() => butang(/^Ambil pesanan/)[0].click());
    const { session } = useDeliveryStore.getState();
    expect(Object.values(session.targets)).toEqual([pesanan.pesanan.zon.id]);
    expect(useTempat.getState()).toMatchObject({ buka: null, tuju: null, pesanan: null });
    expect(kerjaDahulu(session)).toBe(`Hantar makanan ke ${pesanan.pesanan.zon.name} dahulu.`);
  });

  it("pesanan yang diterima boleh dibatalkan, dan luput apabila gerai berhenti menerima", () => {
    jam(23 * 60);
    const terima = () => {
      act(() => usePesanan.setState({ buka: true }));
      act(() => butang(/^Terima:/)[0].click());
      expect(useTempat.getState().pesanan).not.toBeNull();
    };
    terima();
    act(() => usePesanan.setState({ buka: true }));
    act(() => butang(/^Batal:/)[0].click());
    expect(useTempat.getState()).toMatchObject({ tuju: null, pesanan: null });
    act(() => usePesanan.setState({ buka: false }));
    terima();
    jam(60);
    expect(useTempat.getState()).toMatchObject({ tuju: null, pesanan: null });
  });

  it("menyebut parsel yang perlu dihantar dahulu", () => {
    jam(19 * 60 + 30);
    const { session } = useDeliveryStore.getState();
    act(() => useDeliveryStore.setState({ session: { ...session, phase: "returning" } }));
    act(() => usePesanan.setState({ buka: true }));
    expect(container.textContent).toContain("Tutup manifest di meja isihan dahulu");
    expect(butang(/^Terima:/).every((b) => b.disabled)).toBe(true);
  });

  it("selepas makanan sampai, pesanan seterusnya ditawarkan", () => {
    act(() => ambilPesananUjian());
    expect(useDeliveryStore.getState().session.phase).toBe("idle");
    expect(container.textContent).toContain("Pesanan seterusnya sudah masuk");
    expect(GERAI).toHaveLength(2);
  });
});
