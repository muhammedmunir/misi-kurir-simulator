/**
 * Kontrak Pelan R6: kawasan industri, stesen dan lot pinggir bandar dalam rupa baharu. Kedudukan datang daripada data
 * dunia yang sama; laluan kenderaan, petak dok dan pam kekal lapang. Ditulis oleh perancang.
 */
import { cameraObstacles } from "@/components/3d/camera-collision";
import { destinationHouses } from "@/components/3d/kenney-building-model";
import { lotObstacles, neighbourhoods } from "@/components/3d/neighbourhood";
import { binaBangunan } from "@/components/3d/realistik/bangunan/jenis";
import { perabotLapangan } from "@/components/3d/realistik/bangunan/lapangan";
import { susunBangunan } from "@/components/3d/realistik/bangunan/susun-bangunan";
import { perabotIndustri, susunIndustri } from "@/components/3d/realistik/bangunan/susun-industri";
import { lapangan } from "@/components/3d/realistik/peta-tanah";
import { stationColliders } from "@/components/3d/station-colliders";
import { type Rect, resolveCircle } from "@/components/3d/world-collision";
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import { FACTORY_BODY, INDUSTRIAL_ACCESS_Z, INDUSTRIAL_AREA, INDUSTRIAL_ZONES } from "@/world/industrial";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";

const semua = susunIndustri();
const susunan = [...new Map(semua.map((b) => [b.kunci, b])).values()];
const perabot: Rect[] = [...perabotIndustri(), ...lapangan().flatMap(perabotLapangan)];
const jenis = (j: string) => semua.filter((b) => b.resipi.jenis === j);

/** Bucu setinggi badan orang di luar kotak setempat. */
function terkeluar(g: BufferGeometry, x: [number, number], z: [number, number]) {
  const p = g.attributes.position;
  let jauh = 0;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < 0.25 || p.getY(i) > 2.2) continue;
    jauh = Math.max(jauh, x[0] - p.getX(i), p.getX(i) - x[1], z[0] - p.getZ(i), p.getZ(i) - z[1]);
  }
  return jauh;
}

describe("susunan mengikut data dunia", () => {
  it("setiap kilang, alamat industri, stesen dan lot dilukis", () => {
    expect(jenis("kilang")).toHaveLength(INDUSTRIAL_ZONES.length);
    expect(jenis("pusat")).toHaveLength(destinationHouses().filter((a) => a.kind === "industri").length);
    expect(jenis("lot")).toHaveLength(neighbourhoods.length);
    const tapak = jenis("stesen").filter((b) => b.resipi.jenis === "stesen" && !b.resipi.bahagian.startsWith("k"));
    expect(tapak).toHaveLength(FUEL_STATIONS.length + CHARGE_STATIONS.length);
  });

  it("indeks pelutsinaran unik, dan kilang menunjuk kepada kotaknya sendiri", () => {
    const kod = [...susunBangunan(), ...semua].map((b) => b.halangan);
    expect(new Set(kod).size).toBe(kod.length);
    const kotak = cameraObstacles();
    for (const b of semua.filter((k) => k.halangan >= 0)) {
      const k = kotak[b.halangan];
      expect((k.minX + k.maxX) / 2).toBeCloseTo(b.x, 5);
      expect((k.minZ + k.maxZ) / 2).toBeCloseTo(b.z, 5);
      expect(k.maxY).toBeCloseTo(b.saiz.h, 5);
    }
  });

  it("tiga kilang berbeza bentuk dan bernama seperti zonnya", () => {
    expect(new Set(jenis("kilang").map((b) => b.kunci)).size).toBe(3);
    expect(jenis("kilang").map((b) => b.nama[0])).toEqual(INDUSTRIAL_ZONES.map((z) => z.name.toUpperCase()));
  });
});

describe("geometri", () => {
  it.each(susunan.map((b) => [b.kunci, b] as const))("%s", (_, { resipi, saiz, benih }) => {
    for (const dekat of [true, false]) {
      const { geometri } = binaBangunan(resipi, saiz, benih, dekat);
      expect((geometri.attributes.position.array as Float32Array).every(Number.isFinite)).toBe(true);
      expect((geometri.index?.count ?? 0) / 3).toBeLessThan(dekat ? 24000 : 6000);
      expect(geometri.boundingBox?.min.y).toBeGreaterThanOrEqual(-0.35);
    }
  });

  it("badan kilang kekal pada kotak pelanggaran; hanya halaman hadapan terkeluar", () => {
    const { width: w, depth: d } = FACTORY_BODY;
    for (const { resipi, saiz, benih } of jenis("kilang")) {
      const g = binaBangunan(resipi, saiz, benih, true).geometri;
      expect(terkeluar(g, [-w / 2 - 0.8, w / 2 + 0.8], [-d / 2 - 0.3, 100])).toBeLessThanOrEqual(0);
    }
  });

  it("dinding gerai, kedai dan surau berdiri pada kotak lotnya", () => {
    const kotak = lotObstacles().buildings;
    let bilangan = 0;
    for (const b of jenis("lot")) {
      const k = kotak.find((q) => Math.abs((q.minX + q.maxX) / 2 - b.x) < 1 && Math.abs(q.minZ + 3 - b.z) < 1);
      if (!k) continue;
      bilangan++;
      const p = binaBangunan(b.resipi, b.saiz, b.benih, true).geometri.attributes.position;
      let [belakang, kiri] = [0, 0];
      for (let i = 0; i < p.count; i++) {
        // Pagar di belakang lot dan perabot di hadapan tidak dikira sebagai dinding.
        if (p.getY(i) < 0.3 || p.getY(i) > 2 || p.getZ(i) < -8 || p.getZ(i) > 0) continue;
        belakang = Math.min(belakang, p.getZ(i));
        if (p.getZ(i) < -0.6) kiri = Math.min(kiri, p.getX(i));
      }
      // Bidai dan ambang boleh menonjol kurang daripada jejari badan kurir (0.35 m).
      expect(Math.abs(belakang - (k.minZ - b.z)), b.nama[0]).toBeLessThan(0.35);
      expect(Math.abs(kiri - (k.minX - b.x)), b.nama[0]).toBeLessThan(0.35);
    }
    expect(bilangan).toBe(kotak.length);
  });
});

describe("laluan kekal lapang", () => {
  it("petak lori di dok, titik interaksi dan semua zon alamat bebas daripada perabot", () => {
    for (const { parking, position } of INDUSTRIAL_ZONES) {
      if (parking)
        for (const s of [-1, 0, 1])
          expect(resolveCircle({ x: parking.x + s * 3.8, z: parking.z }, 1.2, perabot).hit).toBe(false);
      expect(resolveCircle(position, 1.2, perabot).hit).toBe(false);
      expect(resolveCircle({ x: position.x + 6, z: position.z + 2 }, 0.35, perabot).hit).toBe(false);
    }
    for (const { position } of DELIVERY_ZONES) expect(resolveCircle(position, 0.7, perabot).hit).toBe(false);
  });

  it("jalan industri dan setiap stesen tidak disentuh", () => {
    for (const z of INDUSTRIAL_ACCESS_Z)
      for (let x = 170; x < 291; x += 2)
        for (const s of [-1, 0, 1]) expect(resolveCircle({ x, z: z + s * 6.5 }, 1.2, perabot).hit).toBe(false);
    for (const { position: p } of [...FUEL_STATIONS, ...CHARGE_STATIONS])
      for (const r of perabot)
        expect(Math.abs((r.minX + r.maxX) / 2 - p.x) > 9 || Math.abs((r.minZ + r.maxZ) / 2 - p.z) > 9).toBe(true);
    expect(stationColliders()).toHaveLength(FUEL_STATIONS.length);
  });

  it("perabot industri berada dalam pagar", () => {
    const { minX, maxX, minZ, maxZ } = INDUSTRIAL_AREA;
    for (const r of perabotIndustri().filter((k) => k.minX > 170)) {
      expect(r.minX).toBeGreaterThan(minX);
      expect(r.maxX).toBeLessThan(maxX);
      expect(r.minZ).toBeGreaterThan(minZ);
      expect(r.maxZ).toBeLessThan(maxZ);
    }
  });
});
