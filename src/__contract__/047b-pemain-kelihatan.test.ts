/**
 * Kontrak Pelan 047b — pemain saling kelihatan dalam bilik online.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Keputusan pemilik (2026-12-12): jalan bebas sahaja (tiada misi/wang/simpanan), kenderaan dipilih di lobi
 * (semua terbuka), ≤ 3 pemain terdekat dalam 40 m dilukis ringkas + penanda untuk selebihnya, nama ≤ 3
 * terdekat + titik minimap.
 *
 * API dituntut:
 * - `src/online/presence.ts` (dikongsi pelayan + pelanggan; sempadan kontrak 047a S terpakai):
 *   `INTEREST_RADIUS = 150`, `ONLINE_SPAWN = { x: 0, z: 0 }`, `SPAWN_RADIUS = 40`, `REMOTE_KINDS`,
 *   `KIND_MAX_SPEED` (m/s), `WORLD_BOUNDS`, `FIX_INTERVAL_MS = 1000`, jenis `PosMessage`,
 *   `roundPresence`, `plausibleMove`.
 * - `src/online/protocol.ts`: `parseClientMessage` juga menerima `pos`; `ServerMessage` menambah
 *   `snap` (`p: [id, x, z, h, vk, s][]`) dan `fix` (`x`, `z`, `h`). `PROTOCOL_VERSION` kekal 1.
 * - `src/online/room-core.ts`: `RoomCore.pos(socket, msg, now): Outbound[]`, `posOf(socket)`,
 *   `restorePos(socket, stored)` (untuk lampiran soket selepas hibernasi).
 * - `src/online/remote-track.ts`: `INTERP_DELAY_MS = 150`, `MAX_EXTRAPOLATE_MS = 300`,
 *   `FADE_AFTER_MS = 3000`, `REMOVE_AFTER_MS = 4000`, `createTrack`, `pushSample`, `sampleTrack`.
 * - `src/online/remote-lod.ts`: `FULL_RADIUS = 40`, `MAX_FULL = 3`, `MAX_LABELS = 3`, `pickLod`.
 * - `src/lib/online-world.ts`: `useOnlineWorld` ({ active, vehicleId }), `enterOnlineWorld(vehicleId)`,
 *   `leaveOnlineWorld()`.
 */
import { ROAD_WIDTH, WORLD_RING } from "@/components/3d/road-tiles";
import { enterOnlineWorld, leaveOnlineWorld, useOnlineWorld } from "@/lib/online-world";
import {
  FIX_INTERVAL_MS,
  INTEREST_RADIUS,
  KIND_MAX_SPEED,
  ONLINE_SPAWN,
  type PosMessage,
  REMOTE_KINDS,
  SPAWN_RADIUS,
  WORLD_BOUNDS,
  plausibleMove,
  roundPresence,
} from "@/online/presence";
import { type HelloMessage, PROTOCOL_VERSION, parseClientMessage } from "@/online/protocol";
import { FULL_RADIUS, MAX_FULL, MAX_LABELS, pickLod } from "@/online/remote-lod";
import {
  FADE_AFTER_MS,
  INTERP_DELAY_MS,
  MAX_EXTRAPOLATE_MS,
  REMOVE_AFTER_MS,
  createTrack,
  pushSample,
  sampleTrack,
} from "@/online/remote-track";
import { type Outbound, RoomCore } from "@/online/room-core";
import type { SaveBackend } from "@/save/backend";
import { saveNow } from "@/save/save-game";
import { useGameStateStore } from "@/store/gamestate";
import { SCOOTER_ID, VEHICLE_CATALOG } from "@/vehicles/catalog";
import { INDUSTRIAL_AREA } from "@/world/industrial";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const hello = (n: number): HelloMessage => ({
  t: "hello",
  v: PROTOCOL_VERSION,
  playerId: id(n),
  secret: String(n % 10).repeat(32),
  name: `Pemain ${n}`,
});
const pos = (x: number, z: number, seq: number, vk: PosMessage["vk"] = "kaki"): PosMessage => ({
  t: "pos",
  x,
  z,
  h: 0,
  vk,
  s: 0,
  seq,
});
const to = (out: Outbound[], socket: string) => out.filter((o) => o.to.includes(socket)).map((o) => o.msg);

/** Bilik dengan pemain 1..n pada soket s1..sn. */
function room(n: number) {
  const r = new RoomCore("ABCDEF", 0);
  for (let i = 1; i <= n; i++) r.hello(`s${i}`, hello(i), `hash${i}`, 0);
  return r;
}

describe("A — presence: pemalar dan sempadan", () => {
  it("pemalar minat, tempat mula dan jenis", () => {
    expect(INTEREST_RADIUS).toBe(150);
    expect(ONLINE_SPAWN).toEqual({ x: 0, z: 0 });
    expect(SPAWN_RADIUS).toBe(40);
    expect(FIX_INTERVAL_MS).toBe(1000);
    expect([...REMOTE_KINDS]).toEqual(["kaki", "basikal", "motor", "kereta", "van", "lori"]);
  });

  it("had laju setiap jenis ≥ laju tertinggi katalog jenis itu (kaki ≥ SPRINT_MAX 5.5)", () => {
    expect(KIND_MAX_SPEED.kaki).toBeGreaterThanOrEqual(5.5);
    for (const model of VEHICLE_CATALOG) {
      expect(KIND_MAX_SPEED[model.kind], model.id).toBeGreaterThanOrEqual(model.topSpeed);
    }
  });

  it("WORLD_BOUNDS meliputi bandar dan kawasan industri", () => {
    const edge = WORLD_RING + ROAD_WIDTH / 2;
    expect(WORLD_BOUNDS.minX).toBeLessThanOrEqual(-edge);
    expect(WORLD_BOUNDS.minZ).toBeLessThanOrEqual(Math.min(-edge, INDUSTRIAL_AREA.minZ));
    expect(WORLD_BOUNDS.maxZ).toBeGreaterThanOrEqual(Math.max(edge, INDUSTRIAL_AREA.maxZ));
    expect(WORLD_BOUNDS.maxX).toBeGreaterThanOrEqual(INDUSTRIAL_AREA.maxX);
  });

  it("roundPresence: x/z/s ke 0.1, heading ke 0.01 dalam (-π, π]", () => {
    const r = roundPresence({ x: 12.345, z: -7.06, h: 3 * Math.PI, s: 4.449 });
    expect(r.x).toBeCloseTo(12.3, 6);
    expect(r.z).toBeCloseTo(-7.1, 6);
    expect(r.s).toBeCloseTo(4.4, 6);
    expect(r.h).toBeCloseTo(3.14, 6);
    expect(roundPresence({ x: 0, z: 0, h: -Math.PI / 2 - 2 * Math.PI, s: 0 }).h).toBeCloseTo(-1.57, 6);
  });

  it("plausibleMove: had = max(laju dua jenis) × 1.5 × dt + 2 m", () => {
    const prev = { x: 0, z: 0, at: 1000, vk: "basikal" as const };
    const limit = KIND_MAX_SPEED.basikal * 1.5 * 1 + 2;
    expect(plausibleMove(prev, { x: limit - 0.1, z: 0, vk: "basikal" }, 2000)).toBe(true);
    expect(plausibleMove(prev, { x: limit + 0.1, z: 0, vk: "basikal" }, 2000)).toBe(false);
    // Turun dari basikal ke kaki: had jenis lebih laju dipakai.
    expect(plausibleMove(prev, { x: limit - 0.1, z: 0, vk: "kaki" }, 2000)).toBe(true);
    // dt dihadkan 10 s: senyap lama tidak membenarkan lompatan seluruh bandar.
    const far = KIND_MAX_SPEED.lori * 1.5 * 10 + 2 + 1;
    expect(plausibleMove({ x: 0, z: 0, at: 0, vk: "lori" }, { x: far, z: 0, vk: "lori" }, 600_000)).toBe(false);
  });
});

describe("B — protocol: mesej pos", () => {
  it("pos sah diterima; hello lama tidak berubah", () => {
    expect(parseClientMessage(JSON.stringify(pos(10, -20, 3, "motor")))).toEqual(pos(10, -20, 3, "motor"));
    expect(parseClientMessage(JSON.stringify(hello(1)))).toEqual(hello(1));
  });

  it("pos salah bentuk atau di luar dunia ditolak", () => {
    const bad = [
      { ...pos(0, 0, 1), x: "1" },
      { ...pos(0, 0, 1), z: Number.NaN },
      { ...pos(0, 0, 1), x: WORLD_BOUNDS.maxX + 1 },
      { ...pos(0, 0, 1), z: WORLD_BOUNDS.minZ - 1 },
      { ...pos(0, 0, 1), vk: "kapal" },
      { ...pos(0, 0, 1), seq: -1 },
      { ...pos(0, 0, 1), seq: 1.5 },
      { ...pos(0, 0, 1), s: 61 },
      { ...pos(0, 0, 1), h: "utara" },
    ];
    for (const msg of bad) expect(parseClientMessage(JSON.stringify(msg)), JSON.stringify(msg)).toBeNull();
  });
});

describe("C — RoomCore.pos: geganti dalam radius minat", () => {
  it("pos pertama mesti dekat ONLINE_SPAWN; jika tidak, fix ke ONLINE_SPAWN", () => {
    const r = room(2);
    const out = r.pos("s1", pos(SPAWN_RADIUS + 5, 0, 1), 1000);
    expect(to(out, "s1")).toEqual([{ t: "fix", x: ONLINE_SPAWN.x, z: ONLINE_SPAWN.z, h: 0 }]);
    expect(to(out, "s2")).toEqual([]);
    expect(r.posOf("s1")).toBeUndefined();
  });

  it("snap dihantar kepada pemain lain yang sudah ada kedudukan dalam 150 m sahaja, bukan kepada diri", () => {
    const r = room(3);
    expect(r.pos("s2", pos(5, 0, 1), 1000)).toEqual([]); // s1 dan s3 belum ada kedudukan
    r.pos("s3", pos(-5, 0, 1), 1000);
    const out = r.pos("s1", pos(1.234, 2, 1, "motor"), 1100);
    expect(to(out, "s1")).toEqual([]);
    const snap = { t: "snap", p: [[id(1), 1.2, 2, 0, "motor", 0]] };
    expect(to(out, "s2")).toEqual([snap]);
    expect(to(out, "s3")).toEqual([snap]);

    // s3 berjalan jauh secara munasabah; selepas > 150 m, tidak lagi menerima snap s1.
    let t = 1100;
    let x = -5;
    let seq = 1;
    while (x > -(INTEREST_RADIUS + 10)) {
      t += 1000;
      x -= KIND_MAX_SPEED.kaki;
      r.pos("s3", pos(x, 0, ++seq), t);
    }
    const later = r.pos("s1", pos(1.3, 2, 2, "motor"), t + 200);
    expect(to(later, "s2")).toHaveLength(1);
    expect(to(later, "s3")).toEqual([]);
  });

  it("lompatan tidak munasabah: tiada geganti, garis dasar kekal, fix sekali sesaat", () => {
    const r = room(2);
    r.pos("s1", pos(0, 0, 1), 1000);
    r.pos("s2", pos(3, 0, 1), 1000);
    const jump = r.pos("s1", pos(140, 0, 2), 1200);
    expect(to(jump, "s2")).toEqual([]);
    expect(to(jump, "s1")).toEqual([{ t: "fix", x: 0, z: 0, h: 0 }]);
    expect(r.posOf("s1")).toMatchObject({ x: 0, z: 0 });
    expect(r.pos("s1", pos(141, 0, 3), 1200 + FIX_INTERVAL_MS - 1)).toEqual([]);
    expect(to(r.pos("s1", pos(142, 0, 4), 1200 + FIX_INTERVAL_MS), "s1")).toEqual([{ t: "fix", x: 0, z: 0, h: 0 }]);
    // Kembali munasabah dari garis dasar → diterima semula.
    expect(to(r.pos("s1", pos(1, 0, 5), 2400), "s2")).toHaveLength(1);
  });

  it("seq lama atau berulang diabaikan; soket bukan ahli diabaikan", () => {
    const r = room(2);
    r.pos("s2", pos(3, 0, 1), 1000);
    r.pos("s1", pos(0, 0, 5), 1000);
    expect(r.pos("s1", pos(1, 0, 5), 1200)).toEqual([]);
    expect(r.pos("s1", pos(1, 0, 4), 1200)).toEqual([]);
    expect(r.posOf("s1")).toMatchObject({ x: 0, seq: 5 });
    expect(r.pos("s9", pos(0, 0, 1), 1200)).toEqual([]);
  });

  it("leave dan tab diganti memadam kedudukan soket lama", () => {
    const r = room(2);
    r.pos("s1", pos(0, 0, 1), 1000);
    r.leave("s1", 2000);
    expect(r.posOf("s1")).toBeUndefined();
    r.pos("s2", pos(0, 0, 1), 1000);
    r.hello("s2b", hello(2), "hash2", 3000);
    expect(r.posOf("s2")).toBeUndefined();
    expect(r.posOf("s2b")).toBeUndefined();
  });

  it("restorePos selepas hibernasi: garis dasar dipulihkan dan pos munasabah diterima", () => {
    const r = room(2);
    r.pos("s1", pos(0, 0, 1), 1000);
    r.pos("s2", pos(3, 0, 1), 1000);
    const stored = r.posOf("s1");
    if (!stored) throw new Error("posOf s1 kosong");
    const copy = JSON.parse(JSON.stringify(stored));
    const restored = new RoomCore("ABCDEF", 0, JSON.parse(JSON.stringify(r.snapshot())));
    restored.restorePos("s1", copy);
    restored.restorePos("s2", JSON.parse(JSON.stringify(r.posOf("s2"))));
    expect(to(restored.pos("s1", pos(2, 0, 2), 2000), "s2")).toHaveLength(1);
    expect(to(restored.pos("s1", pos(100, 0, 3), 2100), "s1")).toEqual([{ t: "fix", x: 2, z: 0, h: 0 }]);
  });
});

describe("D — remote-track: interpolasi 150 ms, ekstrapolasi ≤ 300 ms, pudar", () => {
  it("pemalar", () => {
    expect([INTERP_DELAY_MS, MAX_EXTRAPOLATE_MS, FADE_AFTER_MS, REMOVE_AFTER_MS]).toEqual([150, 300, 3000, 4000]);
  });

  it("interpolasi linear di belakang masa sebenar", () => {
    const tr = createTrack();
    pushSample(tr, { x: 0, z: 0, h: 0, vk: "motor", s: 10 }, 1000);
    pushSample(tr, { x: 2, z: 4, h: 0, vk: "motor", s: 10 }, 1200);
    const s = sampleTrack(tr, 1250); // masa paparan 1100 = separuh jalan
    expect(s?.x).toBeCloseTo(1, 6);
    expect(s?.z).toBeCloseTo(2, 6);
    expect(s?.vk).toBe("motor");
    expect(s?.opacity).toBe(1);
    expect(sampleTrack(tr, 900)).toMatchObject({ x: 0, z: 0 }); // sebelum sampel pertama
  });

  it("heading melalui lengkok terpendek", () => {
    const tr = createTrack();
    pushSample(tr, { x: 0, z: 0, h: 3.0, vk: "kaki", s: 0 }, 0);
    pushSample(tr, { x: 0, z: 0, h: -3.0, vk: "kaki", s: 0 }, 200);
    const h = sampleTrack(tr, 250)?.h ?? 0;
    expect(Math.abs(Math.abs(h) - Math.PI)).toBeLessThan(0.05);
  });

  it("ekstrapolasi dihadkan 300 ms selepas sampel terakhir", () => {
    const tr = createTrack();
    pushSample(tr, { x: 0, z: 0, h: 0, vk: "motor", s: 10 }, 1000);
    pushSample(tr, { x: 2, z: 0, h: 0, vk: "motor", s: 10 }, 1200); // 10 m/s
    expect(sampleTrack(tr, 1200 + INTERP_DELAY_MS + 100)?.x).toBeCloseTo(3, 6);
    expect(sampleTrack(tr, 1200 + INTERP_DELAY_MS + 2000)?.x).toBeCloseTo(2 + 10 * 0.3, 6);
  });

  it("pudar selepas 3 s tanpa data, hilang pada 4 s", () => {
    const tr = createTrack();
    pushSample(tr, { x: 0, z: 0, h: 0, vk: "kaki", s: 0 }, 1000);
    expect(sampleTrack(tr, 1000 + FADE_AFTER_MS)?.opacity).toBe(1);
    expect(sampleTrack(tr, 1000 + 3500)?.opacity).toBeCloseTo(0.5, 6);
    expect(sampleTrack(tr, 1000 + REMOVE_AFTER_MS)).toBeNull();
  });
});

describe("E — remote-lod: ≤ 3 penuh dalam 40 m, penanda selebihnya, nama ≤ 3 terdekat", () => {
  it("pemalar", () => {
    expect([FULL_RADIUS, MAX_FULL, MAX_LABELS]).toEqual([40, 3, 3]);
  });

  it("7 pemain lain: pembahagian ikut jarak, di luar 150 m tiada", () => {
    const remotes = [
      { id: "a", x: 5, z: 0 },
      { id: "b", x: 0, z: 10 },
      { id: "c", x: 20, z: 0 },
      { id: "d", x: 30, z: 0 },
      { id: "e", x: 60, z: 0 },
      { id: "f", x: 0, z: 149 },
      { id: "g", x: 151, z: 0 },
    ];
    expect(pickLod({ x: 0, z: 0 }, remotes)).toEqual({
      full: ["a", "b", "c"],
      markers: ["d", "e", "f"],
      labels: ["a", "b", "c"],
    });
  });

  it("nama diberi kepada 3 terdekat walaupun di luar 40 m", () => {
    const remotes = [
      { id: "x", x: 100, z: 0 },
      { id: "y", x: 50, z: 0 },
      { id: "z", x: 5, z: 0 },
    ];
    expect(pickLod({ x: 0, z: 0 }, remotes)).toEqual({ full: ["z"], markers: ["y", "x"], labels: ["z", "y", "x"] });
  });
});

describe("F — dunia online: simpanan solo tidak disentuh", () => {
  // Pemain solo wujud dahulu: tanpanya `saveNow` sentiasa pulang false dan ujian lulus palsu.
  beforeEach(() => useGameStateStore.getState().createNewGame("Solo"));
  afterEach(() => {
    if (useOnlineWorld.getState().active) leaveOnlineWorld();
  });

  const backend = (): SaveBackend & { write: ReturnType<typeof vi.fn> } => ({
    read: vi.fn(async () => null),
    write: vi.fn(async () => {}),
    clear: vi.fn(async () => {}),
  });

  it("enterOnlineWorld menolak id kenderaan tidak wujud", () => {
    expect(enterOnlineWorld("tiada-kenderaan")).toBe(false);
    expect(useOnlineWorld.getState()).toMatchObject({ active: false, vehicleId: null });
  });

  it("semua kenderaan katalog boleh dipilih; kenderaan aktif = pilihan", () => {
    for (const model of VEHICLE_CATALOG) {
      expect(enterOnlineWorld(model.id), model.id).toBe(true);
      expect(useOnlineWorld.getState()).toMatchObject({ active: true, vehicleId: model.id });
      expect(useGameStateStore.getState().activeVehicleId).toBe(model.id);
      leaveOnlineWorld();
    }
  });

  it("saveNow tidak menulis semasa dunia online aktif; selepas keluar menulis semula", async () => {
    expect(enterOnlineWorld(SCOOTER_ID)).toBe(true);
    const b = backend();
    await expect(saveNow(b, 1000)).resolves.toBe(false);
    expect(b.write).not.toHaveBeenCalled();
    leaveOnlineWorld();
    await expect(saveNow(b, 2000)).resolves.toBe(true);
    expect(b.write).toHaveBeenCalledTimes(1);
  });

  it("tenaga tidak berkurang dalam dunia online (tiada amaran tenaga rendah)", () => {
    expect(enterOnlineWorld(SCOOTER_ID)).toBe(true);
    const before = JSON.stringify(useGameStateStore.getState().vehicles);
    // `drainActive` pulang true hanya apabila baru melepasi paras rendah; dalam online tidak pernah.
    expect(useGameStateStore.getState().drainActive(500_000)).toBe(false);
    expect(JSON.stringify(useGameStateStore.getState().vehicles)).toBe(before);
  });

  it("leaveOnlineWorld memulihkan keadaan solo tepat seperti sebelum masuk", () => {
    const before = JSON.stringify(useGameStateStore.getState());
    expect(useGameStateStore.getState().activeVehicleId).not.toBe("lori-kargo");
    expect(enterOnlineWorld("lori-kargo")).toBe(true);
    expect(JSON.stringify(useGameStateStore.getState())).not.toBe(before);
    leaveOnlineWorld();
    expect(useOnlineWorld.getState()).toMatchObject({ active: false, vehicleId: null });
    expect(JSON.stringify(useGameStateStore.getState())).toBe(before);
  });
});
