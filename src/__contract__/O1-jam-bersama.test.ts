import { RoomHost } from "@/bersama/room-host";
import { langkahJam, minitBersama, padamJam, terimaJam } from "@/lib/online-jam";
import { majuKe, minitBilik, minitPelayan } from "@/online/jam";
import { PROTOCOL_VERSION } from "@/online/protocol";
import { isRaining } from "@/world/daytime";
import { afterEach, describe, expect, it, vi } from "vitest";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const hello = (n: number) => ({
  t: "hello" as const,
  v: PROTOCOL_VERSION,
  playerId: id(n),
  secret: "a".repeat(32),
  name: `Pemain ${n}`,
});

afterEach(() => {
  padamJam();
  vi.restoreAllMocks();
});

describe("O1: jam dan cuaca yang sama", () => {
  it("welcome membawa masa pelayan tanpa menaikkan versi protokol", () => {
    const room = new RoomHost("ABCDEF", 0);
    const welcome = room.hello("s1", hello(1), "h", 1_800_000_123_456).out[0].msg;
    expect(welcome).toMatchObject({ t: "welcome", now: 1_800_000_123_456 });
    expect(PROTOCOL_VERSION).toBe(1);
  });

  it("dua peranti dengan jam berbeza 10 minit melihat minit yang sama", () => {
    const pelayan = 1_800_000_000_000;
    // A masuk dahulu. B masuk 90 s kemudian, dan jam perantinya mendahului 10 minit.
    const a = { pelayan, lokal: 5_000 };
    const b = { pelayan: pelayan + 90_000, lokal: 5_000 + 90_000 + 600_000 };
    for (const lepas of [90_000, 600_000, 7_200_000]) {
      const beza = Math.abs(minitBilik(a, 5_000 + lepas) - minitBilik(b, 5_000 + lepas + 600_000));
      expect(Math.min(beza, 1440 - beza)).toBeLessThan(0.001);
    }
  });

  it("hujan bermula dan berhenti serentak bagi semua pemain", () => {
    const sehari = Array.from({ length: 1440 }, (_, m) => isRaining("auto", minitPelayan(m * 1000)));
    expect(sehari.filter(Boolean)).toHaveLength(60);
    expect(sehari.indexOf(true)).toBe(960);
  });

  it("jam dunia mengikut pelayan, termasuk selepas tab lama tidak aktif", () => {
    const masa = vi.spyOn(performance, "now").mockReturnValue(1000);
    terimaJam(500_000);
    expect(minitBersama()).toBeCloseTo(500);
    masa.mockReturnValue(1000 + 300_000);
    expect(langkahJam(500, 0.5)).toBeCloseTo(300);
  });

  it("hari bertukar ke hadapan dan jam tidak berundur selepas sambung semula", () => {
    expect(majuKe(1439.5, 0.5)).toBeCloseTo(1);
    expect(majuKe(600.4, 600.1)).toBe(0);
    expect(majuKe(600, 600)).toBe(0);
  });

  it("pelayan lama tanpa masa mengekalkan jam tempatan", () => {
    for (const nilai of [undefined, null, "123", Number.NaN, -5]) {
      terimaJam(nilai);
      expect(minitBersama()).toBeNull();
      expect(langkahJam(600, 0.5)).toBe(0.5);
    }
  });
});
