/**
 * Pengelakan halangan kamera — data tulen, tiada React/three.
 * Kamera third-person diletakkan pada sinar eye → desired; jika sinar
 * memasuki mana-mana kotak halangan, kamera dipegat 0.3 unit sebelum
 * titik masuk terawal supaya tidak berada di dalam bangunan.
 */
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { FACTORY_BODY, INDUSTRIAL_ZONES } from "@/world/industrial";
import { blockPlacements, placementFootprint } from "./city-blocks";
import { buildingLayout } from "./city-layout";
import { destinationHouses } from "./kenney-building-model";
import { lotObstacles } from "./neighbourhood";

export type P3 = { x: number; y: number; z: number };

export type Aabb = {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
};

/** Jarak aman (unit dunia) antara kamera dan dinding. */
const CAMERA_PADDING = 0.3;

/**
 * Kotak halangan kamera: badan setiap bangunan bandar (lantai hingga
 * bumbung) dan badan setiap rumah alamat. Gudang sengaja dikecualikan —
 * pemain perlu melihat ke dalamnya semasa memuat parsel.
 */
export function cameraObstacles(layer: "city" | "lots" = "city"): Aabb[] {
  // Lot tergabung dalam tanah dan tidak mempunyai indeks instans untuk dipudarkan.
  if (layer === "lots") return lotObstacles().buildings;
  const boxes = buildingObstacles();
  for (const p of blockPlacements()) {
    if (p.solid && p.h >= 2) boxes.push({ ...placementFootprint(p), minY: 0, maxY: p.h });
  }

  return boxes;
}

/**
 * Dinding gudang di sekeliling bukaan pintunya. Kamera di luar tidak boleh berada di belakangnya, kerana gudang tidak
 * dipudarkan seperti bangunan lain. Tepi pintu dilebarkan sedikit supaya bingkainya tidak menutup bahu penunggang.
 */
export function dindingGudang(): Aabb[] {
  const { center, width, depth, doorWidth } = WAREHOUSE;
  const [kiri, kanan] = [center.x - width / 2, center.x + width / 2];
  const [depan, belakang] = [center.z - depth / 2, center.z + depth / 2];
  const tepi = doorWidth / 2 - 0.6;
  const kotak = (minX: number, maxX: number, minZ: number, maxZ: number, minY = 0): Aabb => ({
    minX,
    maxX,
    minY,
    maxY: 9,
    minZ,
    maxZ,
  });
  return [
    kotak(kiri, center.x - tepi, depan - 0.1, depan + 0.3),
    kotak(center.x + tepi, kanan, depan - 0.1, depan + 0.3),
    kotak(center.x - tepi, center.x + tepi, depan - 0.1, depan + 0.3, 3.2),
    kotak(kiri, kiri + 0.3, depan, belakang),
    kotak(kanan - 0.3, kanan, depan, belakang),
    kotak(kiri, kanan, belakang - 0.3, belakang),
  ];
}

/** Awalan indeks sebelum lot blok, termasuk kilang industri. */
export function buildingObstacles() {
  const boxes: Aabb[] = [];

  for (const b of buildingLayout()) {
    boxes.push({
      minX: b.x - b.width / 2,
      maxX: b.x + b.width / 2,
      minY: 0,
      maxY: b.height,
      minZ: b.z - b.depth / 2,
      maxZ: b.z + b.depth / 2,
    });
  }

  for (const { x, z, w, h, d } of destinationHouses()) {
    boxes.push({ minX: x - w / 2, maxX: x + w / 2, minY: 0, maxY: h, minZ: z - d / 2, maxZ: z + d / 2 });
  }

  const { width, height, depth } = FACTORY_BODY;
  for (const { lot } of INDUSTRIAL_ZONES) {
    if (!lot) continue;
    boxes.push({
      minX: lot.x - width / 2,
      maxX: lot.x + width / 2,
      minY: 0,
      maxY: height,
      minZ: lot.z - depth / 2,
      maxZ: lot.z + depth / 2,
    });
  }

  return boxes;
}

/**
 * Parameter t pada titik masuk sinar eye → eye+d. Sifar jika bermula dalam kotak,
 * atau `null` jika sinar tidak memotong kotak.
 */
function entryT(eye: P3, d: P3, b: Aabb): number | null {
  let tNear = 0;
  let tFar = Number.POSITIVE_INFINITY;

  const axes: [number, number, number, number][] = [
    [eye.x, d.x, b.minX, b.maxX],
    [eye.y, d.y, b.minY, b.maxY],
    [eye.z, d.z, b.minZ, b.maxZ],
  ];

  for (const [e, dir, lo, hi] of axes) {
    if (dir === 0) {
      // Sinar selari dengan satah ini; mesti berada dalam julat kotak.
      if (e < lo || e > hi) return null;
      continue;
    }
    const t1 = (lo - e) / dir;
    const t2 = (hi - e) / dir;
    tNear = Math.max(tNear, Math.min(t1, t2));
    tFar = Math.min(tFar, Math.max(t1, t2));
    if (tNear > tFar) return null;
  }

  return tNear;
}

export function occluders(eye: P3, cam: P3, boxes: readonly Aabb[]): number[] {
  const d = { x: cam.x - eye.x, y: cam.y - eye.y, z: cam.z - eye.z };
  const hits: number[] = [];
  if (d.x === 0 && d.y === 0 && d.z === 0) return hits;
  for (let i = 0; i < boxes.length; i++) {
    const t = entryT(eye, d, boxes[i]);
    if (t !== null && t <= 1) hits.push(i);
  }
  return hits;
}

/** Alih orbit di sekitar lot pejal tanpa memendekkan jarak susulan. */
export function lotCamera(eye: P3, desired: P3, lots: readonly Aabb[]): P3 {
  const dx = desired.x - eye.x;
  const dz = desired.z - eye.z;
  if (!occluders(eye, desired, lots).length) return desired;
  for (let i = 1; i <= 12; i++) {
    for (const sign of [1, -1]) {
      const angle = (sign * i * Math.PI) / 12;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const candidate = { x: eye.x + c * dx - s * dz, y: desired.y, z: eye.z + s * dx + c * dz };
      if (!occluders(eye, candidate, lots).length) {
        // Cari tangen bebas dengan ketepatan di bawah 0.1 darjah.
        let lo = (angle * (i - 1)) / i;
        let hi = angle;
        let clear = candidate;
        for (let j = 0; j < 8; j++) {
          const mid = (lo + hi) / 2;
          const point = {
            x: eye.x + Math.cos(mid) * dx - Math.sin(mid) * dz,
            y: desired.y,
            z: eye.z + Math.sin(mid) * dx + Math.cos(mid) * dz,
          };
          if (occluders(eye, point, lots).length) lo = mid;
          else {
            hi = mid;
            clear = point;
          }
        }
        return clear;
      }
    }
  }
  return desired;
}

/** Pusingkan orbit supaya kamera pejalan kaki tidak masuk ke dalam badan kenderaannya sendiri atau kabinet stesen. */
export function vehicleCamera(
  eye: P3,
  desired: P3,
  at: { x: number; z: number; heading: number },
  size: { w: number; h: number; d: number },
  ruang = 0.45,
): P3 {
  const sin = Math.sin(at.heading);
  const cos = Math.cos(at.heading);
  const masuk = (p: P3): P3 => {
    const x = p.x - at.x;
    const z = p.z - at.z;
    return { x: x * cos - z * sin, y: p.y, z: x * sin + z * cos };
  };
  const mata = masuk(eye);
  const jarak = Math.max(Math.abs(mata.x) - size.w / 2, Math.abs(mata.z) - size.d / 2);
  if (jarak <= 0 || jarak > 12) return desired;
  // Kelegaan mengecil apabila kurier berdiri rapat, supaya matanya sentiasa di luar kotak.
  const lega = Math.min(ruang, jarak * 0.9);
  const x = size.w / 2 + lega;
  const z = size.d / 2 + lega;
  const asal = masuk(desired);
  const kotak = { minX: -x, maxX: x, minY: 0, maxY: size.h + 0.35, minZ: -z, maxZ: z };
  const cam = lotCamera(mata, asal, [kotak]);
  if (cam === asal) return desired;
  return { x: at.x + cam.x * cos + cam.z * sin, y: cam.y, z: at.z - cam.x * sin + cam.z * cos };
}

/** Indeks kotak yang mengandungi titik `p` (kamera di dalam bangunan). */
export function containing(p: P3, boxes: readonly Aabb[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (p.x > b.minX && p.x < b.maxX && p.y > b.minY && p.y < b.maxY && p.z > b.minZ && p.z < b.maxZ) out.push(i);
  }
  return out;
}

/**
 * Klamp kedudukan kamera `desired` supaya kamera tidak masuk ke dalam
 * mana-mana kotak. Kamera diletak pada titik masuk terawal tolak padding
 * 0.3 unit sepanjang sinar, tidak kurang daripada `eye`. Tanpa halangan,
 * `desired` dikembalikan tanpa ubah.
 */
export function clampCamera(eye: P3, desired: P3, boxes: Aabb[]): P3 {
  const d = { x: desired.x - eye.x, y: desired.y - eye.y, z: desired.z - eye.z };
  const len = Math.hypot(d.x, d.y, d.z);
  if (len === 0) return { x: eye.x, y: eye.y, z: eye.z };

  let tHit = Number.POSITIVE_INFINITY;
  for (const box of boxes) {
    const t = entryT(eye, d, box);
    if (t !== null && t > 0 && t <= 1 && t < tHit) tHit = t;
  }
  if (tHit === Number.POSITIVE_INFINITY) return desired;

  const t = Math.max(0, tHit - CAMERA_PADDING / len);
  return {
    x: eye.x + d.x * t,
    y: eye.y + d.y * t,
    z: eye.z + d.z * t,
  };
}

/** Lebar setiap sisi garis pandang yang mesti lapang, sebagai pecahan jarak kamera. */
const SISI_PANDANG = 0.28;

/**
 * Halangan pada garis pandang DAN di kiri atau kanannya. Dinding di sebelah kamera boleh menutup separuh skrin
 * walaupun pemain kelihatan, jadi selekoh menjadi titik buta. Suku terakhir berhampiran pemain diabaikan
 * supaya bangunan tidak menjadi lutsinar hanya kerana pemain berjalan di tepinya.
 */
export function viewBlockers(
  eye: P3,
  cam: P3,
  boxes: readonly Aabb[],
  terus: readonly number[] = occluders(eye, cam, boxes),
): number[] {
  const hits = new Set(terus);
  const [dx, dz] = [cam.x - eye.x, cam.z - eye.z];
  for (const s of [-SISI_PANDANG, SISI_PANDANG]) {
    const tepi = { x: eye.x + dz * s, z: eye.z - dx * s };
    const mula = { x: tepi.x + (cam.x - tepi.x) / 4, y: eye.y + (cam.y - eye.y) / 4, z: tepi.z + (cam.z - tepi.z) / 4 };
    for (const i of occluders(mula, cam, boxes)) hits.add(i);
  }
  return [...hits].sort((a, b) => a - b);
}
