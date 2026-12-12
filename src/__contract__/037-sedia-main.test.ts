/// <reference types="vite/client" />
/**
 * Kontrak Pelan 037 — sedia dimainkan: jalan lingkar dan sempadan dunia, pam minyak didahulukan,
 * URL aset ikut `BASE_URL` (GitHub Pages), dan teks paparan dalam Bahasa Melayu Malaysia.
 * Ditulis oleh perancang (2026-12-05). C9 TIDAK boleh menyunting fail ini.
 */
import { getWorldState, restoreWorld } from "@/components/3d/PlayerController";
import { ROAD_LINES, WORLD_RING, roadTiles, streetLamps } from "@/components/3d/road-tiles";
import {
  MOTOR_RADIUS,
  PLAYER_RADIUS,
  type Rect,
  resolveCircle,
  worldBoundary,
  worldColliders,
} from "@/components/3d/world-collision";
import { assetUrl } from "@/lib/asset-url";
import { getActionButton } from "@/lib/interact-button";
import { generateNPCTraffic, updateNPCTraffic } from "@/lib/npc-traffic";
import mainSrc from "@/main.tsx?raw";
import { FUEL_STATIONS, pumpFor } from "@/vehicles/fuel-stations";
import { describe, expect, it } from "vitest";
import indexHtml from "/index.html?raw";
import manifestRaw from "/public/manifest.json?raw";
import viteConfigSrc from "/vite.config.ts?raw";
import { playerSrc } from "./player-source";

const ROAD_HALF = 6;
/** Tepi luar jalan lingkar. */
const RING_OUTER = 160 + ROAD_HALF;

describe("A — jalan lingkar ±160", () => {
  const tiles = roadTiles();
  const cross = tiles.filter((t) => t.kind === "cross");
  const RING = [-WORLD_RING, WORLD_RING];

  it("WORLD_RING = 160; jalan grid tidak berubah", () => {
    expect(WORLD_RING).toBe(160);
    expect([...ROAD_LINES]).toEqual([-120, -80, -40, 0, 40, 80, 120]);
  });

  it("simpang: 49 grid + 28 simpang T di lingkar + 4 penjuru = 81 jubin 12×12", () => {
    expect(cross).toHaveLength(81);
    for (const r of RING) {
      for (const line of ROAD_LINES) {
        expect(cross).toContainEqual(expect.objectContaining({ x: line, z: r, w: 12, len: 12 }));
        expect(cross).toContainEqual(expect.objectContaining({ x: r, z: line, w: 12, len: 12 }));
      }
      for (const r2 of RING) expect(cross).toContainEqual(expect.objectContaining({ x: r, z: r2 }));
    }
  });

  it("tiada jubin di luar lingkar", () => {
    for (const t of tiles) {
      const halfX = (t.axis === "z" ? t.w : t.len) / 2;
      const halfZ = (t.axis === "z" ? t.len : t.w) / 2;
      expect(Math.abs(t.x) + halfX, `jubin ${t.kind} (${t.x}, ${t.z})`).toBeLessThanOrEqual(RING_OUTER + 1e-9);
      expect(Math.abs(t.z) + halfZ, `jubin ${t.kind} (${t.x}, ${t.z})`).toBeLessThanOrEqual(RING_OUTER + 1e-9);
    }
  });

  it("setiap jalan grid dan setiap sisi lingkar ditutup dari −160 hingga 160 tanpa jurang atau tindihan", () => {
    const lines = [...ROAD_LINES, ...RING];
    for (const line of lines) {
      for (const axis of ["x", "z"] as const) {
        const along = (t: (typeof tiles)[number]) => (axis === "z" ? t.z : t.x);
        const on = (t: (typeof tiles)[number]) => (axis === "z" ? t.x : t.z) === line;
        const straight = tiles.filter((t) => t.kind === "straight" && t.axis === axis && on(t));
        const crosses = cross.filter(on);
        expect(crosses, `simpang pada garis ${axis}=${line}`).toHaveLength(lines.length);
        const spans = [
          ...straight.map((t) => [along(t) - t.len / 2, along(t) + t.len / 2]),
          ...crosses.map((t) => [along(t) - 6, along(t) + 6]),
        ].sort((a, b) => a[0] - b[0]);
        expect(spans[0][0]).toBeCloseTo(-RING_OUTER, 6);
        expect(spans[spans.length - 1][1]).toBeCloseTo(RING_OUTER, 6);
        for (let i = 1; i < spans.length; i++)
          expect(spans[i][0], `jurang pada ${axis}=${line}`).toBeCloseTo(spans[i - 1][1], 6);
        for (const t of straight) expect(t.len).toBeGreaterThan(8);
      }
    }
  });

  it("lampu jalan tidak keluar dari lingkar", () => {
    for (const l of streetLamps()) {
      expect(Math.abs(l.x)).toBeLessThanOrEqual(RING_OUTER);
      expect(Math.abs(l.z)).toBeLessThanOrEqual(RING_OUTER);
    }
  });

  it("stesen minyak Pelan 036 berada di dalam lingkar", () => {
    for (const s of FUEL_STATIONS) {
      expect(Math.abs(s.position.x) + s.radius).toBeLessThan(WORLD_RING - ROAD_HALF);
      expect(Math.abs(s.position.z) + s.radius).toBeLessThan(WORLD_RING - ROAD_HALF);
    }
  });
});

describe("A — sempadan dunia", () => {
  const boundary = worldBoundary();
  const all = worldColliders();

  it("kotak pejal barat, utara dan selatan: muka dalam 3 m di luar tepi jalan lingkar (|169|), tebal ≥ 20 m, menutup penjuru", () => {
    // Pindaan perancang 2026-12-11 (Pelan 043): sisi timur dibuka ke kawasan industri, jadi
    // bilangan kotak tidak lagi 4. Tiga sisi lain kekal seperti Pelan 037; sisi timur diuji
    // melalui tingkah laku (pemanduan di bawah dan kontrak 043).
    const inner = (b: Rect) => Math.min(...[b.minX, b.maxX, b.minZ, b.maxZ].map((v) => Math.abs(v)));
    const west = boundary.filter((b) => b.maxX <= -(RING_OUTER + 3) + 1e-6);
    const north = boundary.filter((b) => b.minZ >= RING_OUTER + 3 - 1e-6 && b.minX < 0);
    const south = boundary.filter((b) => b.maxZ <= -(RING_OUTER + 3) + 1e-6 && b.minX < 0);
    expect(west).toHaveLength(1);
    expect(north).toHaveLength(1);
    expect(south).toHaveLength(1);
    for (const b of [...west, ...north, ...south]) {
      expect(inner(b)).toBeCloseTo(RING_OUTER + 3, 6);
      expect(Math.min(b.maxX - b.minX, b.maxZ - b.minZ)).toBeGreaterThanOrEqual(20);
      // Cukup panjang untuk menutup penjuru (169 + 20 di setiap hujung).
      expect(Math.max(b.maxX - b.minX, b.maxZ - b.minZ)).toBeGreaterThanOrEqual(2 * (RING_OUTER + 3 + 20));
    }
    for (const b of boundary) expect(all).toContainEqual(b);
  });

  /** Gerak lurus dengan langkah tetap; kembalikan kedudukan akhir. */
  function drive(
    start: { x: number; z: number },
    dir: { x: number; z: number },
    speed: number,
    fps: number,
    r: number,
  ) {
    let p = { ...start };
    const step = speed / fps;
    for (let i = 0; i < fps * 6; i++) {
      p = resolveCircle({ x: p.x + dir.x * step, z: p.z + dir.z * step }, r, all);
    }
    return p;
  }

  it("motor (40 m/s) dan pemain (8 m/s) tidak melepasi sempadan pada 30 dan 144 fps, termasuk di penjuru", () => {
    const lim = RING_OUTER + 3;
    const dirs = [
      { x: 0, z: 1 },
      { x: 0, z: -1 },
      { x: 1, z: 0 },
      { x: -1, z: 0 },
      { x: Math.SQRT1_2, z: Math.SQRT1_2 },
      { x: -Math.SQRT1_2, z: -Math.SQRT1_2 },
    ];
    for (const fps of [30, 144]) {
      for (const d of dirs) {
        // Bermula di atas jalan lingkar supaya laluan bebas daripada bangunan.
        const start = { x: d.x === 0 ? 0 : Math.sign(d.x) * 160, z: d.z === 0 ? 0 : Math.sign(d.z) * 160 };
        for (const [speed, r] of [
          [40, MOTOR_RADIUS],
          [8, PLAYER_RADIUS],
        ] as const) {
          const p = drive(start, d, speed, fps, r);
          expect(Math.abs(p.x), `fps ${fps} arah (${d.x}, ${d.z})`).toBeLessThanOrEqual(lim - r + 1e-6);
          expect(Math.abs(p.z), `fps ${fps} arah (${d.x}, ${d.z})`).toBeLessThanOrEqual(lim - r + 1e-6);
        }
      }
    }
  });

  it("titik jauh di luar dunia ditolak masuk, bukan keluar", () => {
    for (const p of [
      { x: 0, z: 175 },
      { x: -178, z: 30 },
      { x: 172, z: -172 },
    ]) {
      const out = resolveCircle(p, MOTOR_RADIUS, all);
      expect(Math.abs(out.x)).toBeLessThanOrEqual(RING_OUTER + 3);
      expect(Math.abs(out.z)).toBeLessThanOrEqual(RING_OUTER + 3);
    }
  });

  it("seluruh jalan lingkar (tengah dan kedua-dua lorong) bebas halangan", () => {
    for (const off of [-3, 0, 3]) {
      for (let s = -160; s <= 160; s += 2) {
        for (const p of [
          { x: s, z: 160 + off },
          { x: s, z: -160 + off },
          { x: 160 + off, z: s },
          { x: -160 + off, z: s },
        ]) {
          expect(resolveCircle(p, MOTOR_RADIUS, all).hit, `(${p.x}, ${p.z})`).toBe(false);
        }
      }
    }
  });

  it("simpanan lama dengan kedudukan di luar sempadan dimuat masuk ke dalam dunia", () => {
    // Pindaan perancang 2026-12-11 (Pelan 043): (195, −10) kini dalam kawasan industri (sah);
    // titik timur yang benar-benar di luar dunia ialah utara kawasan industri.
    restoreWorld({ pos: { x: 195, z: 120 }, onFoot: true, motor: { x: -10, z: 190, heading: 0 } });
    const w = getWorldState();
    for (const v of [w.pos.x, w.pos.z, w.motor.x, w.motor.z]) expect(Math.abs(v)).toBeLessThanOrEqual(RING_OUTER);
    restoreWorld({ pos: { x: 12, z: -30 }, onFoot: true, motor: { x: 14, z: -30, heading: 1 } });
    expect(getWorldState().pos).toEqual({ x: 12, z: -30 });
  });

  it("trafik NPC kekal dalam lingkar selepas langkah besar", () => {
    let seed = 7;
    const rng = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    let cars = generateNPCTraffic(20, rng);
    for (let i = 0; i < 40; i++) cars = updateNPCTraffic(cars, 2);
    for (const v of cars) {
      expect(Math.abs(v.position.x)).toBeLessThanOrEqual(RING_OUTER);
      expect(Math.abs(v.position.z)).toBeLessThanOrEqual(RING_OUTER);
    }
  });
});

describe("Pindahan 036 — pam didahulukan bila motor diletak di pulau pam", () => {
  const pump = FUEL_STATIONS[0].position;
  const idle = { label: "—", enabled: false };

  it("pumpFor: di pulau pam + kenderaan bertenaga belum penuh → stesen; penuh, basikal atau jauh dari pam → tiada", () => {
    expect(pumpFor(pump, { full: false, human: false })).toBe(FUEL_STATIONS[0]);
    expect(pumpFor({ x: pump.x + 1.5, z: pump.z }, { full: false, human: false })).toBe(FUEL_STATIONS[0]);
    expect(pumpFor(pump, { full: true, human: false })).toBeUndefined();
    expect(pumpFor(pump, { full: false, human: true })).toBeUndefined();
    expect(pumpFor({ x: pump.x + 5, z: pump.z }, { full: false, human: false })).toBeUndefined();
  });

  it("butang: di pam walaupun dekat motor → ISI MINYAK / CAS; barang di tangan dan ambil parsel kekal didahulukan", () => {
    const ctx = { onFoot: true, nearMotor: true, speed: 0, atPump: true };
    expect(getActionButton(idle, ctx).label).toBe("ISI MINYAK / CAS");
    expect(getActionButton(idle, { ...ctx, carrying: true }).label).toBe("LETAK DALAM MOTOR");
    expect(getActionButton(idle, { ...ctx, canTake: true }).label).toBe("AMBIL PARSEL");
    expect(getActionButton(idle, { ...ctx, atPump: false }).label).toBe("NAIK MOTOR");
  });

  it("PlayerController memakai pumpFor; pam tidak lagi diketepikan bila boleh naik motor", () => {
    expect(playerSrc).toMatch(/pumpFor\(/);
    expect(playerSrc).not.toMatch(/!canMount\([^)]*\)\s*\?\s*stationAtPump/);
  });
});

/** Fail sumber produksi (bukan ujian, kontrak atau alat dev). */
const SOURCES = Object.entries(
  import.meta.glob("/src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }) as Record<string, string>,
).filter(([f]) => !/\.test\.tsx?$|\/__contract__\/|\/src\/dev\/|\.d\.ts$/.test(f));

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
}

describe("D — URL aset ikut BASE_URL", () => {
  it("assetUrl memetakan laluan akar kepada BASE_URL", () => {
    const base = import.meta.env.BASE_URL;
    expect(assetUrl("/models/scooter/delivery-scooter.glb")).toBe(`${base}models/scooter/delivery-scooter.glb`);
    expect(assetUrl("models/a.glb")).toBe(`${base}models/a.glb`);
  });

  it("setiap useGLTF / useGLTF.preload / fetch dalam src melalui assetUrl", () => {
    const bad: string[] = [];
    for (const [file, raw] of SOURCES) {
      const src = stripComments(raw);
      for (const m of src.matchAll(/\b(useGLTF(?:\.preload)?|useTexture|fetch)\(\s*/g)) {
        const rest = src.slice((m.index ?? 0) + m[0].length);
        // Pelan 047a: panggilan ke pelayan online (URL mutlak VITE_ONLINE_URL) melalui onlineEndpoint(), bukan aset.
        if (!/^(assetUrl\(|onlineEndpoint\(|[\w.]+\.map\(assetUrl\))/.test(rest))
          bad.push(`${file}: ${m[0]}${rest.slice(0, 40)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("index.html dan manifest tidak memakai laluan akar mutlak (selain skrip dev /src/main.tsx)", () => {
    const hrefs = [...indexHtml.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
    for (const h of hrefs) if (!/^https?:/.test(h) && h !== "/src/main.tsx") expect(h).not.toMatch(/^\//);
    const manifest = JSON.parse(manifestRaw) as { start_url: string; scope: string; icons: { src: string }[] };
    for (const v of [manifest.start_url, manifest.scope, ...manifest.icons.map((i) => i.src)]) {
      expect(v).not.toMatch(/^\//);
    }
  });

  it("vite.config: base daripada pemboleh ubah persekitaran; API ujian hanya dalam dev", () => {
    expect(viteConfigSrc).toMatch(/base:\s*process\.env\.\w+/);
    expect(mainSrc).toMatch(/if \(import\.meta\.env\.DEV\) \{\s*import\("\.\/dev\/test-api"\)/);
  });
});

describe("C — teks paparan dalam Bahasa Melayu Malaysia", () => {
  /** Perkataan glosari Indonesia yang tidak boleh muncul dalam teks paparan. */
  const BANNED =
    /\b(paket|kurir|sortir|titip|titipan|berangkat|uang|mobil|truk|bensin|bbm|pengaturan|kamu|silakan|rupiah|matic)\b|\bRp\b/i;
  /** Jenama kekal. */
  const BRAND = /Misi Kurir( Simulator)?/gi;
  /** Pengecam (id simpanan, nama objek) dan laluan import — tidak ditukar. */
  const ID_LIKE = /^[a-z0-9][a-z0-9-]*$|^[@.~]?[\w@./-]*\/[\w@./-]*$/;

  function displayStrings(file: string, src: string): string[] {
    const code = stripComments(src);
    const out: string[] = [];
    for (const m of code.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)) {
      out.push(m[1] ?? m[2] ?? m[3] ?? "");
    }
    // Teks JSX (hanya .tsx); buang padanan yang sebenarnya kod (generik, anak panah, perbandingan).
    if (file.endsWith(".tsx")) {
      for (const m of code.matchAll(/>([^<>{}]+)</g)) if (!/[=;()&|?"'`]/.test(m[1])) out.push(m[1].trim());
    }
    return out.filter((s) => s && !ID_LIKE.test(s));
  }

  function offending(name: string, src: string): string[] {
    return displayStrings(name, src)
      .map((s) => s.replace(BRAND, ""))
      .filter((s) => BANNED.test(s))
      .map((s) => `${name}: ${s.slice(0, 80)}`);
  }

  it("src (kecuali ujian dan alat dev) tiada perkataan glosari Indonesia dalam rentetan atau teks JSX", () => {
    expect(SOURCES.flatMap(([f, src]) => offending(f, src))).toEqual([]);
  });

  it("index.html dan manifest PWA dalam BM (lang ms, tiada 'Indonesia' atau perkataan glosari)", () => {
    expect(indexHtml).toMatch(/<html lang="ms">/);
    const meta = [...indexHtml.matchAll(/content="([^"]+)"|<title>([^<]+)<\/title>/g)].map((m) => m[1] ?? m[2]);
    const manifest = JSON.parse(manifestRaw) as { lang: string; description: string; name: string };
    expect(manifest.lang).toBe("ms");
    for (const s of [...meta, manifest.description, manifest.name]) {
      expect(s.replace(BRAND, "")).not.toMatch(BANNED);
      expect(s).not.toMatch(/Indonesia/);
    }
  });
});
