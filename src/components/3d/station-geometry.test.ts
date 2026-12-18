/**
 * Pelan 053 E: had geometri stesen (dalam lot, ruang parkir kosong, bilangan
 * segi tiga dan mesh) diuji tanpa pelayar.
 */
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { type BufferGeometry, Color, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { buildStation } from "./ChargeStationMeshes";
import { buildFuelStation } from "./FuelStationMeshes";
import { segmentIntersectsBox, shopBox } from "./station-geometry";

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
