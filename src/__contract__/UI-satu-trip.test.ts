/**
 * Kontrak Pakej UI: beberapa parsel untuk satu alamat selesai dalam satu trip (permintaan pemilik 2026-12-22).
 * Ditulis oleh perancang.
 */
import { stowCarry, takeFromMotor } from "@/delivery/carry";
import { codChange, codNote } from "@/delivery/cod";
import type { CustomerMood } from "@/delivery/customer";
import { visitCod, visitPackets } from "@/delivery/visit";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { CAFE, SHOP, deliveringTo, testDeps } from "@/test/delivery-fixtures";
import type { DeliverySession } from "@/types/delivery";
import { beforeEach, describe, expect, it } from "vitest";

const dekat = { x: SHOP.position.x, z: SHOP.position.z };
const isi = (s: DeliverySession) =>
  useDeliveryStore.setState({ session: s, deps: testDeps(), nextCustomer: undefined });
const kini = () => useDeliveryStore.getState();

function diPintu(zones = [SHOP, SHOP, CAFE], mood: CustomerMood = "home", cod: number[] = []) {
  const s = deliveringTo(zones);
  const cargo = s.cargo.map((p, i) => (cod[i] ? { ...p, paymentMethod: "cod" as const, codAmount: cod[i] } : p));
  isi({ ...s, cargo, nearbyZone: SHOP });
  useDeliveryStore.setState({ nextCustomer: mood });
  kini().interact(10_000, { onFoot: true });
}

beforeEach(() => {
  useGameStateStore.getState().createNewGame("Ujian");
});

describe("ambil dari kenderaan", () => {
  it("satu tekanan mengambil semua parsel untuk alamat itu, bukan alamat lain", () => {
    const s = takeFromMotor(stowCarry(deliveringTo([SHOP, CAFE, SHOP]), 10), dekat, 20);
    expect(s.carry).toEqual([s.cargo[0].id, s.cargo[2].id]);
    expect(s.interactionMessage).toBe(`2 parsel untuk ${SHOP.name} diambil`);
  });
});

describe("satu serah terima", () => {
  it("semua parsel di tangan untuk alamat itu diserahkan bersama; parsel alamat lain kekal di tangan", () => {
    diPintu();
    expect(visitPackets(kini().session)).toHaveLength(2);
    const wang = useGameStateStore.getState().player?.money ?? 0;
    kini().takeProof();
    kini().confirmHandover(11_000);
    const { session } = kini();
    expect(session.cargo.map((p) => p.status)).toEqual(["delivered", "delivered", "out_for_delivery"]);
    expect(session.carry).toEqual([session.cargo[2].id]);
    expect(session.handover).toBeNull();
    expect(session.completeMessage).toMatch(/^2 parsel diserahkan! .* · 1 lagi/);
    if (useGameStateStore.getState().player) expect(useGameStateStore.getState().player?.money).toBeGreaterThan(wang);
  });

  it("COD: satu jumlah untuk semua parsel, satu pilihan baki", () => {
    diPintu([SHOP, SHOP], "home", [38.5, 24]);
    expect(visitCod(visitPackets(kini().session))).toBe(62.5);
    kini().collectCod(codChange(38.5), 10_500);
    expect(kini().session.handover?.codCollected).toBeUndefined();
    kini().collectCod(codChange(62.5), 10_600);
    expect(kini().session.handover?.codCollected).toBe(true);
    kini().takeProof();
    kini().confirmHandover(11_000);
    expect(kini().session.cargo.every((p) => p.status === "delivered")).toBe(true);
  });

  it("wang kertas mencukupi walaupun jumlah melebihi RM100", () => {
    for (const n of [100.5, 149, 162.4]) expect(codNote(n)).toBeGreaterThanOrEqual(n);
    expect(codNote(120)).toBe(150);
  });

  it("rumah kosong: semua parsel untuk alamat itu gagal dalam satu lawatan", () => {
    diPintu([SHOP, SHOP], "absent");
    kini().reportAbsent(11_000);
    expect(kini().session.cargo.map((p) => p.status)).toEqual(["failed", "failed"]);
    expect(kini().session.phase).toBe("returning");
  });
});
