import { restoreWorld } from "@/components/3d/player/world-state";
import { useOnlineWorld } from "@/lib/online-world";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { CAFE, INDUSTRI, SHOP, deliveringTo } from "@/test/delivery-fixtures";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { TUTUP } from "@/world/waktu-kerja";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { diGudang, pantauTamat, useTamat } from "./tamat";

const game = () => useGameStateStore.getState();
const session = () => useDeliveryStore.getState().session;
const jam = (worldMinutes: number) => useGameStateStore.setState({ worldMinutes });
const berdiri = (x: number, z: number) =>
  restoreWorld({ pos: { x, z }, onFoot: true, motor: { x: x + 3, z, heading: 0 } });
let henti = () => {};

function mula({ hari, reputasi = 40, zon = [SHOP, CAFE] }: { hari: number; reputasi?: number; zon?: (typeof SHOP)[] }) {
  game().updatePlayer(() => ({ reputation: reputasi }));
  useGameStateStore.setState((s) => ({ career: { ...s.career, day: hari } }));
  useDeliveryStore.setState({ session: { ...deliveringTo(zon), carry: [] } });
  jam(TUTUP - 1);
  henti = pantauTamat();
}

beforeEach(() => {
  game().createNewGame("Kurier Ujian");
  berdiri(-140, 60);
});
afterEach(() => {
  henti();
  useOnlineWorld.setState({ active: false });
  useDeliveryStore.getState().reset();
  game().resetGame();
});

describe("kerja tamat pukul 9 malam", () => {
  it("lewat: parsel hilang dan dua reputasi ditolak bagi setiap satu, sekali sahaja", () => {
    mula({ hari: 3 });
    const wang = game().player?.money;
    expect(session().cargo).toHaveLength(2);
    jam(TUTUP);
    jam(TUTUP + 1);
    expect(session()).toMatchObject({ phase: "idle", cargo: [], inbound: [], summary: null });
    expect(game().player).toMatchObject({ reputation: 36, money: wang });
    expect(useTamat.getState().ringkasan).toEqual({ disimpan: 0, hilang: 2, denda: 4, amaran: false });
  });

  it("tolakan paling banyak 10 mata sehari", () => {
    mula({ hari: 3, zon: Array(8).fill(SHOP) });
    jam(TUTUP);
    expect(game().player?.reputation).toBe(30);
    expect(useTamat.getState().ringkasan).toMatchObject({ hilang: 8, denda: 10 });
  });

  it("reputasi tidak menjadi negatif, dan ringkasan menyebut tolakan sebenar", () => {
    mula({ hari: 3, reputasi: 1 });
    jam(TUTUP);
    expect(game().player?.reputation).toBe(0);
    expect(useTamat.getState().ringkasan).toMatchObject({ hilang: 2, denda: 1 });
  });

  it("hari pertama: amaran sahaja, parsel disimpan", () => {
    mula({ hari: 0 });
    jam(TUTUP);
    expect(game().player?.reputation).toBe(40);
    expect(session().inbound).toHaveLength(2);
    expect(useTamat.getState().ringkasan).toEqual({ disimpan: 2, hilang: 0, denda: 0, amaran: true });
  });

  it("sudah berada di halaman gudang: tiada tolakan, parsel sama menunggu esok", () => {
    mula({ hari: 3 });
    const ids = session().cargo.map((p) => p.id);
    berdiri(WAREHOUSE.center.x, WAREHOUSE.center.z - WAREHOUSE.depth / 2 - 5);
    jam(TUTUP);
    expect(game().player?.reputation).toBe(40);
    expect(session().inbound.map((p) => p.id)).toEqual(ids);
    expect(session().inbound.every((p) => p.semalam && session().targets[p.id])).toBe(true);
  });

  it("muatan kilang di dalam van bukan lewat dan masih boleh dihantar", () => {
    useGameStateStore.setState(({ vehicles }) => ({
      vehicles: vehicles.map((v) => (v.id === "van-kargo" ? { ...v, owned: true } : v)),
      activeVehicleId: "van-kargo",
    }));
    mula({ hari: 3, zon: [INDUSTRI] });
    jam(TUTUP);
    expect(session()).toMatchObject({ phase: "delivering" });
    expect(session().cargo).toHaveLength(1);
    expect(game().player?.reputation).toBe(40);
    expect(useTamat.getState().ringkasan).toEqual({ disimpan: 0, hilang: 0, denda: 0, amaran: false });
  });

  it("serah terima yang sedang dibuka disiapkan dahulu", () => {
    mula({ hari: 3, zon: [SHOP] });
    const handover = { packetId: session().cargo[0].id, startedAt: 1 } as never;
    useDeliveryStore.setState({ session: { ...session(), handover } });
    jam(TUTUP + 5);
    expect(session().cargo).toHaveLength(1);
    expect(useTamat.getState().ringkasan).toBeNull();
    useDeliveryStore.setState({ session: { ...session(), handover: null } });
    jam(TUTUP + 6);
    expect(session().cargo).toHaveLength(0);
  });

  describe("online: muatan yang belum bertolak", () => {
    const muat = (zon: (typeof SHOP)[]) => {
      const s = deliveringTo(zon);
      const cargo = s.cargo.map((p) => ({ ...p, status: "loaded" as const }));
      useOnlineWorld.setState({ active: true });
      useDeliveryStore.setState({ session: { ...s, phase: "loading", cargo, carry: [] } });
      jam(TUTUP - 1);
      henti = pantauTamat();
      expect(session().cargo).toHaveLength(zon.length);
      jam(TUTUP);
    };

    it("parsel siang kembali ke rak seperti pada pelayan", () => {
      muat([SHOP, CAFE]);
      expect(session()).toMatchObject({ phase: "idle", manifest: null, cargo: [] });
    });

    it("muatan kilang di dalam van kekal dalam manifest terbuka", () => {
      useGameStateStore.setState(({ vehicles }) => ({
        vehicles: vehicles.map((v) => (v.id === "van-kargo" ? { ...v, owned: true } : v)),
        activeVehicleId: "van-kargo",
      }));
      muat([SHOP, INDUSTRI]);
      expect(session()).toMatchObject({
        phase: "loading",
        cargo: [{ id: "pkt-1", status: "loaded" }],
        manifest: { status: "open", packets: ["pkt-1"], totalPackets: 1 },
      });
    });
  });

  it("memuat simpanan pada waktu malam tidak memaparkan ringkasan semula", () => {
    jam(TUTUP + 30);
    henti = pantauTamat();
    jam(TUTUP + 31);
    expect(useTamat.getState().ringkasan).toBeNull();
  });
});

it("halaman gudang termasuk petak hadapan tetapi bukan jalan besar", () => {
  const { center, depth } = WAREHOUSE;
  expect(diGudang(center)).toBe(true);
  expect(diGudang({ x: center.x, z: center.z - depth / 2 - 8 })).toBe(true);
  expect(diGudang({ x: 0, z: 0 })).toBe(false);
});
