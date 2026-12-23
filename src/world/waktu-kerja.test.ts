import { POOL_24_JAM, POOL_SIZE, RoomDelivery } from "@/bersama/room-delivery";
import { nextDay } from "@/career/missions";
import { takeableFromMotor } from "@/delivery/carry";
import { createSession, interact, nextTargetZone, perluPulang } from "@/lib/delivery-system";
import { getInteractButtonInfo } from "@/lib/interact-button";
import { currentNavTarget } from "@/navigation/nav";
import { useGameStateStore } from "@/store/gamestate";
import { CAFE, DESK, INDUSTRI, SHOP, deliveringTo, testDeps } from "@/test/delivery-fixtures";
import { describe, expect, it } from "vitest";
import { START_MINUTES } from "./daytime";
import { ALAMAT_TUTUP, BUKA, TUTUP, bolehMuat, buka24Jam, menerima, syif, tahapPulang } from "./waktu-kerja";

const MALAM = 22 * 60;

describe("waktu kerja", () => {
  it("syif bertukar pada 08:00, 20:00 dan 21:00", () => {
    expect(BUKA).toBe(START_MINUTES);
    expect([0, BUKA - 1, BUKA, 1199, 1200, TUTUP - 1, TUTUP].map(syif)).toEqual([
      "malam",
      "malam",
      "siang",
      "siang",
      "akhir",
      "akhir",
      "malam",
    ]);
  });

  it("rumah dan kedai tutup pukul 8 malam selepas tangguh; kilang menerima sepanjang malam", () => {
    expect([SHOP, CAFE, INDUSTRI].map((z) => buka24Jam(z.id))).toEqual([false, false, true]);
    expect(menerima(SHOP.id, ALAMAT_TUTUP + 14)).toBe(true);
    expect(menerima(SHOP.id, ALAMAT_TUTUP + 15)).toBe(false);
    expect(menerima(INDUSTRI.id, 3 * 60)).toBe(true);
    expect(menerima(CAFE.id)).toBe(true);
  });

  it("kerja malam hanya untuk van dan lori ke kilang", () => {
    expect(bolehMuat(CAFE.id, 12 * 60, "basikal")).toBe(true);
    expect(bolehMuat(CAFE.id, ALAMAT_TUTUP, "van")).toBe(false);
    expect(bolehMuat(INDUSTRI.id, ALAMAT_TUTUP, "motor")).toBe(true);
    expect(["basikal", "motor", "kereta", "van", "lori"].map((j) => bolehMuat(INDUSTRI.id, MALAM, j))).toEqual([
      false,
      false,
      false,
      true,
      true,
    ]);
    expect(bolehMuat(CAFE.id, MALAM, "lori")).toBe(false);
  });

  it("amaran pulang bergantung pada jarak dan kelajuan, bukan jam sahaja", () => {
    const pukul8 = (jarak: number, laju: number) => tahapPulang(ALAMAT_TUTUP, jarak, laju)?.tahap;
    expect(tahapPulang(12 * 60, 300, 6.5)).toBeNull();
    expect(tahapPulang(MALAM, 300, 6.5)).toBeNull();
    expect(pukul8(0, 25)).toBe("hijau");
    expect(pukul8(60, 6.5)).toBe("kuning");
    expect(pukul8(150, 6.5)).toBe("merah");
    expect(pukul8(150, 25)).toBe("kuning");
  });

  it("navigasi ke gudang dahulu apabila ada alamat yang sudah tutup, kemudian ke kilang", () => {
    const s = { ...deliveringTo([CAFE, INDUSTRI]), carry: [] };
    expect(nextTargetZone(s)?.id).toBe(CAFE.id);
    expect(nextTargetZone(s, MALAM)?.id).toBe(INDUSTRI.id);
    expect(perluPulang(s, 12 * 60)).toBe(false);
    expect(perluPulang(s, ALAMAT_TUTUP)).toBe(true);
    expect(currentNavTarget(s, ALAMAT_TUTUP)?.type).toBe("pickup");
    const kilang = { ...deliveringTo([INDUSTRI]), carry: [] };
    expect(perluPulang(kilang, MALAM)).toBe(false);
    expect(currentNavTarget(kilang, MALAM)?.id).toBe(INDUSTRI.id);
  });

  it("parsel di tangan masih boleh diserah walaupun alamat baru tutup", () => {
    const s = deliveringTo([CAFE]);
    const dimotor = { ...s, carry: [] };
    expect(takeableFromMotor(dimotor, CAFE.position, 12 * 60)).not.toBeNull();
    expect(takeableFromMotor(dimotor, CAFE.position, MALAM)).toBeNull();
    const dipegang = { ...s, carry: s.cargo.map((p) => p.id) };
    expect(perluPulang(dipegang, MALAM)).toBe(false);
    expect(interact(dipegang, CAFE, 1000, testDeps(), { onFoot: true, minit: MALAM }).result.action).toBe(
      "open_handover",
    );
  });

  it("parsel yang dibawa balik solo menunggu di rak untuk esok, tanpa ganjaran atau tolakan", () => {
    const s = { ...deliveringTo([CAFE]), carry: [], nearbyZone: DESK };
    expect(getInteractButtonInfo(s, 5000, undefined, ALAMAT_TUTUP).label).toBe("PULANGKAN PARSEL");
    const { result, session } = interact(s, DESK, 5000, testDeps(), { onFoot: true, minit: ALAMAT_TUTUP });
    expect(result).toMatchObject({ action: "return_packets", message: "1 parsel disimpan untuk esok" });
    expect(result.reward).toBeUndefined();
    expect(session.summary).toMatchObject({ disimpan: 1, returned: 0, refused: 0, delivered: 0 });
    expect(session.inbound).toMatchObject([{ id: s.cargo[0].id, status: "ready_to_dispatch", semalam: true }]);
    expect(interact(s, DESK, 5000, testDeps(), { onFoot: true, minit: 12 * 60 }).result.action).toBe("nothing");
  });

  it("dalam van, muatan kilang diteruskan selepas parsel rumah disimpan", () => {
    const s = { ...deliveringTo([CAFE, INDUSTRI]), carry: [], nearbyZone: DESK };
    const ctx = { onFoot: true, minit: ALAMAT_TUTUP, vehicle: "van" as const };
    const { session } = interact(s, DESK, 5000, testDeps(), ctx);
    expect(session.phase).toBe("delivering");
    expect(session.cargo.map((p) => session.targets[p.id])).toEqual([INDUSTRI.id]);
    expect(session.manifest?.totalPackets).toBe(1);
  });

  it("dalam main bersama semua parsel kembali ke rak yang dikongsi", () => {
    const s = { ...deliveringTo([CAFE]), carry: [], nearbyZone: DESK };
    const ctx = { onFoot: true, minit: ALAMAT_TUTUP, rakKongsi: true };
    const { session } = interact(s, DESK, 5000, testDeps(), ctx);
    expect(session.summary).toMatchObject({ returned: 1, delivered: 0 });
    expect(session.inbound.some((p) => p.semalam)).toBe(false);
  });

  it("rak: parsel semalam tidak menghalang parsel baharu; malam tiada parsel rumah untuk kenderaan kecil", () => {
    const s = { ...deliveringTo([CAFE]), carry: [], nearbyZone: DESK };
    const simpan = interact(s, DESK, 5000, testDeps(), { onFoot: true, minit: ALAMAT_TUTUP }).session;
    const esok = { ...simpan, phase: "idle" as const, summary: null, cooldownUntil: 0 };
    const pagi = interact(esok, DESK, 9000, testDeps(), { onFoot: true, minit: BUKA }).session;
    expect(pagi.inbound.filter((p) => p.semalam)).toHaveLength(1);
    expect(pagi.inbound.filter((p) => !p.semalam).length).toBeGreaterThan(0);
    const malam = interact(createSession(), DESK, 1000, testDeps(), { onFoot: true, minit: MALAM }).session;
    expect(malam.panelOpen).toBe(true);
    expect(malam.inbound).toEqual([]);
    const van = { onFoot: true, minit: MALAM, vehicle: "van" as const, bulkBatch: 3 };
    const { session } = interact(createSession(), DESK, 1000, testDeps(), van);
    expect(session.inbound).toHaveLength(3);
    for (const p of session.inbound) expect(buka24Jam(session.targets[p.id])).toBe(true);
  });

  it("kolam online sentiasa ada kerja malam tanpa melebihi saiznya", () => {
    for (let benih = 1; benih < 30; benih++) {
      const kolam = new RoomDelivery(benih).pool();
      expect(kolam).toHaveLength(POOL_SIZE);
      expect(kolam.filter((p) => buka24Jam(p.zone)).length).toBeGreaterThanOrEqual(POOL_24_JAM);
    }
  });

  it("melangkau malam menukar hari sekali dan menyimpan kiraan semalam", () => {
    const { career } = useGameStateStore.getState();
    const hari = { ...career, today: 6, earned: 90 };
    useGameStateStore.setState({ worldMinutes: MALAM, career: hari });
    useGameStateStore.getState().tidurKePagi();
    const esok = useGameStateStore.getState();
    expect(esok.worldMinutes).toBe(BUKA);
    expect(esok.career.day).toBe(hari.day + 1);
    expect(esok.career.semalam).toEqual({ today: 6, earned: 90 });
    useGameStateStore.setState({ worldMinutes: 2 * 60 });
    useGameStateStore.getState().tidurKePagi();
    expect(useGameStateStore.getState().career.day).toBe(hari.day + 1);
    expect(nextDay(hari, (hari.day + 1) * 1440).earned).toBe(0);
  });
});
