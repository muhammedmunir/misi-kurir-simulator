import { bolehPulang, parselHarian } from "@/delivery/tamat-hari";
import { nextPending, perluPulang, zoneById } from "@/lib/delivery-system";
import { GERAI } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { takeableFromMotor } from "./carry";
import { expressDeadline } from "./express";
import { pesananDi, waktuPesanan } from "./makanan";

const game = useGameStateStore.getState;
const stor = useDeliveryStore.getState;
const MALAM = 22 * 60;
const pesanan = pesananDi(GERAI[0].position, 3);

function malam(kenderaan = "basikal") {
  useGameStateStore.setState((s) => ({
    worldMinutes: MALAM,
    activeVehicleId: kenderaan,
    vehicles: s.vehicles.map((v) => (v.id === kenderaan ? { ...v, owned: true } : v)),
  }));
}

beforeEach(() => {
  game().createNewGame("Ujian");
  malam();
});
afterEach(() => {
  stor().reset();
  game().resetGame();
});

describe("pesanan makanan malam", () => {
  it("waktu merentasi tengah malam", () => {
    expect([18 * 60 + 59, 19 * 60, 23 * 60 + 59, 0, 59, 60, 12 * 60].map(waktuPesanan)).toEqual([
      false,
      true,
      true,
      true,
      true,
      false,
      false,
    ]);
  });

  it("setiap pesanan ke rumah yang ada penghuni, dengan upah mengikut jarak", () => {
    for (const g of GERAI)
      for (let n = 0; n < 40; n++) {
        const p = pesananDi(g.position, n);
        expect(p.zon.receiverHome).not.toBe(false);
        expect(p.upah).toBeGreaterThanOrEqual(6);
        expect(p.upah).toBeLessThanOrEqual(16);
        expect(pesananDi(g.position, n)).toEqual(p);
      }
  });

  it("dari gerai hingga pintu rumah pada pukul 10 malam, dan manifest ditutup sendiri", () => {
    const wang = game().player?.money ?? 0;
    expect(stor().ambilMakanan(pesanan, "Gerai Pak Mat", 1_000)).toBe(true);
    const s = stor().session;
    const [p] = s.cargo;
    expect(s).toMatchObject({ phase: "delivering", carry: [p.id] });
    expect(expressDeadline(p)).toBe(181_000);

    stor().stowCarry(2_000);
    const motor = pesanan.zon.parking ?? pesanan.zon.position;
    // Rumah sudah tutup untuk parsel biasa, tetapi penghuninya menunggu makanan.
    expect(takeableFromMotor(stor().session, motor, MALAM)?.id).toBe(p.id);
    expect(nextPending(stor().session, MALAM)?.id).toBe(p.id);
    expect(perluPulang(stor().session, MALAM)).toBe(false);
    expect(parselHarian(stor().session, "motor")).toEqual([]);
    expect(bolehPulang(stor().session, MALAM, "motor")).toBe(false);

    stor().takeFromMotor(motor, 3_000);
    stor().setNearbyZone(zoneById(pesanan.zon.id) ?? null);
    useDeliveryStore.setState((k) => ({ deps: { ...k.deps, rng: () => 0.99 } }));
    stor().interact(60_000, { onFoot: true, vehicle: "basikal" });
    expect(stor().session.handover?.mood).toBe("home");
    stor().takeProof();
    stor().confirmHandover(61_000);
    expect(stor().session).toMatchObject({ phase: "idle", manifest: null, summary: null, cargo: [] });
    expect(stor().session.completeMessage).toContain("Makanan sampai!");
    expect(game().player?.money).toBeGreaterThanOrEqual(wang + pesanan.upah * 1.5);
    expect(stor().ambilMakanan(pesanan, "Gerai Pak Mat", 62_000)).toBe(true);
  });

  it("ditolak pada waktu siang, dengan kereta, atau semasa membawa parsel gudang", () => {
    useGameStateStore.setState({ worldMinutes: 12 * 60 });
    expect(stor().ambilMakanan(pesanan, "Gerai", 0)).toBe(false);
    malam("hatchback-13");
    expect(stor().ambilMakanan(pesanan, "Gerai", 0)).toBe(false);
    malam();
    useDeliveryStore.setState((k) => ({ session: { ...k.session, phase: "loading" } }));
    expect(stor().ambilMakanan(pesanan, "Gerai", 0)).toBe(false);
  });

  it("parsel gudang yang menunggu di rak tidak terusik", () => {
    stor().ambilMakanan(pesanan, "Gerai", 0);
    const rak = stor().session.inbound.length;
    expect(stor().session.cargo).toHaveLength(1);
    expect(rak).toBe(0);
  });
});
