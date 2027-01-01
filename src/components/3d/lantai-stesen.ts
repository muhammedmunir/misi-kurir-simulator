/**
 * Aras lantai di dalam stesen untuk hos dan kabel: pulau pam, tapak pengecas dan penahan tayar timbul di atas simen,
 * manakala tiang dan bolard mesti dikelilingi.
 */
import { CHARGE_STATIONS, facingRotation } from "@/vehicles/charge-stations";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";

const SIMEN = 0.09;
/** Hos memanjat tepi beransur-ansur sejauh ini (m). */
const LANDAI = 0.14;

/** [x, z, separuh lebar, separuh dalam, aras atas], setempat kepada stesen. */
type Timbul = readonly [number, number, number, number, number];
/** [x, z, jejari], setempat. */
type Tiang = readonly [number, number, number];
interface Susunan {
  x: number;
  z: number;
  cos: number;
  sin: number;
  timbul: readonly Timbul[];
  tiang: readonly Tiang[];
}

const dua = (x: number) => [-x, x];
const SUSUNAN: readonly Susunan[] = [
  ...FUEL_STATIONS.map(({ position }) => ({
    ...position,
    cos: 1,
    sin: 0,
    timbul: dua(2.05).map((x): Timbul => [x, 0, 0.61, 1.31, 0.24]),
    tiang: dua(2.05).flatMap((x) => dua(1.5).flatMap((z) => dua(0.38).map((s): Tiang => [x + s, z, 0.1]))),
  })),
  ...CHARGE_STATIONS.map((st) => {
    const putar = facingRotation(st);
    const cas = st.kind === "cas";
    return {
      ...st.position,
      cos: Math.cos(putar),
      sin: Math.sin(putar),
      timbul: cas
        ? [
            ...dua(1.75).map((x): Timbul => [x, -3.6, 0.5, 0.4, 0.2]),
            ...dua(0.85).map((x): Timbul => [x, -2.03, 0.31, 0.09, 0.21]),
          ]
        : ([
            [0, -2.8, 3.2, 0.55, 0.2],
            [0, -1.93, 0.31, 0.09, 0.21],
          ] satisfies Timbul[]),
      tiang: cas
        ? dua(1.75).flatMap((x) => dua(0.42).map((e): Tiang => [x + e, -2.98, 0.1]))
        : dua(2.5).map((x): Tiang => [x, -1.9, 0.11]),
    };
  }),
];

const halus = (t: number) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

function stesenDi(x: number, z: number): Susunan | undefined {
  return SUSUNAN.find((s) => Math.hypot(s.x - x, s.z - z) < 12);
}

/** Aras terendah bagi hos yang berbaring di titik dunia ini. */
export function arasHos(x: number, z: number): number {
  const s = stesenDi(x, z);
  if (!s) return SIMEN;
  const [dx, dz] = [x - s.x, z - s.z];
  const [lx, lz] = [dx * s.cos - dz * s.sin, dx * s.sin + dz * s.cos];
  let aras = SIMEN;
  for (const [cx, cz, w, d, atas] of s.timbul) {
    // Penuh di atas objek dan menurun di luar tepinya, supaya hos tidak memotong bucu.
    const luar = Math.hypot(Math.max(0, Math.abs(lx - cx) - w), Math.max(0, Math.abs(lz - cz) - d));
    aras = Math.max(aras, SIMEN + (atas - SIMEN) * halus(1 - (luar - 0.03) / LANDAI));
  }
  return aras;
}

/** Tolak titik keluar dari tiang dan bolard. Titik yang sudah jauh tidak berubah. */
export function elakTiang(p: { x: number; y: number; z: number }, jejari: number): void {
  const s = stesenDi(p.x, p.z);
  if (!s || p.y > 0.95) return;
  for (const [tx, tz, r] of s.tiang) {
    const cx = s.x + tx * s.cos + tz * s.sin;
    const cz = s.z - tx * s.sin + tz * s.cos;
    const [dx, dz] = [p.x - cx, p.z - cz];
    const jauh = Math.hypot(dx, dz);
    const perlu = r + jejari;
    if (jauh >= perlu) continue;
    const k = jauh > 1e-4 ? perlu / jauh : 0;
    p.x = k ? cx + dx * k : cx + perlu;
    p.z = k ? cz + dz * k : cz;
  }
}
