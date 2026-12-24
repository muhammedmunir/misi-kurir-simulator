import { createLimiter, kunciIp } from "@/online/limiter";
import type { PosMessage } from "@/online/presence";
import { RoomCore } from "@/online/room-core";
import { describe, expect, it } from "vitest";

const pos = (x: number, seq: number, vk: PosMessage["vk"] = "motor"): PosMessage => ({
  t: "pos",
  x,
  z: 0,
  h: 0,
  vk,
  s: 0,
  seq,
});
function bilik() {
  const r = new RoomCore("ABCDEF", 0);
  const hello = {
    t: "hello",
    v: 1,
    playerId: "00000000-0000-4000-8000-000000000001",
    secret: "1".repeat(32),
    name: "Ali",
  };
  r.hello("s", hello as never, "h", 0);
  return r;
}

describe("kedudukan yang tiba berkelompok", () => {
  it("motor pada 25 m/s tidak diundur selepas rangkaian tersekat 4 saat", () => {
    const r = bilik();
    let seq = 0;
    for (; seq < 5; seq++) expect(r.pos("s", pos(seq * 5, seq), 1_000 + seq * 200)).toEqual([]);
    for (; seq < 25; seq++) expect(r.pos("s", pos(seq * 5, seq), 5_800), `seq ${seq}`).toEqual([]);
    expect(r.posOf("s")).toMatchObject({ x: 120, at: 5_800 });
  });

  it("purata laju masih dihadkan apabila klien menghantar lebih jauh daripada masa sebenar", () => {
    const r = bilik();
    r.pos("s", pos(0, 0), 0);
    let x = 0;
    let langkah = 0;
    for (let i = 1; i <= 100; i++) {
      r.pos("s", pos(x + 15, i), i * 100);
      const kini = r.posOf("s")?.x ?? 0;
      if (kini > x) langkah++;
      x = kini;
    }
    // 30 m/s x 1.5 selama 10 saat, dengan kelonggaran 2 m bagi setiap langkah dalam `plausibleMove`.
    expect(x).toBeLessThanOrEqual(450 + 2 * langkah);
  });

  it("pemain yang diam tidak mengumpul lebih tiga saat perjalanan", () => {
    const r = bilik();
    for (let i = 0; i <= 60; i++) r.pos("s", pos(0, i), i * 1_000);
    expect(r.pos("s", pos(200, 61), 60_200)[0]?.msg.t).toBe("fix");
    expect(r.posOf("s")?.x).toBe(0);
  });

  it("kedudukan yang disimpan sebelum medan kredit wujud masih diterima", () => {
    const r = bilik();
    r.restorePos("s", { x: 0, z: 0, h: 0, s: 0, vk: "motor", seq: 1, at: 1_000 });
    expect(r.pos("s", pos(20, 2), 1_500)).toEqual([]);
    expect(r.posOf("s")?.x).toBe(20);
  });
});

describe("pengehad", () => {
  it("penuh membaca had tanpa merekod cubaan", () => {
    const had = createLimiter({ limit: 2, windowMs: 1_000 });
    for (let i = 0; i < 5; i++) expect(had.penuh("a", 0)).toBe(false);
    had.hit("a", 0);
    had.hit("a", 500);
    expect(had.penuh("a", 600)).toBe(true);
    expect(had.penuh("b", 600)).toBe(false);
    expect(had.penuh("a", 1_001)).toBe(false);
  });

  it("alamat IPv6 dalam /64 yang sama berkongsi kunci", () => {
    const kunci = kunciIp("2001:db8:0:12::1");
    for (const ip of ["2001:0DB8:0000:0012:ffff:1:2:3", "2001:db8:0:12:a::"]) expect(kunciIp(ip)).toBe(kunci);
    expect(kunciIp("2001:db8:0:13::1")).not.toBe(kunci);
    expect(kunciIp("::1")).toBe(kunciIp("::2"));
    expect(kunciIp("203.0.113.7")).toBe("203.0.113.7");
    expect(kunciIp("unknown")).toBe("unknown");
  });
});
