/**
 * Laluan memandu mengikut jalan sebenar (Pakej UI): graf simpang bandar dan kawasan industri,
 * Dijkstra dengan penalti belokan supaya laluan lurus dipilih apabila jaraknya hampir sama.
 */
import { ROAD_LINES, WORLD_RING } from "@/components/3d/road-tiles";
import { INDUSTRIAL_ACCESS_Z, industrialRoadTiles } from "@/world/industrial";

export interface Titik {
  x: number;
  z: number;
}

/** Garis tengah jalan, selari paksi: tetap pada `v`, dari `a` ke `b` sepanjang paksi `ax`. */
interface Jalan {
  ax: "x" | "z";
  v: number;
  a: number;
  b: number;
}

const BELOK = 12;
const GARIS = [-WORLD_RING, ...ROAD_LINES, WORLD_RING];
const TIMUR = industrialRoadTiles();
const LINTANG = TIMUR.find((t) => t.kind === "straight" && t.axis === "z")?.x ?? 240;
const HUJUNG = Math.max(...TIMUR.map((t) => t.x + (t.axis === "x" ? t.len / 2 : 0)));

export const JALAN: readonly Jalan[] = [
  ...GARIS.flatMap((v): Jalan[] => [
    { ax: "x", v, a: -WORLD_RING, b: WORLD_RING },
    { ax: "z", v, a: -WORLD_RING, b: WORLD_RING },
  ]),
  ...INDUSTRIAL_ACCESS_Z.map((v): Jalan => ({ ax: "x", v, a: WORLD_RING, b: HUJUNG })),
  { ax: "z", v: LINTANG, a: Math.min(...INDUSTRIAL_ACCESS_Z), b: Math.max(...INDUSTRIAL_ACCESS_Z) },
];

const pada = (j: Jalan, s: number): Titik => (j.ax === "x" ? { x: s, z: j.v } : { x: j.v, z: s });
const kunci = (p: Titik) => `${p.x},${p.z}`;

/** Kedudukan simpang sepanjang setiap jalan, tersusun. */
const SIMPANG = JALAN.map((j) => {
  const s = new Set([j.a, j.b]);
  for (const k of JALAN) if (k.ax !== j.ax && k.v >= j.a && k.v <= j.b && j.v >= k.a && j.v <= k.b) s.add(k.v);
  return [...s].sort((p, q) => p - q);
});

type Sisi = { ke: Titik; jarak: number; ax: "x" | "z" };
const GRAF = new Map<string, Sisi[]>();
const sambung = (g: Map<string, Sisi[]>, a: Titik, b: Titik, ax: "x" | "z") => {
  const jarak = Math.hypot(a.x - b.x, a.z - b.z);
  for (const [p, q] of [
    [a, b],
    [b, a],
  ])
    g.set(kunci(p), [...(g.get(kunci(p)) ?? []), { ke: q, jarak, ax }]);
};
JALAN.forEach((j, i) => {
  for (let n = 1; n < SIMPANG[i].length; n++) sambung(GRAF, pada(j, SIMPANG[i][n - 1]), pada(j, SIMPANG[i][n]), j.ax);
});

function unjur(p: Titik) {
  let terbaik = { jarak: Number.POSITIVE_INFINITY, i: 0, s: 0 };
  JALAN.forEach((j, i) => {
    const s = Math.min(j.b, Math.max(j.a, j.ax === "x" ? p.x : p.z));
    const q = pada(j, s);
    const jarak = Math.hypot(p.x - q.x, p.z - q.z);
    if (jarak < terbaik.jarak) terbaik = { jarak, i, s };
  });
  return { ...terbaik, titik: pada(JALAN[terbaik.i], terbaik.s) };
}

/** Titik laluan dari `dari` ke `ke`; titik pertama dan terakhir berada di atas jalan. */
export function cariLaluan(dari: Titik, ke: Titik): Titik[] {
  const a = unjur(dari);
  const b = unjur(ke);
  if (a.i === b.i) return [a.titik, b.titik];
  const tambah = new Map<string, Sisi[]>();
  for (const { i, s, titik } of [a, b]) {
    const bawah = SIMPANG[i].filter((v) => v <= s).at(-1);
    const atas = SIMPANG[i].find((v) => v >= s);
    for (const v of new Set([bawah, atas]))
      if (v !== undefined && v !== s) sambung(tambah, titik, pada(JALAN[i], v), JALAN[i].ax);
  }
  // Keadaan carian ialah (simpang, paksi tiba), supaya penalti belokan dikira dengan betul.
  const mula = `${kunci(a.titik)}|`;
  const kos = new Map([[mula, 0]]);
  const asal = new Map<string, { sebelum: string; titik: Titik }>();
  const barisan = [{ k: mula, titik: a.titik, ax: "" as "" | "x" | "z", kos: 0 }];
  const tamat = kunci(b.titik);
  while (barisan.length) {
    barisan.sort((p, q) => q.kos - p.kos);
    const kini = barisan.pop();
    if (!kini || kini.kos > (kos.get(kini.k) ?? 0)) continue;
    if (kunci(kini.titik) === tamat) {
      const jejak: Titik[] = [];
      for (let k = kini.k; k !== mula; ) {
        const s = asal.get(k);
        if (!s) break;
        jejak.unshift(s.titik);
        k = s.sebelum;
      }
      return ringkas([a.titik, ...jejak]);
    }
    const id = kunci(kini.titik);
    for (const s of [...(GRAF.get(id) ?? []), ...(tambah.get(id) ?? [])]) {
      const baharu = kini.kos + s.jarak + (kini.ax && kini.ax !== s.ax ? BELOK : 0);
      const k = `${kunci(s.ke)}|${s.ax}`;
      if (baharu >= (kos.get(k) ?? Number.POSITIVE_INFINITY)) continue;
      kos.set(k, baharu);
      asal.set(k, { sebelum: kini.k, titik: s.ke });
      barisan.push({ k, titik: s.ke, ax: s.ax, kos: baharu });
    }
  }
  return [a.titik, b.titik];
}

/** Buang titik di tengah garis lurus. */
function ringkas(t: Titik[]): Titik[] {
  return t.filter((p, i) => {
    const l = t[i - 1];
    const n = t[i + 1];
    return !l || !n || Math.abs((p.x - l.x) * (n.z - p.z) - (p.z - l.z) * (n.x - p.x)) > 1e-6;
  });
}

export const panjang = (t: readonly Titik[]) =>
  t.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - t[i].x, p.z - t[i].z), 0);

export type Belokan = { jenis: "kiri" | "kanan" | "pusing" | "lurus"; jarak: number };

/** Arahan seterusnya untuk pemandu yang menghala ke `heading`; `lurus` bermaksud terus sehingga tiba. */
export function belokanSeterusnya(laluan: readonly Titik[], heading: number): Belokan {
  const [a, b, c] = laluan;
  if (!a || !b) return { jenis: "lurus", jarak: 0 };
  const jarak = Math.hypot(b.x - a.x, b.z - a.z);
  if (jarak > 6) {
    const kosinus = ((b.x - a.x) * Math.sin(heading) + (b.z - a.z) * Math.cos(heading)) / jarak;
    if (kosinus < -0.5) return { jenis: "pusing", jarak: 0 };
    // Kenderaan masih melintang dengan jalan: masuk ke jalan itu dahulu, belokan seterusnya kemudian.
    if (kosinus < 0.5)
      return {
        jenis: -Math.cos(heading) * (b.x - a.x) + Math.sin(heading) * (b.z - a.z) > 0 ? "kanan" : "kiri",
        jarak: 0,
      };
  }
  if (!c) return { jenis: "lurus", jarak };
  // Kanan bagi arah (dx, dz) ialah (−dz, dx), sama seperti `toMinimap`.
  const kanan = -(b.z - a.z) * (c.x - b.x) + (b.x - a.x) * (c.z - b.z) > 0;
  return { jenis: kanan ? "kanan" : "kiri", jarak };
}
