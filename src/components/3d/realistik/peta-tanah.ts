import { DATARAN, acaraKini } from "@/acara/acara";
import { mingguDipilih } from "@/minggu/giliran";
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
/**
 * Permukaan tanah rupa baharu — data tulen, dikira daripada susun atur sedia ada. Tiada pelanggaran di sini:
 * fail ini hanya menentukan ketinggian lukisan, bahan tanah dan tempat rumput tumbuh.
 */
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { FACTORY_BODY, INDUSTRIAL_ACCESS_Z, INDUSTRIAL_AREA, INDUSTRIAL_ZONES } from "@/world/industrial";
import { SUDUT_FOTO } from "@/world/sudut-foto";
import { arasStesen } from "../aras-asas";
import { blockPlacements, placementFootprint } from "../city-blocks";
import { buildingLayout } from "../city-layout";
import { edgePlacements } from "../edge-placements";
import { destinationHouses } from "../kenney-building-model";
import { neighbourhoods } from "../neighbourhood";
import { WORLD_RING } from "../road-tiles";
import { type Lapangan, cariLapangan } from "./lapangan";

/** Separuh lebar aspal; bebendul bermula di sini dan kaki lima berakhir 1.4 m selepasnya. */
export const TEPI_ASPAL = 4.7;
export const LEBAR_KAKI_LIMA = 1.4;
export const JEJARI_BUCU = 3;
export const SEPARUH_BLOK = 20 - TEPI_ASPAL;
export const Y = { aspal: 0.03, kakiLima: 0.15, lot: 0.02 };
export const TEPI_BANDAR = WORLD_RING + TEPI_ASPAL + LEBAR_KAKI_LIMA;
export const SEPARUH_JALAN_KILANG = 6.9;

export interface Turun {
  /** Pusat blok, sisi (0 = +z, 1 = +x, 2 = −z, 3 = −x), pusat sepanjang sisi dan separuh lebar. */
  bx: number;
  bz: number;
  sisi: 0 | 1 | 2 | 3;
  pusat: number;
  separuh: number;
}

/** Bebendul rendah di laluan masuk rumah, gudang dan stesen. */
export function laluanMasuk(): Turun[] {
  const blok = (v: number) => Math.floor(v / 40) * 40 + 20;
  const hasil: Turun[] = blockPlacements()
    .filter((p) => p.model.endsWith("/driveway-short"))
    .map((p) => ({ bx: blok(p.x), bz: blok(p.z), sisi: 0, pusat: p.x - blok(p.x), separuh: 2 }));
  hasil.push({ bx: 20, bz: 20, sisi: 2, pusat: 0, separuh: 4 });
  for (const s of [...FUEL_STATIONS.map((f) => ({ ...f, halfX: 7, halfZ: 4 })), ...CHARGE_STATIONS]) {
    const { x, z } = s.position;
    const [bx, bz] = [blok(x), blok(z)];
    const [dx, dz] = [x - bx, z - bz];
    if (Math.abs(dz) >= Math.abs(dx))
      hasil.push({ bx, bz, sisi: dz > 0 ? 0 : 2, pusat: dx, separuh: Math.min(s.halfX, 10) });
    else hasil.push({ bx, bz, sisi: dx > 0 ? 1 : 3, pusat: dz, separuh: s.halfZ });
  }
  for (const [x, z, jenis] of neighbourhoods)
    if (jenis === "parkir") hasil.push({ bx: x, bz: z, sisi: 0, pusat: 0, separuh: 5 });
  return hasil;
}

const masuk = laluanMasuk();
const halus = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Jarak bertanda ke segi empat berbucu bulat berpusat di asalan; positif di luar. */
export function jarakBlok(x: number, z: number, separuh = SEPARUH_BLOK, jejari = JEJARI_BUCU): number {
  const qx = Math.abs(x) - separuh + jejari;
  const qz = Math.abs(z) - separuh + jejari;
  // `hypot` hanya perlu di bucu; peta tanah memanggil fungsi ini lebih tiga juta kali.
  if (qx <= 0 || qz <= 0) return Math.max(qx, qz) - jejari;
  return Math.hypot(qx, qz) - jejari;
}

/** 1 di laluan masuk, 0 di bebendul biasa; cerun 0.9 m di kedua-dua sisi. */
export function rendah(bx: number, bz: number, x: number, z: number): number {
  let r = 0;
  for (const t of masuk) {
    if (t.bx !== bx || t.bz !== bz) continue;
    const [sepanjang, luar] = t.sisi % 2 === 0 ? [x, z * (t.sisi === 0 ? 1 : -1)] : [z, x * (t.sisi === 1 ? 1 : -1)];
    if (luar < SEPARUH_BLOK - 2.4) continue;
    r = Math.max(r, 1 - halus(t.separuh, t.separuh + 0.9, Math.abs(sepanjang - t.pusat)));
  }
  return r;
}

/** Dua jalan masuk kawasan industri dan jalan penghubungnya di x = 240. */
export function diJalanKilang(x: number, z: number, lebih = 0): boolean {
  const s = SEPARUH_JALAN_KILANG + lebih;
  const [za, zb] = [Math.min(...INDUSTRIAL_ACCESS_Z), Math.max(...INDUSTRIAL_ACCESS_Z)];
  if (x < TEPI_BANDAR) return false;
  return INDUSTRIAL_ACCESS_Z.some((l) => Math.abs(z - l) < s) || (Math.abs(x - 240) < s && z > za && z < zb);
}

/** Ketinggian permukaan yang dilukis di bawah kaki dan tayar, termasuk lantai simen stesen. */
export const tinggiPermukaan = (x: number, z: number): number => Math.max(tinggiTanah(x, z), arasStesen(x, z));

function tinggiTanah(x: number, z: number): number {
  const { center, width, depth } = WAREHOUSE;
  if (Math.abs(x - center.x) < width / 2 && Math.abs(z - center.z) < depth / 2) return 0.06;
  if (x > TEPI_BANDAR) return diJalanKilang(x, z) ? Y.aspal : Y.lot;
  const had = 7 * 20;
  const pusat = (v: number) => Math.max(-had, Math.min(had, Math.floor(v / 40) * 40 + 20));
  const [bx, bz] = [pusat(x), pusat(z)];
  const luar = Math.max(Math.abs(x), Math.abs(z)) - WORLD_RING;
  if (luar > 0) {
    const pagar = INDUSTRIAL_ACCESS_Z.some((l) => x > 0 && Math.abs(z - l) < 9);
    if (pagar) return Y.aspal;
    if (luar > TEPI_ASPAL + LEBAR_KAKI_LIMA) return tinggiBentuk(x, z);
    return Y.aspal + (Y.kakiLima - Y.aspal) * halus(TEPI_ASPAL - 0.12, TEPI_ASPAL + 0.12, luar);
  }
  const d = jarakBlok(x - bx, z - bz);
  if (d > 0.12) return Y.aspal;
  const atas = Y.kakiLima + (Y.aspal + 0.012 - Y.kakiLima) * rendah(bx, bz, x - bx, z - bz);
  if (d > -LEBAR_KAKI_LIMA) return Y.aspal + (atas - Y.aspal) * halus(0.12, -0.12, d);
  return Y.lot + (atas - Y.lot) * halus(-LEBAR_KAKI_LIMA - 0.2, -LEBAR_KAKI_LIMA, d);
}

/** Jarak dari kawasan rata (bandar, kilang dan sungai) ke titik di luarnya. */
export function jarakLuar(x: number, z: number): number {
  const dx = Math.max(-TEPI_BANDAR - x, x - 308, 0);
  const dz = Math.max(Math.abs(z) - TEPI_BANDAR, 0);
  return Math.hypot(dx, dz);
}

export const SUNGAI = { x: 188.5, separuh: 11 };

/** Rupa bumi di luar bandar: rata di tepi jalan, beralun, kemudian naik menjadi lereng berhutan. */
export function tinggiBentuk(x: number, z: number): number {
  const d = jarakLuar(x, z);
  let h = Y.lot;
  if (d > 0) {
    const alun =
      Math.sin(x * 0.052 + 1) * 0.9 + Math.cos(z * 0.047 + x * 0.021) * 1.1 + Math.sin(x * 0.11 - z * 0.09) * 0.4;
    const lereng = 15 + 8 * Math.sin(x * 0.017 + z * 0.011) + 5 * Math.sin(z * 0.029 - x * 0.013 + 2);
    h += halus(6, 70, d) * (alun * 0.6 + 0.9) + halus(z > 0 ? 75 : 48, 330, d) * lereng * 1.7;
  }
  // Sungai mengalir utara-selatan di sebelah timur, kecuali di kawasan kilang yang rata.
  const tebing = Math.abs(x - SUNGAI.x - Math.sin(z * 0.02) * 3 * halus(170, 240, Math.abs(z)));
  const adaSungai = Math.max(halus(-INDUSTRIAL_AREA.minZ + 1, -INDUSTRIAL_AREA.minZ + 9, -z), halus(11, 19, z));
  return h - (h + 1.25) * halus(SUNGAI.separuh + 2.5, SUNGAI.separuh - 4, tebing) * adaSungai;
}

/** Pokok teduhan di jalur rumput antara kaki lima dan laman. */
export function pokokTepiJalan(d: Uint8Array, pusat: readonly number[], elak: readonly { x: number; z: number }[]) {
  const hasil: { x: number; z: number }[] = [];
  const JALUR = SEPARUH_BLOK - LEBAR_KAKI_LIMA - 1;
  for (const bx of pusat)
    for (const bz of pusat)
      for (const sisi of [0, 1, 2, 3])
        for (const s of [-8.6, 0.4, 8.8]) {
          const [x, z] = [
            [s, JALUR],
            [JALUR, s],
            [s, -JALUR],
            [-JALUR, s],
          ][sisi];
          if (rendah(bx, bz, x, z) > 0) continue;
          const [px, pz] = [bx + x, bz + z];
          // Simen, laluan dan petak parkir kekal lapang; begitu juga pintu dan tiang.
          const keras = [-1, 0, 1].some((i) =>
            [-1, 0, 1].some((j) => bacaPeta(d, px + i, pz + j, 0) + bacaPeta(d, px + i, pz + j, 3) > 0.3),
          );
          if (keras || elak.some((p) => Math.hypot(p.x - px, p.z - pz) < 3.6)) continue;
          hasil.push({ x: px, z: pz });
        }
  return hasil;
}

/** Peta 2048×1536: R simen, G tanah/laluan, B tinggi rumput (di atas simen: kotoran pangkal dinding), A aspal petak parkir. */
export const PETA = { x: -180, z: -180, lebar: 492, dalam: 360, w: 2048, h: 1536 };

interface Tampal {
  saluran: 0 | 1 | 3;
  x: number;
  z: number;
  hx: number;
  hz: number;
  kuat?: number;
  /** Jalur kabur di tepi (m). */
  kabur?: number;
  /** Rumput liar tinggi di sekeliling tampalan. */
  liar?: number;
}

let petak: Lapangan[] | null = null;
/** Gelanggang, padang, kebun dan taman di tanah yang masih kosong. */
export function lapangan(): readonly Lapangan[] {
  petak ??= cariLapangan(tampalanAsas());
  return petak;
}

export function tampalan(): Tampal[] {
  const t = tampalanAsas();
  for (const l of lapangan()) {
    const [hx, hz] = l.putar ? [l.d / 2, l.w / 2] : [l.w / 2, l.d / 2];
    const letak = (dx: number, sx: number, sz: number, kabur: number, kuat: number, saluran: 0 | 1 = 1) =>
      t.push({
        saluran,
        x: l.x + (l.putar ? 0 : dx),
        z: l.z + (l.putar ? -dx : 0),
        hx: l.putar ? sz : sx,
        hz: l.putar ? sx : sz,
        kabur,
        kuat,
      });
    if (l.jenis === "badminton") t.push({ saluran: 0, x: l.x, z: l.z, hx: hx - 0.1, hz: hz - 0.1 });
    else if (l.jenis === "bola") {
      for (const s of [-1, 1]) letak(s * (l.w / 2 - 1.3), 0.9, 1.7, 1.4, 0.85);
      letak(0, 1.3, 1.3, 1.6, 0.6);
    } else letak(0, l.w / 2 - 0.2, l.d / 2 - 0.2, 0.7, l.jenis === "kebun" ? 0.95 : 0.6);
  }
  return t;
}

function tampalanAsas(): Tampal[] {
  const t: Tampal[] = [];
  // Dataran acara dikosongkan daripada rumput, gelanggang dan kebun.
  if (acaraKini() || mingguDipilih()?.jenis === "pasar")
    t.push({ saluran: 0, x: DATARAN.x, z: DATARAN.z + 1, hx: DATARAN.jejari + 0.3, hz: DATARAN.jejari + 1.3 });
  for (const { x, z, pejal, berdiri } of SUDUT_FOTO)
    t.push({ saluran: 0, x, z: (z + berdiri.z) / 2, hx: pejal.w / 2 + 0.9, hz: (berdiri.z - z + pejal.d) / 2 + 0.8 });
  const kotak = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, lebih: number, kuat = 1) =>
    t.push({
      saluran: 0,
      x: (b.minX + b.maxX) / 2,
      z: (b.minZ + b.maxZ) / 2,
      hx: (b.maxX - b.minX) / 2 + lebih,
      hz: (b.maxZ - b.minZ) / 2 + lebih,
      kuat,
      liar: 1,
    });
  for (const p of blockPlacements()) {
    if (p.model.endsWith("/driveway-short")) t.push({ saluran: 0, x: p.x, z: p.z + 0.4, hx: 1.9, hz: 3.4 });
    else if (p.solid && p.h > 2 && !p.model.includes("car-kit")) {
      kotak(placementFootprint(p), 0.7);
      // Deretan kedai: laman depan bersimen hingga ke kaki lima. Rumah: denai dari pintu.
      const [s, c] = [Math.sin(p.rotY), Math.cos(p.rotY)];
      if (p.model.includes("commercial"))
        t.push({
          saluran: 0,
          x: p.x + s * 8,
          z: p.z + c * 8,
          hx: Math.abs(c) * 3.6 + Math.abs(s) * 5.4,
          hz: Math.abs(s) * 3.6 + Math.abs(c) * 5.4,
        });
      else {
        const jauh = p.d / 2 + 2.6;
        t.push({
          saluran: 1,
          x: p.x + s * jauh,
          z: p.z + c * jauh,
          hx: Math.abs(c) * 0.75 + Math.abs(s) * 3,
          hz: Math.abs(s) * 0.75 + Math.abs(c) * 3,
          kabur: 0.5,
          kuat: 0.9,
        });
      }
    }
  }
  for (const b of buildingLayout()) {
    t.push({ saluran: 0, x: b.x, z: b.z, hx: b.width / 2 + 1.7, hz: b.depth / 2 + 1.7, liar: 1 });
    t.push({ saluran: 0, x: b.x, z: b.z, hx: 0.9, hz: 14, kuat: 0.9 });
  }
  for (const h of destinationHouses()) {
    t.push({ saluran: 0, x: h.x, z: h.z, hx: h.w / 2 + 1, hz: h.d / 2 + 1, liar: 1 });
    const hadapan = Math.floor(h.z / 40) * 40 + 34;
    const lebar = h.kind === "rumah" ? 1.5 : Math.min(h.w / 2 + 0.6, 4.2);
    t.push({ saluran: 0, x: h.x, z: (h.z + hadapan) / 2, hx: lebar, hz: (hadapan - h.z) / 2 });
  }
  const g = WAREHOUSE;
  t.push({ saluran: 0, x: g.center.x, z: g.center.z - 2, hx: g.width / 2 + 2.6, hz: g.depth / 2 + 6 });
  for (const f of FUEL_STATIONS) t.push({ saluran: 0, x: f.position.x, z: f.position.z - 1, hx: 13, hz: 7 });
  for (const f of CHARGE_STATIONS)
    t.push({ saluran: 0, x: f.position.x, z: f.position.z, hx: f.halfX + 2.4, hz: f.halfZ + 2.4 });
  for (const [x, z, jenis] of neighbourhoods) {
    if (jenis === "parkir") t.push({ saluran: 3, x, z: z + 2, hx: 9.4, hz: 12 });
    else if (jenis === "taman") t.push({ saluran: 1, x, z, hx: 8, hz: 5.4, kabur: 0.4 });
    else if (jenis === "padang") {
      for (const s of [-1, 1]) t.push({ saluran: 1, x: x + s * 9, z, hx: 1.6, hz: 2.4, kabur: 1.6, kuat: 0.8 });
      t.push({ saluran: 1, x, z, hx: 1.6, hz: 1.6, kabur: 1.6, kuat: 0.6 });
    } else {
      t.push({ saluran: 0, x, z: z + 0.5, hx: jenis === "gerai" ? 4.6 : 7, hz: 5.2, liar: 0.7 });
      t.push({ saluran: 0, x, z: z + 9, hx: 1.5, hz: 5.4 });
    }
  }
  // Halaman kilang: simen di sekeliling bangunan hingga ke jalan, rumput di baki lot.
  for (const { lot } of INDUSTRIAL_ZONES)
    if (lot) t.push({ saluran: 0, x: lot.x, z: lot.z, hx: FACTORY_BODY.width / 2 + 5, hz: FACTORY_BODY.depth / 2 + 9 });
  return t;
}

export function buatPetaTanah(): Uint8Array {
  const { w, h, x: x0, z: z0, lebar, dalam } = PETA;
  const d = new Uint8Array(w * h * 4);
  const [mx, mz] = [w / lebar, h / dalam];
  const jalanan = new Uint8Array(w * h);
  const pusat = (v: number) => Math.max(-140, Math.min(140, Math.floor(v / 40) * 40 + 20));
  for (let j = 0; j < h; j++) {
    const z = z0 + (j + 0.5) / mz;
    const pz = z - pusat(z);
    const [alunZ, kosZ] = [Math.sin(z * 0.23) * 2, Math.cos(z * 0.27)];
    for (let i = 0; i < w; i++) {
      const x = x0 + (i + 0.5) / mx;
      // Jalan dan kaki lima tidak ditumbuhi rumput.
      if (Math.max(Math.abs(x), Math.abs(z)) < TEPI_BANDAR + 0.1) {
        if (jarakBlok(x - pusat(x), pz) > -LEBAR_KAKI_LIMA - 0.1) {
          jalanan[j * w + i] = 1;
          continue;
        }
      } else if (diJalanKilang(x, z, 0.7)) continue;
      // Rumput pendek di laman, lebih panjang di tanah lapang dan di luar bandar.
      const luar = Math.max(Math.abs(x), Math.abs(z)) > TEPI_BANDAR;
      const b = 0.4 + 0.16 * Math.sin(x * 0.31 + alunZ) * kosZ + (luar ? 0.28 : 0);
      d[(j * w + i) * 4 + 2] = b * 255;
    }
  }
  const lot = new Set(neighbourhoods.filter((n) => n[2] === "padang").map(([x, z]) => `${x}|${z}`));
  for (const kunci of lot) {
    const [px, pz] = kunci.split("|").map(Number);
    cat(px, pz, 11, 8, 0.6, (k, f) => {
      d[k + 2] = d[k + 2] * (1 - f) + 40 * f;
    });
  }
  function cat(x: number, z: number, hx: number, hz: number, kabur: number, tulis: (k: number, f: number) => void) {
    const [i0, i1] = [x - hx - kabur, x + hx + kabur].map((v) => Math.round((v - x0) * mx));
    const [j0, j1] = [z - hz - kabur, z + hz + kabur].map((v) => Math.round((v - z0) * mz));
    for (let j = Math.max(0, j0); j <= Math.min(h - 1, j1); j++)
      for (let i = Math.max(0, i0); i <= Math.min(w - 1, i1); i++) {
        const dx = Math.abs(x0 + (i + 0.5) / mx - x) - hx;
        const dz = Math.abs(z0 + (j + 0.5) / mz - z) - hz;
        const f = 1 - halus(-kabur * 0.5, kabur * 0.5, Math.max(dx, dz));
        if (f > 0) tulis((j * w + i) * 4, f);
      }
  }
  const semua = tampalan();
  for (const t of semua)
    if (t.liar)
      cat(t.x, t.z, t.hx + 0.55, t.hz + 0.55, 0.5, (k, f) => {
        if (d[k + 2] > 0) d[k + 2] = Math.max(d[k + 2], 215 * f * (t.liar ?? 0));
      });
  for (const t of semua)
    cat(t.x, t.z, t.hx, t.hz, t.kabur ?? 0.3, (k, f) => {
      d[k + t.saluran] = Math.max(d[k + t.saluran], 255 * f * (t.kuat ?? 1));
      d[k + 2] *= 1 - f * (t.saluran === 1 ? 0.92 : 1);
    });
  // Simen di pangkal dinding sentiasa lebih gelap: percikan hujan, lumut dan bayang sentuh.
  const dinding = [
    ...buildingLayout().map((b) => [b.x, b.z, b.width / 2, b.depth / 2]),
    ...destinationHouses().map((h) => [h.x, h.z, h.w / 2, h.d / 2]),
    ...blockPlacements()
      .filter((p) => p.solid && p.h > 2 && !p.model.includes("car-kit"))
      .map(placementFootprint)
      .map((k) => [(k.minX + k.maxX) / 2, (k.minZ + k.maxZ) / 2, (k.maxX - k.minX) / 2, (k.maxZ - k.minZ) / 2]),
  ];
  for (const [x, z, hx, hz] of dinding)
    cat(x, z, hx + 0.4, hz + 0.4, 0.9, (k, f) => {
      if (d[k] > 235 && !jalanan[k / 4]) d[k + 2] = Math.max(d[k + 2], 255 * f);
    });
  // Pokok: tanah gondol dan daun luruh di pangkal.
  for (const p of [...blockPlacements(), ...edgePlacements()])
    if (p.model.includes("/tree-") && Math.abs(p.z) < TEPI_BANDAR)
      cat(p.x, p.z, 0.45, 0.45, 1.5, (k, f) => {
        if (d[k] < 90) d[k + 1] = Math.max(d[k + 1], 190 * f);
        d[k + 2] *= 1 - 0.7 * f;
      });
  return d;
}

export function bacaPeta(d: Uint8Array, x: number, z: number, saluran: number): number {
  const i = Math.floor(((x - PETA.x) / PETA.lebar) * PETA.w);
  const j = Math.floor(((z - PETA.z) / PETA.dalam) * PETA.h);
  if (i < 0 || j < 0 || i >= PETA.w || j >= PETA.h) return saluran === 2 ? 0.7 : 0;
  return d[(j * PETA.w + i) * 4 + saluran] / 255;
}
