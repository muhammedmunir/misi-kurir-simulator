/**
 * Pelan 053 E: had geometri stesen (dalam lot, ruang parkir kosong, bilangan
 * segi tiga dan mesh) diuji tanpa pelayar.
 */
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { type BufferGeometry, Color, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { buildStation } from "./ChargeStationMeshes";
import { buildFuelStation } from "./FuelStationMeshes";
import {
  LAMP_NIGHT_EMISSIVE,
  SIGN_DAY_EMISSIVE,
  segmentIntersectsBox,
  shopBox,
  stationEmissive,
} from "./station-geometry";

type Bounds = { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number; blocked: number };

/** Ukur sempadan geometri selepas putaran Y; kira bucu dalam ruang parkir tengah. */
function measure(geometries: BufferGeometry[], rotationY = 0) {
  const bounds: Bounds = {
    minX: Number.POSITIVE_INFINITY,
    maxX: Number.NEGATIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
    maxY: Number.NEGATIVE_INFINITY,
    minZ: Number.POSITIVE_INFINITY,
    maxZ: Number.NEGATIVE_INFINITY,
    blocked: 0,
  };
  let triangles = 0;
  let meshes = 0;
  const v = new Vector3();
  const cos = Math.cos(rotationY);
  const sin = Math.sin(rotationY);
  for (const geometry of geometries) {
    const position = geometry.getAttribute("position");
    if (!position || position.count === 0) continue;
    meshes++;
    triangles += (geometry.index?.count ?? position.count) / 3;
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i);
      // Putaran Y: x' = x cos + z sin, z' = −x sin + z cos.
      const x = v.x * cos + v.z * sin;
      const z = -v.x * sin + v.z * cos;
      bounds.minX = Math.min(bounds.minX, x);
      bounds.maxX = Math.max(bounds.maxX, x);
      bounds.minY = Math.min(bounds.minY, v.y);
      bounds.maxY = Math.max(bounds.maxY, v.y);
      bounds.minZ = Math.min(bounds.minZ, z);
      bounds.maxZ = Math.max(bounds.maxZ, z);
      if (Math.abs(x) < 1.2 && Math.abs(z) < 1.2 && v.y > 0.12 && v.y < 2.6) bounds.blocked++;
    }
  }
  return { bounds, triangles, meshes };
}

/** Geometri dalam hasil build; abaikan nilai bukan geometri seperti rotationY. */
function geometriesOf(built: Record<string, unknown>): BufferGeometry[] {
  return Object.values(built).filter((v): v is BufferGeometry => v instanceof Object && "isBufferGeometry" in v);
}

function palette(geometry: BufferGeometry) {
  const attr = geometry.getAttribute("color");
  const color = new Color();
  const set = new Set<string>();
  for (let i = 0; i < attr.count; i++) {
    set.add(color.setRGB(attr.getX(i), attr.getY(i), attr.getZ(i)).getHexString());
  }
  return set;
}

describe("053 geometri stesen minyak", () => {
  it("berada dalam tapak, ruang parkir kosong dan dalam had mesh/segi tiga", () => {
    const { solid, glass, glow, shop } = buildFuelStation();
    try {
      const { bounds, triangles, meshes } = measure([solid, glass, glow, shop]);
      expect(meshes).toBeLessThanOrEqual(4);
      expect(triangles).toBeGreaterThanOrEqual(1200);
      expect(triangles).toBeLessThanOrEqual(6000);
      expect(bounds.maxY).toBeGreaterThanOrEqual(4.2);
      expect(bounds.blocked).toBe(0);
      // Tapak 14 × 12 m (x ±7, z ±6); papan tanda di x ≈ −7.2 dan kedai hingga z ≈ −11.2.
      expect(bounds.minX).toBeGreaterThanOrEqual(-7.5);
      expect(bounds.maxX).toBeLessThanOrEqual(7.5);
      expect(bounds.minZ).toBeGreaterThanOrEqual(-11.3);
      expect(bounds.maxZ).toBeLessThanOrEqual(6.2);
    } finally {
      solid.dispose();
      glass.dispose();
      glow.dispose();
      shop.dispose();
    }
  });
});

describe("053 persilangan segmen dengan kotak kedai", () => {
  const box = { minX: -4.3, maxX: 4.3, minY: -0.3, maxY: 3.9, minZ: -11.3, maxZ: -6.7 };

  it("mengesan segmen yang menembusi kotak, termasuk dari atas bumbung", () => {
    // Kamera di belakang kedai (z < −11.3), kepala pemain di hadapan (z > −6.7).
    expect(segmentIntersectsBox({ x: 0, y: 5, z: -15 }, { x: 0, y: 2, z: -5 }, box)).toBe(true);
    // Kamera di atas kedai, kepala pemain di depan pintu.
    expect(segmentIntersectsBox({ x: 0, y: 5, z: -9 }, { x: 0, y: 1, z: -6 }, box)).toBe(true);
    // Kamera di dalam kotak (bermula di dalam).
    expect(segmentIntersectsBox({ x: 1, y: 1, z: -9 }, { x: 1, y: 1, z: 0 }, box)).toBe(true);
  });

  it("menolak segmen di luar kotak atau di sisi yang tidak memintasnya", () => {
    // Segmen selari di hadapan kedai.
    expect(segmentIntersectsBox({ x: 0, y: 5, z: -5 }, { x: 0, y: 1, z: 0 }, box)).toBe(false);
    // Segmen dari belakang kedai ke sisi kotak pada x > 4.3.
    expect(segmentIntersectsBox({ x: 10, y: 5, z: -15 }, { x: 5, y: 1, z: -5 }, box)).toBe(false);
    // Segmen tepat di atas bumbung yang dikembangkan.
    expect(segmentIntersectsBox({ x: 0, y: 4, z: -15 }, { x: 0, y: 4, z: -5 }, box)).toBe(false);
  });

  it("menerima hujung atau titik tepat pada satah kotak", () => {
    expect(segmentIntersectsBox({ x: 0, y: 2, z: -12 }, { x: 0, y: 2, z: -11.3 }, box)).toBe(true);
    expect(segmentIntersectsBox({ x: 0, y: 2, z: -11 }, { x: 0, y: 2, z: -11 }, box)).toBe(true);
    expect(segmentIntersectsBox({ x: 0, y: 2, z: -12 }, { x: 0, y: 2, z: -12 }, box)).toBe(false);
  });

  it("shopBox(0.3) mengembangkan kotak kedai 0.3 m pada semua sisi", () => {
    expect(shopBox(0.3)).toEqual(box);
    expect(shopBox()).toEqual({ minX: -4, maxX: 4, minY: 0, maxY: 3.6, minZ: -11, maxZ: -7 });
  });
});

describe("053 G3 papan tanda dan lampu malam", () => {
  it("papan tanda kekal emissive ≥ 0.35 waktu siang; lampu/lantai padam waktu siang dan terang waktu malam", () => {
    expect(SIGN_DAY_EMISSIVE).toBe(0.35);
    expect(stationEmissive(0, true)).toBe(SIGN_DAY_EMISSIVE);
    expect(stationEmissive(0, true)).toBeGreaterThanOrEqual(0.35);
    expect(stationEmissive(1, true)).toBe(LAMP_NIGHT_EMISSIVE);
    expect(stationEmissive(0, false)).toBe(0);
    expect(stationEmissive(1, false)).toBe(LAMP_NIGHT_EMISSIVE);
    // Monoton: pudar lampu 0 → 1 menaikkan kedua-dua bahan.
    expect(stationEmissive(0.5, true)).toBeGreaterThan(stationEmissive(0, true));
    expect(stationEmissive(0.5, false)).toBeGreaterThan(0);
  });

  it("mesh tanda/lampu mempunyai dua kumpulan bahan (0 lampu/lantai, 1 papan tanda) dan lantai bercahaya", () => {
    const stations = [buildFuelStation(), ...CHARGE_STATIONS.map((s) => buildStation(s))];
    for (const built of stations) {
      try {
        const { glow } = built;
        const indices = new Set((glow.groups ?? []).map((g) => g.materialIndex));
        expect(indices).toEqual(new Set([0, 1]));
        // Satu kumpulan papan tanda (bahan 1), satu atau lebih kumpulan lampu/lantai (bahan 0).
        expect((glow.groups ?? []).some((g) => g.materialIndex === 1 && g.count > 0)).toBe(true);
        expect((glow.groups ?? []).filter((g) => g.materialIndex === 0).every((g) => g.count > 0)).toBe(true);
        // Bahan 0 mengandungi panel lampu + lantai bercahaya (lebih banyak segi tiga daripada papan tanda).
        const lampTris = (glow.groups ?? []).filter((g) => g.materialIndex === 0).reduce((n, g) => n + g.count / 3, 0);
        const signTris = (glow.groups ?? []).filter((g) => g.materialIndex === 1).reduce((n, g) => n + g.count / 3, 0);
        expect(lampTris).toBeGreaterThan(signTris);
      } finally {
        for (const g of geometriesOf(built)) g.dispose();
      }
    }
  });

  it("tiang papan tanda berhenti di bawah muka papan (tiada bucu tiang di dalam julat tinggi papan)", () => {
    // Stesen minyak: papan harga di (−6, y 4.3 ± 0.75, z 4.6); tiang logam berhenti ≤ 3.5.
    const fuel = buildFuelStation();
    try {
      const check = (
        solid: BufferGeometry,
        x: number,
        halfW: number,
        zBottom: number,
        zTop: number,
        yLo: number,
        yHi: number,
      ) => {
        const pos = solid.getAttribute("position");
        let inside = 0;
        for (let i = 0; i < pos.count; i++) {
          const px = pos.getX(i);
          const py = pos.getY(i);
          const pz = pos.getZ(i);
          if (Math.abs(px - x) < halfW && pz > zBottom && pz < zTop && py > yLo && py < yHi) inside++;
        }
        return inside;
      };
      // Tiang harga: radius ≤ 0.12 di x −6, z 4.6; julat papan y 3.55–5.05, z 4.52–4.68.
      expect(check(fuel.solid, -6, 0.13, 4.5, 4.7, 3.55, 5.1)).toBe(0);
    } finally {
      for (const g of Object.values(fuel)) if (g && typeof g.dispose === "function") g.dispose();
    }
    for (const station of CHARGE_STATIONS) {
      const built = buildStation(station);
      try {
        const pos = built.solid.getAttribute("position");
        // Cari bucu silinder tiang papan dalam lajur sempit (x ±0.13 di sekitar tiang) dalam julat tinggi papan.
        // Papan cas: (2.6, 4.15 ± 0.46, 4.4); papan tukar: (3.4, 4.32 ± 0.51, 3.2).
        const sx = station.kind === "cas" ? 2.6 : 3.4;
        const sz = station.kind === "cas" ? 4.4 : 3.2;
        const yLo = station.kind === "cas" ? 3.69 : 3.81;
        const yHi = station.kind === "cas" ? 4.62 : 4.84;
        let inside = 0;
        for (let i = 0; i < pos.count; i++) {
          const px = pos.getX(i);
          const py = pos.getY(i);
          const pz = pos.getZ(i);
          if (Math.abs(px - sx) < 0.13 && Math.abs(pz - sz) < 0.13 && py > yLo && py < yHi) inside++;
        }
        expect(inside, `${station.id}: tiada tiang di dalam papan`).toBe(0);
      } finally {
        for (const g of geometriesOf(built)) g.dispose();
      }
    }
  });
});

describe("053 geometri stesen cas dan tukar", () => {
  for (const station of CHARGE_STATIONS) {
    it(`${station.id}: dalam lot ${station.halfX * 2} × ${station.halfZ * 2} m, ruang parkir kosong, aksen hijau kebiruan`, () => {
      const { rotationY, solid, glass, glow } = buildStation(station);
      try {
        const { bounds, triangles, meshes } = measure([solid, glass, glow], rotationY);
        expect(meshes).toBeGreaterThanOrEqual(1);
        expect(meshes).toBeLessThanOrEqual(3);
        expect(triangles).toBeGreaterThanOrEqual(1200);
        expect(triangles).toBeLessThanOrEqual(6000);
        // Kanopi ≥ 4.2 m tetapi tidak menjulang seperti menara.
        expect(bounds.maxY).toBeGreaterThanOrEqual(4.2);
        expect(bounds.maxY).toBeLessThanOrEqual(6);
        expect(bounds.blocked).toBe(0);
        // Toleransi 1e-6: putaran π menghasilkan ralat terapung kecil.
        expect(bounds.minX).toBeGreaterThanOrEqual(-station.halfX - 1e-6);
        expect(bounds.maxX).toBeLessThanOrEqual(station.halfX + 1e-6);
        expect(bounds.minZ).toBeGreaterThanOrEqual(-station.halfZ - 1e-6);
        expect(bounds.maxZ).toBeLessThanOrEqual(station.halfZ + 1e-6);
        const colors = palette(solid);
        expect(colors.has("228d79")).toBe(true);
        expect(colors.has("f59e0b")).toBe(false);
        // Lampu dan tanda bertekstur hadir.
        expect(glow.getAttribute("position").count).toBeGreaterThan(0);
      } finally {
        solid.dispose();
        glass.dispose();
        glow.dispose();
      }
    });
  }
});
