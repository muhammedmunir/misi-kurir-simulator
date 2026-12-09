/**
 * Pelan 041d — skala dunia: watak Mini, basikal Mini dan kereta pemain sepadan dengan dunia.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Punca (disahkan perancang pada master b2c4a69):
 * - Watak Mini diskalakan setinggi dewasa (`CHARACTER_SETS.mini.height` 1.75) tetapi basikal Mini
 *   dikecilkan seragam 0.55 (jejari roda 0.18 m). Diameter roda / tinggi watak = 0.21; basikal nampak
 *   seperti mainan di bawah watak yang "besar gila" (aduan pemilik 2026-12-09).
 * - Kereta pemain dipaparkan pada saiz asal GLB Car Kit (Hatchback 1.3 × 1.1 × 2.85 m) sedangkan
 *   kereta trafik model yang sama dimuatkan kepada `trafficCarSize()` (1.75 × 1.45 × 4 m) dan badan
 *   fizik kereta ialah 4.4 × 1.8 m (`src/vehicles/car.ts`).
 *
 * Modul baharu (tulen, tiada React/three): `src/components/3d/player-car-fit.ts`
 * - `playerCarFit(vehicleId: string): { model: string; scale: readonly [number, number, number] }`
 *   `model` ialah kunci `trafficCarSize()` (contoh "car-kit/hatchback-sports"); GLB = `/models/${model}.glb`.
 *   `scale` ialah skala (x, y, z) yang dipakai pada keseluruhan scene GLB kereta pemain.
 *   `PlayerCar.tsx` WAJIB memakai fungsi ini (satu sumber kebenaran).
 */
import { bicyclePedal, bicycleSetFor } from "@/components/3d/bicycle-motion";
import { CAR_MODELS, carModelPath, trafficCarSize } from "@/components/3d/car-models";
import { CHARACTER_SETS } from "@/components/3d/character-style";
import { playerCarFit } from "@/components/3d/player-car-fit";
import { VEHICLE_CATALOG } from "@/vehicles/catalog";
import { describe, expect, it } from "vitest";

// Corak sama seperti kontrak 008/032: tsconfig tiada jenis Node, jadi node:fs diimport secara dinamik.
const NODE_FS = "node:fs";
type NodeFs = { readFileSync(path: string, enc: "latin1"): string };
const { readFileSync } = (await import(/* @vite-ignore */ NODE_FS)) as NodeFs;

type GltfNode = { mesh?: number; translation?: number[]; rotation?: number[]; scale?: number[]; children?: number[] };
type Gltf = {
  nodes: GltfNode[];
  meshes: { primitives: { attributes: { POSITION: number } }[] }[];
  accessors: { min?: number[]; max?: number[] }[];
};

/** Kotak sempadan keseluruhan scene GLB (ruang model). GLB Car Kit: nod rata, tiada putaran/skala. */
function glbSize(path: string): { w: number; h: number; d: number } {
  const bin = readFileSync(path, "latin1");
  const u32 = (o: number) =>
    (bin.charCodeAt(o) |
      (bin.charCodeAt(o + 1) << 8) |
      (bin.charCodeAt(o + 2) << 16) |
      (bin.charCodeAt(o + 3) << 24)) >>>
    0;
  const json = JSON.parse(bin.slice(20, 20 + u32(12))) as Gltf;
  const min = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const max = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (const node of json.nodes) {
    if (node.mesh === undefined) continue;
    expect(node.rotation ?? [0, 0, 0, 1], `${path}: nod berputar`).toEqual([0, 0, 0, 1]);
    expect(node.scale ?? [1, 1, 1], `${path}: nod berskala`).toEqual([1, 1, 1]);
    expect(node.children ?? [], `${path}: nod bersarang`).toEqual([]);
    const t = node.translation ?? [0, 0, 0];
    for (const p of json.meshes[node.mesh].primitives) {
      const a = json.accessors[p.attributes.POSITION];
      for (let i = 0; i < 3; i++) {
        min[i] = Math.min(min[i], (a.min?.[i] ?? 0) + t[i]);
        max[i] = Math.max(max[i], (a.max?.[i] ?? 0) + t[i]);
      }
    }
  }
  return { w: max[0] - min[0], h: max[1] - min[1], d: max[2] - min[2] };
}

const cars = VEHICLE_CATALOG.filter((v) => v.kind === "kereta");

describe("kereta pemain sama saiz dengan kereta trafik dan badan fizik", () => {
  it("ada sekurang-kurangnya dua kereta dalam katalog", () => {
    expect(cars.length).toBeGreaterThanOrEqual(2);
  });

  for (const car of cars) {
    it(`${car.id}: GLB × skala = trafficCarSize(model) (±3%), dan dekat badan fizik 4.4 × 1.8 m`, () => {
      const fit = playerCarFit(car.id);
      expect(CAR_MODELS.map(carModelPath)).toContain(fit.model);
      const native = glbSize(`public/models/${fit.model}.glb`);
      const target = trafficCarSize(fit.model);
      const [sx, sy, sz] = fit.scale;
      const shown = { w: native.w * sx, h: native.h * sy, d: native.d * sz };
      for (const k of ["w", "h", "d"] as const) {
        const err = Math.abs(shown[k] - target[k]) / target[k];
        expect(err, `${car.id} ${k}: dipapar ${shown[k].toFixed(2)} m, trafik ${target[k]} m`).toBeLessThanOrEqual(
          0.03,
        );
      }
      // Badan fizik kereta (src/vehicles/car.ts): 4.4 m panjang, 1.8 m lebar.
      expect(Math.abs(shown.d - 4.4), `${car.id} panjang ${shown.d.toFixed(2)} m`).toBeLessThanOrEqual(0.6);
      expect(Math.abs(shown.w - 1.8), `${car.id} lebar ${shown.w.toFixed(2)} m`).toBeLessThanOrEqual(0.1);
    });
  }
});

describe("watak Mini dan basikal Mini berkadar antara satu sama lain", () => {
  const H = CHARACTER_SETS.mini.height;
  const mini = bicycleSetFor(true);

  it("tinggi watak Mini 1.40–1.55 m (tidak lagi setinggi dewasa 1.75 m)", () => {
    expect(H).toBeGreaterThanOrEqual(1.4);
    expect(H).toBeLessThanOrEqual(1.55);
  });

  it("roda basikal Mini cukup besar: jejari 0.22–0.33 m dan diameter / tinggi watak ≥ 0.28", () => {
    expect(mini.radius).toBeGreaterThanOrEqual(0.22);
    expect(mini.radius).toBeLessThanOrEqual(0.33);
    expect((2 * mini.radius) / H).toBeGreaterThanOrEqual(0.28);
  });

  it("pedal Mini sentiasa di atas tanah (≥ 0.04 m) dan engkol kelihatan berputar (lengan ≥ 0.07 m)", () => {
    expect(mini.crankArm).toBeGreaterThanOrEqual(0.07);
    for (let i = 0; i < 36; i++) {
      const crank = (i / 36) * 2 * Math.PI;
      for (const side of [1, -1]) expect(bicyclePedal(side, crank, mini).y).toBeGreaterThanOrEqual(0.04);
    }
  });

  it("set lain tidak berubah: basikal penuh (jejari 0.33, pelana 0.9) dan Quaternius 1.7 m", () => {
    const full = bicycleSetFor(false);
    expect(full.radius).toBeCloseTo(0.33, 5);
    expect(full.seat.y).toBeCloseTo(0.9, 5);
    expect(CHARACTER_SETS.quaternius.height).toBeCloseTo(1.7, 5);
  });
});
