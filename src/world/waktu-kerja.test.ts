import { POOL_24_JAM, POOL_SIZE, RoomDelivery } from "@/bersama/room-delivery";
import { nextDay } from "@/career/missions";
import { takeableFromMotor } from "@/delivery/carry";
import { createSession, interact, nextTargetZone, perluPulang } from "@/lib/delivery-system";
import { getInteractButtonInfo } from "@/lib/interact-button";
import { currentNavTarget } from "@/navigation/nav";
import { useGameStateStore } from "@/store/gamestate";
import { CAFE, DESK, SHOP, deliveringTo, testDeps } from "@/test/delivery-fixtures";
import { describe, expect, it } from "vitest";
import { START_MINUTES } from "./daytime";
import { BONUS_PULANG, BUKA, TUTUP, buka24Jam, menerima, syif } from "./waktu-kerja";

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

  it("kedai 24 jam menerima pada malam; alamat lain tutup selepas tangguh", () => {
    expect(buka24Jam(SHOP.id)).toBe(true);
    expect(buka24Jam(CAFE.id)).toBe(false);
    expect(menerima(CAFE.id, TUTUP + 14)).toBe(true);
    expect(menerima(CAFE.id, TUTUP + 15)).toBe(false);
    expect(menerima(SHOP.id, 3 * 60)).toBe(true);
    expect(menerima(CAFE.id)).toBe(true);
  });

  it("navigasi memilih alamat yang masih buka, kemudian gudang", () => {
    const s = { ...deliveringTo([CAFE, SHOP]), carry: [] };
    expect(nextTargetZone(s)?.id).toBe(CAFE.id);
    expect(nextTargetZone(s, MALAM)?.id).toBe(SHOP.id);
    const tutup = { ...deliveringTo([CAFE]), carry: [] };
    expect(perluPulang(tutup, 12 * 60)).toBe(false);
    expect(perluPulang(tutup, MALAM)).toBe(true);
    expect(currentNavTarget(tutup, MALAM)?.type).toBe("pickup");
    expect(currentNavTarget(tutup, 12 * 60)?.id).toBe(CAFE.id);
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

  it("parsel dipulangkan dengan bonus sekali sehari, tanpa parsel ditandakan ditolak", () => {
    const s = { ...deliveringTo([CAFE]), carry: [], nearbyZone: DESK };
    expect(getInteractButtonInfo(s, 5000, undefined, MALAM).label).toBe("PULANGKAN PARSEL");
    const pertama = interact(s, DESK, 5000, testDeps(), { onFoot: true, minit: MALAM, bonusPulang: true });
    expect(pertama.result).toMatchObject({ action: "return_packets", reward: BONUS_PULANG });
    expect(pertama.session.summary).toMatchObject({ returned: 1, refused: 0, delivered: 0 });
    const dipegang = { ...s, carry: s.cargo.map((p) => p.id) };
    expect(getInteractButtonInfo(dipegang, 5000, undefined, MALAM).label).toBe("PULANGKAN PARSEL");
    expect(interact(dipegang, DESK, 5000, testDeps(), { onFoot: true, minit: MALAM }).session.carry).toEqual([]);
    expect(interact(s, DESK, 5000, testDeps(), { onFoot: true, minit: MALAM }).result.reward).toBeUndefined();
    expect(interact(s, DESK, 5000, testDeps(), { onFoot: true, minit: 12 * 60 }).result.action).toBe("nothing");
  });

  it("gudang pada syif malam hanya memberi parsel premis 24 jam", () => {
    const { session } = interact(createSession(), DESK, 1000, testDeps(), { onFoot: true, minit: MALAM });
    expect(session.inbound.length).toBeGreaterThan(0);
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
