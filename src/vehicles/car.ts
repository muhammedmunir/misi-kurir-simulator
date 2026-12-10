/**
 * Badan kenderaan beroda empat (Pelan 041, van: 042) — data tulen, tiada React/three.
 *
 * Kereta ialah kotak 4.4 × 1.8 m yang diwakili dua bulatan berjejari
 * `CAR_RADIUS` pada paksi kereta (±1.3 m dari pusat). Van lebih panjang dan
 * lebar (4.8 × 1.9 m) melalui `carBody("van")`. Perlanggaran diselesaikan
 * dengan mengulang `resolveCircle` sehingga kedua-dua bulatan bebas. Keluar
 * kereta: pintu pemandu di sebelah kanan (pandu kiri, Malaysia).
 */
import { type Rect, resolveCircle } from "@/components/3d/world-collision";

/** Jejari setiap bulatan badan kereta (m). 2 × jejari = lebar kereta (1.8 m). */
export const CAR_RADIUS = 0.9;

/** Kedudukan kereta: pusat, arah (rad). Hadapan = (sin h, cos h), kanan = (−cos h, sin h). */
export interface CarState {
  x: number;
  z: number;
  heading: number;
}

/** Kotak badan kenderaan beroda empat (Pelan 042): panjang dan lebar dalam meter. */
export interface CarBody {
  length: number;
  width: number;
}

/** Badan setiap jenis: kereta kekal 4.4 × 1.8 (kontrak 041); van 4.8 × 1.9. */
const CAR_BODIES: Readonly<Record<"kereta" | "van", CarBody>> = {
  kereta: { length: 4.4, width: 1.8 },
  van: { length: 4.8, width: 1.9 },
};

/** Badan kotak kenderaan ikut jenis; lalai kereta (kelakuan 041 tidak berubah). */
export function carBody(kind: "kereta" | "van" = "kereta"): CarBody {
  return CAR_BODIES[kind];
}

/**
 * Dua pusat bulatan badan pada paksi kereta: depan (+offset) dan belakang
 * (−offset), di mana offset = (panjang − lebar) / 2 supaya 2 × (offset + jejari)
 * tepat sama dengan panjang badan. Kereta: (4.4 − 1.8) / 2 = 1.3 (kontrak 041);
 * van: (4.8 − 1.9) / 2 = 1.45. Tanpa `body` = kereta.
 */
export function carCircles(state: CarState, body?: CarBody): [{ x: number; z: number }, { x: number; z: number }] {
  const b = body ?? CAR_BODIES.kereta;
  const offset = (b.length - b.width) / 2;
  const fx = Math.sin(state.heading);
  const fz = Math.cos(state.heading);
  return [
    { x: state.x + fx * offset, z: state.z + fz * offset },
    { x: state.x - fx * offset, z: state.z - fz * offset },
  ];
}

/**
 * Tolak kereta sehingga kedua-dua bulatan bebas daripada semua perintang.
 * Tiada perlanggaran → input tanpa perubahan (`hit: false`).
 */
export function resolveCar(
  state: CarState,
  rects: readonly Rect[],
  body?: CarBody,
): { x: number; z: number; hit: boolean } {
  const b = body ?? CAR_BODIES.kereta;
  const radius = b.width / 2;
  let x = state.x;
  let z = state.z;
  let hit = false;
  for (let pass = 0; pass < 8; pass++) {
    let moved = false;
    for (const c of carCircles({ x, z, heading: state.heading }, b)) {
      const solved = resolveCircle(c, radius, rects);
      if (solved.hit) {
        // Anjakan yang sama digunakan pada kedua-dua bulatan: badan kekal tegap.
        x += solved.x - c.x;
        z += solved.z - c.z;
        moved = true;
      }
    }
    if (!moved) break;
    hit = true;
  }
  // Perlanggaran dikesan pada geometri: mana-mana bulatan badan yang
  // menindih perintang, walaupun anjakan akhirnya sifar (dinding nipis di
  // antara dua bulatan boleh menolak depan ke hadapan dan belakang ke
  // belakang dengan magnitud sama).
  if (!hit) {
    const touching = (cx: number, cz: number, r: Rect) => {
      const nx = Math.min(Math.max(cx, r.minX), r.maxX);
      const nz = Math.min(Math.max(cz, r.minZ), r.maxZ);
      const dx = cx - nx;
      const dz = cz - nz;
      return dx * dx + dz * dz < radius * radius;
    };
    hit = carCircles({ x, z, heading: state.heading }, b).some((c) => rects.some((r) => touching(c.x, c.z, r)));
  }
  return { x, z, hit };
}

/** Jarak keluar pemandu dari paksi (m): di luar badan, dalam julat 2.6 m. */
const EXIT_OFFSET = 1.9;

/**
 * Kedudukan keluar pemandu: sebelah kanan kereta (pintu pemandu, pandu kiri
 * Malaysia), 1.9 m dari paksi, di luar kedua-dua bulatan badan. Van lebih
 * lebar, jadi anjakan minimum ikut separuh lebar badan + 1 m.
 */
export function carExitPosition(state: CarState, body?: CarBody): { x: number; z: number } {
  const offset = Math.max(EXIT_OFFSET, (body?.width ?? CAR_BODIES.kereta.width) / 2 + 1);
  return { x: state.x - Math.cos(state.heading) * offset, z: state.z + Math.sin(state.heading) * offset };
}

/**
 * Kedudukan keluar sebelah kiri (pintu penumpang), digunakan sebagai simpanan
 * apabila pintu kanan terhalang. Kanan = (−cos h, sin h), jadi kiri = (cos h, −sin h).
 */
export function carExitPositionLeft(state: CarState, body?: CarBody): { x: number; z: number } {
  const offset = Math.max(EXIT_OFFSET, (body?.width ?? CAR_BODIES.kereta.width) / 2 + 1);
  return { x: state.x + Math.cos(state.heading) * offset, z: state.z - Math.sin(state.heading) * offset };
}
