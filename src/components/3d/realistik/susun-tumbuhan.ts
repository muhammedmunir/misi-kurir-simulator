/** Tempat setiap pokok dan semak rupa baharu — data tulen, berasaskan susunan pokok sedia ada. */
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { INDUSTRIAL_ACCESS_Z, INDUSTRIAL_ZONES, isIndustrialPosition } from "@/world/industrial";
import { PAPAN_IKLAN } from "@/world/papan-iklan";
import * as THREE from "three";
import { cameraObstacles } from "../camera-collision";
import { blockPlacements } from "../city-blocks";
import { edgePlacements } from "../edge-placements";
import type { Rect } from "../world-collision";
import { worldLamps } from "../world-lamps";
import { rawak } from "./bahan";
import { PUSAT_BLOK } from "./jalan";
import { SUNGAI, TEPI_BANDAR, bacaPeta, pokokTepiJalan, tinggiBentuk } from "./peta-tanah";
import type { SemuaJenis, Tapak } from "./pokok";

export type Susunan = Record<keyof SemuaJenis, Tapak[]>;
const RONA_SEMAK = ["#ffffff", "#e6ffd0", "#d8f0c0", "#ff6fae", "#ffb06a", "#ffffff", "#c8e6b8"];

/** Jarak ke dinding bangunan terdekat (m). */
function jarakDinding() {
  const dinding = cameraObstacles().filter((o) => o.maxY > 2.4);
  return (x: number, z: number) => {
    let d = Number.POSITIVE_INFINITY;
    for (const o of dinding)
      d = Math.min(d, Math.hypot(Math.max(o.minX - x, x - o.maxX, 0), Math.max(o.minZ - z, z - o.maxZ, 0)));
    return d;
  };
}
/** Jejari silara bagi setiap meter tinggi pokok. */
const SILARA = { hujan: 0.62, angsana: 0.46, kelapa: 0.36 } as const;

/** Garis pandang pemandu ke papan iklan, dari jalan di sebelahnya pada kedua-dua hala. */
const PANDANG_PAPAN = PAPAN_IKLAN.flatMap(({ x, z }) =>
  [-30, 30].map((dx) => new THREE.Line3(new THREE.Vector3(x, 0, z), new THREE.Vector3(x + dx, 0, z + 9.6))),
);
/** Silara yang lebih dekat daripada ini (m) menutup tulisan papan. */
const SILARA_PAPAN = 5;
const titik = new THREE.Vector3();
const dekat = new THREE.Vector3();
const menutupPapan = ({ x, z }: Tapak) =>
  PANDANG_PAPAN.some((l) => l.closestPointToPoint(titik.set(x, 0, z), true, dekat).distanceTo(titik) < SILARA_PAPAN);

/** Batang pokok yang boleh dicapai pemain. Hutan dan ladang berada di luar sempadan dunia. */
export const batangPokok = ({ hujan, angsana, kelapa }: Pick<Susunan, "hujan" | "angsana" | "kelapa">): Rect[] =>
  [hujan, angsana, kelapa].flatMap((senarai, i) =>
    senarai
      .filter(({ x, z }) => (Math.abs(x) < TEPI_BANDAR && Math.abs(z) < TEPI_BANDAR) || isIndustrialPosition({ x, z }))
      .map(({ x, z }) => {
        const r = i === 0 ? 0.3 : 0.2;
        return { minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r };
      }),
  );

export function susunTumbuhan(peta: Uint8Array): Susunan {
  const r = rawak(4711);
  const s: Susunan = { hujan: [], angsana: [], rimba: [], kelapa: [], sawit: [], semak: [] };
  const rona = (a = 0.82, b = 1.16) => {
    const v = a + r() * (b - a);
    return new THREE.Color(v * (0.94 + r() * 0.16), v, v * (0.85 + r() * 0.2));
  };
  const letak = (jenis: keyof Susunan, x: number, z: number, tinggi: number, warna = rona()) =>
    s[jenis].push({ x, z, y: tinggiBentuk(x, z), tinggi, putar: r() * 6.28, warna });

  const dinding = jarakDinding();
  /** Pokok bandar dikecilkan supaya silaranya tidak menembusi dinding; jika terlalu sempit, ia menjadi semak. */
  const tanam = (jenis: keyof typeof SILARA, x: number, z: number, tinggi: number) => {
    const ruang = dinding(x, z) + 0.5;
    if (ruang > tinggi * SILARA[jenis]) return letak(jenis, x, z, tinggi);
    const kecil = ruang / SILARA.angsana;
    if (kecil >= 3.4) letak("angsana", x, z, kecil);
    else if (ruang > 1) letak("semak", x, z, Math.min(1.7, ruang));
  };

  const pokok = [...blockPlacements(), ...edgePlacements()].filter(
    (p) => p.model.includes("/tree-") && Math.abs(p.z) < TEPI_BANDAR,
  );
  for (const p of pokok) {
    if (p.model.endsWith("tree-large")) tanam(r() < 0.45 ? "hujan" : "angsana", p.x, p.z, p.h * (1.25 + r() * 0.45));
    else if (r() < 0.42) tanam("kelapa", p.x, p.z, 7 + r() * 3.4);
    else tanam("angsana", p.x, p.z, 5 + r() * 2.6);
  }

  const jalanan = pokokTepiJalan(peta, PUSAT_BLOK, [
    ...pokok,
    ...worldLamps(),
    ...DELIVERY_ZONES.map((d) => d.position),
  ]);
  for (const p of jalanan) {
    if (r() < 0.24) continue;
    const j = r();
    if (j < 0.34) tanam("hujan", p.x, p.z, 7.5 + r() * 2.5);
    else if (j < 0.86) tanam("angsana", p.x, p.z, 6.4 + r() * 2.4);
    else tanam("kelapa", p.x, p.z, 8 + r() * 3);
  }

  // Dibuang selepas disusun, supaya pokok lain kekal di tempatnya.
  for (const jenis of ["hujan", "angsana", "kelapa"] as const) s[jenis] = s[jenis].filter((t) => !menutupPapan(t));

  // Semak dan bunga kertas rapat ke dinding, di jalur yang dibiarkan liar oleh peta tanah.
  const pintu = DELIVERY_ZONES.map((z) => z.position);
  for (const bx of PUSAT_BLOK)
    for (const bz of PUSAT_BLOK) {
      let ada = 0;
      for (let cuba = 0; cuba < 90 && ada < 7; cuba++) {
        const [x, z] = [bx + (r() - 0.5) * 27, bz + (r() - 0.5) * 27];
        const liar = bacaPeta(peta, x, z, 2);
        if (liar < 0.72 || bacaPeta(peta, x, z, 0) > 0.15 || bacaPeta(peta, x, z, 1) > 0.2) continue;
        if (pintu.some((p) => Math.hypot(p.x - x, p.z - z) < 3.4)) continue;
        letak("semak", x, z, 0.75 + r() * 0.95, new THREE.Color(RONA_SEMAK[Math.floor(r() * RONA_SEMAK.length)]));
        ada++;
      }
    }

  // Ladang sawit di selatan, bersusun tiga segi.
  for (let baris = 0; baris < 9; baris++)
    for (let lajur = 0; lajur < 37; lajur++) {
      const x = -164 + lajur * 8.8 + (baris % 2) * 4.4 + (r() - 0.5) * 0.7;
      const z = TEPI_BANDAR + 8 + baris * 7.7 + (r() - 0.5) * 0.7;
      if (Math.abs(x - SUNGAI.x) > SUNGAI.separuh + 7) letak("sawit", x, z, 5 + r() * 1.5, rona(0.86, 1.1));
    }

  const sungai = (x: number, z: number) =>
    Math.abs(x - SUNGAI.x) < SUNGAI.separuh + 6 && !isIndustrialPosition({ x, z });
  const tolak = (x: number, z: number) =>
    sungai(x, z) ||
    (z > TEPI_BANDAR && z < TEPI_BANDAR + 74 && x > -172 && x < 172) ||
    (x > 166 && x < 306 && z > -154 && z < 14);

  // Pokok berselerak di padang tepi bandar dan di seberang sungai.
  for (let i = 0; i < 170; i++) {
    const timur = i % 3 === 0;
    const x = timur ? 206 + r() * 98 : -TEPI_BANDAR - 4 - r() * 34 + (i % 3 === 1 ? 0 : r() * 330);
    const z = timur ? 22 + r() * 140 : i % 3 === 1 ? (r() - 0.5) * 340 : -TEPI_BANDAR - 4 - r() * 20;
    if (tolak(x, z) || (Math.abs(x) < TEPI_BANDAR + 3.5 && Math.abs(z) < TEPI_BANDAR + 3.5)) continue;
    const j = r();
    if (j < 0.3) letak("hujan", x, z, 9 + r() * 5);
    else if (j < 0.65) letak("angsana", x, z, 6.5 + r() * 4);
    else if (j < 0.8) letak("kelapa", x, z, 8 + r() * 4);
    else letak("semak", x, z, 1 + r() * 1.6);
  }

  // Pokok teduhan di sepanjang lot kilang, jauh dari jalan dan bangunan.
  for (let i = 0; i < 60; i++) {
    const [x, z] = [176 + r() * 126, -148 + r() * 156];
    if (Math.abs(x - 240) < 11 || INDUSTRIAL_ACCESS_Z.some((l) => Math.abs(z - l) < 11)) continue;
    if (Math.abs(x - 200) < 18 && Math.abs(z + 11) < 14) continue;
    if (INDUSTRIAL_ZONES.some(({ lot }) => lot && Math.abs(lot.x - x) < 19 && Math.abs(lot.z - z) < 21)) continue;
    const j = r();
    if (j < 0.6) letak("angsana", x, z, 5.5 + r() * 3);
    else if (j < 0.75) letak("kelapa", x, z, 7 + r() * 3);
    else letak("semak", x, z, 0.9 + r());
  }

  // Hutan: tepinya berlekuk dan bersemak, kemudian memanjat lereng ke kejauhan.
  for (let i = 0; i < 9500; i++) {
    const d = 20 + r() ** 1.75 * 330;
    const u = r() * (2 * (474 + 332) + 2 * Math.PI * d);
    // Titik di sepanjang keliling segi empat bandar yang dikembangkan sejauh d.
    let x: number;
    let z: number;
    if (u < 474) [x, z] = [-166 + u, -166 - d];
    else if (u < 948) [x, z] = [-166 + u - 474, 166 + d];
    else if (u < 1280) [x, z] = [-166 - d, -166 + u - 948];
    else if (u < 1612) [x, z] = [308 + d, -166 + u - 1280];
    else {
      const a = (u - 1612) / d;
      const [c, n] = [Math.cos(a), Math.sin(a)];
      [x, z] = [(c > 0 ? 308 : -166) + c * d, (n > 0 ? 166 : -166) + n * d];
    }
    const lekuk = 9 * Math.sin(x * 0.045) + 7 * Math.sin(z * 0.058 + 2) + 5 * Math.sin((x + z) * 0.13);
    if (d < 32 + lekuk || tolak(x, z)) continue;
    const tepi = d < 46 + lekuk;
    const j = r();
    if (tepi && j < 0.4) letak("semak", x, z, 1.8 + r() * 2.6, rona(0.7, 1.05));
    else if (j < 0.62) letak("rimba", x, z, (tepi ? 7 : 11) + r() * 8, rona(0.62, 1.12));
    else if (j < 0.84) letak("angsana", x, z, 9 + r() * 7, rona(0.66, 1.12));
    else if (j < 0.95) letak("hujan", x, z, 13 + r() * 8, rona(0.7, 1.1));
    else letak("kelapa", x, z, 11 + r() * 5, rona(0.75, 1.05));
  }
  return s;
}
