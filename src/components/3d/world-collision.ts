import { WAREHOUSE } from "@/warehouse/warehouse-logic";
/**
 * Collision dunia untuk watak dan motor — data tulen, tiada React/three.
 * Semua halangan ialah segi empat paksi-sejajar pada satah XZ; badan
 * pemain/motor ialah bulatan. Kamera memakai kotak 3D sendiri
 * (`camera-collision.ts`), yang tidak termasuk dinding gudang.
 */
import { INDUSTRIAL_AREA, industrialGateWalls } from "@/world/industrial";
import { cameraObstacles } from "./camera-collision";
import { type Placement, blockPlacements, placementFootprint, streetProps } from "./city-blocks";
import { edgePlacements } from "./edge-placements";
import { motorParkir } from "./motor-parkir";
import { lotObstacles } from "./neighbourhood";
import { ROAD_WIDTH, WORLD_RING } from "./road-tiles";
import { worldLamps } from "./world-lamps";

export type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
export type P2 = { x: number; z: number };

/** Ketebalan dinding gudang — juga dipakai oleh `WarehouseBuilding.tsx`. */
export const WAREHOUSE_WALL_T = 0.4;

export const PLAYER_RADIUS = 0.35;
export const MOTOR_RADIUS = 0.7;

function rect(cx: number, cz: number, w: number, d: number): Rect {
  return { minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 };
}

/** Dinding gudang (pintu menghadap −z), meja isihan dan rak parsel. */
export function warehouseColliders(): Rect[] {
  const { center, width, depth, doorWidth } = WAREHOUSE;
  const cx = center.x;
  const cz = center.z;
  const halfW = width / 2;
  const halfD = depth / 2;
  const t = WAREHOUSE_WALL_T;
  const sideOfDoor = (width - doorWidth) / 2;
  const out: Rect[] = [
    rect(cx, cz + halfD, width, t), // belakang
    rect(cx - halfW, cz, t, depth), // kiri
    rect(cx + halfW, cz, t, depth), // kanan
    rect(cx - (doorWidth / 2 + sideOfDoor / 2), cz - halfD, sideOfDoor, t), // depan, kiri pintu
    rect(cx + (doorWidth / 2 + sideOfDoor / 2), cz - halfD, sideOfDoor, t), // depan, kanan pintu
    rect(cx, cz + 2.5, 4, 1.2), // meja isihan
  ];
  for (const x of [-6, -3, 3, 6]) out.push(rect(cx + x, cz + halfD - 1, 2.4, 1)); // rak
  return out;
}

const WORLD_EDGE = WORLD_RING + ROAD_WIDTH / 2 + 3;
const BOUNDARY_DEPTH = 20;
const BOUNDARY_SPAN = 2 * (WORLD_EDGE + BOUNDARY_DEPTH);

export function worldBoundary(): Rect[] {
  const center = WORLD_EDGE + BOUNDARY_DEPTH / 2;
  return [
    ...industrialGateWalls().map(([minZ, maxZ]) => ({
      minX: WORLD_EDGE,
      maxX: INDUSTRIAL_AREA.minX,
      minZ,
      maxZ,
    })),
    { minX: WORLD_EDGE, maxX: INDUSTRIAL_AREA.maxX + 40, minZ: -WORLD_EDGE, maxZ: INDUSTRIAL_AREA.minZ },
    { minX: WORLD_EDGE, maxX: INDUSTRIAL_AREA.maxX + 40, minZ: INDUSTRIAL_AREA.maxZ, maxZ: WORLD_EDGE },
    {
      minX: INDUSTRIAL_AREA.maxX,
      maxX: INDUSTRIAL_AREA.maxX + 40,
      minZ: INDUSTRIAL_AREA.minZ,
      maxZ: INDUSTRIAL_AREA.maxZ,
    },
    rect(-center, 0, BOUNDARY_DEPTH, BOUNDARY_SPAN),
    rect(0, center, BOUNDARY_SPAN, BOUNDARY_DEPTH),
    rect(0, -center, BOUNDARY_SPAN, BOUNDARY_DEPTH),
  ];
}

/** Objek tanah yang tidak menggunakan kotak pelutsinaran bangunan. */
function furniture(blocks: Placement[]): Rect[] {
  const { x, z } = WAREHOUSE.center;
  const out = [
    rect(x + 3, z + 2.52, 1.24, 0.81), // troli
    rect(x + 8.4, z - 8.9, 1, 0.9),
    rect(x + 8.4, z - 11.4, 4.8, 2.3), // peti dan van halaman
  ];
  out.push(...motorParkir().map(placementFootprint));
  for (const lamp of worldLamps()) out.push(rect(lamp.x, lamp.z, 0.46, 0.46));
  for (const p of [...blocks, ...streetProps(), ...edgePlacements()]) {
    if (p.solid || p.z < -WORLD_EDGE) continue;
    const { model, x, z, rotY } = p;
    if (model.includes("/tree-")) {
      const diameter = p.w * 0.14;
      out.push(rect(x, z, diameter, diameter));
    } else if (model.endsWith("/road-sign-street")) {
      // Tiang di tengah bangku. Peti surat teranjak di paksi X setempat.
      out.push(
        placementFootprint({ ...p, w: 1.84, d: 0.57 }),
        placementFootprint({ ...p, x: x - 1.33 * Math.cos(rotY), z: z + 1.33 * Math.sin(rotY), w: 0.49, d: 0.32 }),
      );
    } else if (model.endsWith("/electricity-pole")) out.push(rect(x, z, 0.36, 0.36));
    else if (model.endsWith("/traffic-light")) out.push(rect(x, z, 0.28, 0.28));
    else if (model.endsWith("/detail-parasol-a")) out.push(rect(x, z, 0.22, 0.22));
    else if (model.startsWith("car-kit/")) out.push(placementFootprint(p));
  }
  return out;
}

/** Semua halangan pejal: bangunan bandar, rumah alamat dan gudang. */
export function worldColliders(scope: "city" | "play" = "city"): Rect[] {
  const blocks = blockPlacements();
  const lots = scope === "play" ? [...cameraObstacles("lots"), ...lotObstacles().props, ...furniture(blocks)] : [];
  const fromCamera = cameraObstacles().map((b) => ({ minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ }));
  const lowProps = blocks.filter((p) => p.solid && p.h < 2).map(placementFootprint);
  return [...fromCamera, ...warehouseColliders(), ...lowProps, ...lots, ...worldBoundary()];
}

// Pecah petak jalan 40 m kepada empat jalur setiap paksi. Lebihan 2 m
// merangkumi jejari lori (1.15 m). Trafik berubah setiap bingkai, jadi
// hanya senarai statik permainan didaftarkan.
const CELL = 10;
const MARGIN = 2;
const grids = new WeakMap<readonly Rect[], Map<number, Rect[]>>();
const cellKey = (x: number, z: number) => x * 1024 + z;

export function indexColliders(rects: Rect[]) {
  const grid = new Map<number, Rect[]>();
  for (const b of rects) {
    for (let x = Math.floor((b.minX - MARGIN) / CELL); x <= Math.floor((b.maxX + MARGIN) / CELL); x++) {
      for (let z = Math.floor((b.minZ - MARGIN) / CELL); z <= Math.floor((b.maxZ + MARGIN) / CELL); z++) {
        const key = cellKey(x, z);
        const bucket = grid.get(key);
        if (bucket) bucket.push(b);
        else grid.set(key, [b]);
      }
    }
  }
  grids.set(rects, grid);
  return rects;
}

const empty: readonly Rect[] = [];
export function nearbyRects(rects: readonly Rect[], x: number, z: number, r: number) {
  // Di luar sempadan, kekalkan tolakan sehala termasuk teleport jauh.
  if (r > MARGIN || x < -WORLD_EDGE || x > INDUSTRIAL_AREA.maxX || Math.abs(z) > WORLD_EDGE) return rects;
  const grid = grids.get(rects);
  return grid ? (grid.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? empty) : rects;
}

/**
 * Tolak bulatan (pusat `p`, jejari `r`) keluar daripada setiap segi empat.
 * Dua laluan supaya sudut antara dua halangan juga diselesaikan.
 * `hit` = true jika kedudukan diubah.
 */
export function resolveCircle(p: P2, r: number, rects: readonly Rect[]): { x: number; z: number; hit: boolean } {
  let { x, z } = p;
  let hit = false;
  for (let pass = 0; pass < 2; pass++) {
    for (const b of nearbyRects(rects, x, z, r)) {
      // Sempadan sehala: walaupun pusat sudah di luar, tolak ke arah bandar.
      if (b.maxZ - b.minZ === BOUNDARY_SPAN && (b.minX === WORLD_EDGE || b.maxX === -WORLD_EDGE)) {
        const inside = b.minX === WORLD_EDGE ? Math.min(x, WORLD_EDGE - r) : Math.max(x, -WORLD_EDGE + r);
        hit ||= x !== inside;
        x = inside;
        continue;
      }
      if (b.maxX - b.minX === BOUNDARY_SPAN && (b.minZ === WORLD_EDGE || b.maxZ === -WORLD_EDGE)) {
        const inside = b.minZ === WORLD_EDGE ? Math.min(z, WORLD_EDGE - r) : Math.max(z, -WORLD_EDGE + r);
        if (z !== inside) {
          // Di luar hujung utara/selatan bandar, tiada sambungan ke industri.
          x = Math.min(x, WORLD_EDGE - r);
          z = inside;
          hit = true;
        }
        continue;
      }
      if (x < b.minX - r || x > b.maxX + r || z < b.minZ - r || z > b.maxZ + r) continue;
      const nx = Math.min(Math.max(x, b.minX), b.maxX);
      const nz = Math.min(Math.max(z, b.minZ), b.maxZ);
      const dx = x - nx;
      const dz = z - nz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      hit = true;
      if (d2 > 1e-12) {
        // Pusat di luar kotak: tolak sepanjang normal titik terdekat.
        const d = Math.sqrt(d2);
        x = nx + (dx / d) * r;
        z = nz + (dz / d) * r;
      } else {
        // Pusat di dalam kotak: keluar melalui sisi yang paling dekat.
        const exits = [
          { dist: x - b.minX, x: b.minX - r, z },
          { dist: b.maxX - x, x: b.maxX + r, z },
          { dist: z - b.minZ, x, z: b.minZ - r },
          { dist: b.maxZ - z, x, z: b.maxZ + r },
        ];
        exits.sort((a, c) => a.dist - c.dist);
        x = exits[0].x;
        z = exits[0].z;
      }
    }
  }
  return { x, z, hit };
}

/**
 * Arah gerak dunia (heading, radian) bagi input joystick/WASD relatif kepada
 * kamera. Kamera memandang ke `viewYaw` (hadapan = (sin h, cos h)); kanan skrin
 * = (−cos h, sin h), iaitu heading berkurang. `null` jika tiada input.
 */
export function moveHeading(viewYaw: number, forward: number, right: number): number | null {
  if (Math.abs(forward) <= 0.15 && Math.abs(right) <= 0.15) return null;
  return viewYaw - Math.atan2(right, forward);
}

/** Beza sudut terpendek a − b dalam (−π, π]. */
export function angleDelta(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}
