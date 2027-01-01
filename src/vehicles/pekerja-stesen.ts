/**
 * Pekerja stesen minyak. Semasa syif ia mengelap pam, berehat di hujung pulau dan menerima bayaran tunai; di luar syif
 * ia masuk ke kedai dan tidak kelihatan. Pembayaran tidak pernah menunggunya: pam sentiasa boleh dipakai layan diri.
 */
import { type Titik, elakKenderaan } from "@/components/3d/player/elak-kenderaan";

export const SYIF_MULA = 7 * 60;
export const SYIF_TAMAT = 22 * 60;
export const bersyif = (minit: number): boolean => minit >= SYIF_MULA && minit < SYIF_TAMAT;

export type BabakPekerja = "tiada" | "jalan" | "lap" | "rehat" | "terima";
type Tempat = Titik & { arah: number };
export type Badan = Titik & { heading: number; w: number; l: number };

const LAJU = 1.25;
const LAMA: Record<"lap" | "rehat", number> = { lap: 11, rehat: 16 };
const PINTU: Tempat = { x: 0, z: -7.5, arah: 0 };
/** Setempat kepada stesen; `s` ialah pulau kiri (−1) atau kanan (1). */
const lap = (s: number): Tempat => ({ x: s * 2.98, z: 0.05, arah: (-s * Math.PI) / 2 });
const rehat = (s: number): Tempat => ({ x: s * 2.05, z: 2.15, arah: 0 });
/** Tempat pekerja berdiri untuk menerima wang, bagi pulau kanan. */
export const TERIMA = { x: 1.2, z: 1.2 } as const;
const terima = (s: number): Tempat => ({ x: s * TERIMA.x, z: TERIMA.z, arah: Math.PI });
/** Keluar dari pintu kedai melalui luar pulau, jauh dari lorong di antara dua pam. */
const DARI_PINTU: readonly Titik[] = [
  { x: 0, z: -6 },
  { x: 2.98, z: -3 },
];

export interface PekerjaStesen extends Tempat {
  babak: BabakPekerja;
  laju: number;
  t: number;
  sisi: number;
}
interface Dalaman extends PekerjaStesen {
  laluan: Titik[];
  tuju: { tempat: Tempat; babak: BabakPekerja };
}

export const pekerjaBaharu = (): Dalaman => ({
  ...PINTU,
  babak: "tiada",
  laju: 0,
  t: 0,
  sisi: 1,
  laluan: [],
  tuju: { tempat: PINTU, babak: "tiada" },
});

const didalam = (p: Titik, k: Badan, lebih: number) => {
  const [dx, dz] = [p.x - k.x, p.z - k.z];
  const [sin, cos] = [Math.sin(k.heading), Math.cos(k.heading)];
  return Math.abs(dx * cos - dz * sin) < k.w + lebih && Math.abs(dx * sin + dz * cos) < k.l + lebih;
};

/** Ada ruang untuk pekerja berdiri di sebelah pelanggan; jika tidak, pelanggan membayar pada pembaca kad. */
export const bolehTerima = (p: PekerjaStesen, sisi: number, kenderaan: Badan | null): boolean =>
  p.babak !== "tiada" && !(kenderaan && didalam(terima(sisi), kenderaan, 0.3));

/** Laluan luar mengelilingi hujung hadapan pulau, supaya tiada yang menembusi pam. */
function rancang(p: Titik, ke: Tempat, kenderaan: Badan | null): Titik[] {
  const titik: Titik[] = [];
  const dariBelakang = p.z < -2.5;
  const keBelakang = ke.z < -2.5;
  if (dariBelakang) titik.push(...DARI_PINTU);
  const mula = titik.at(-1) ?? p;
  const hujung = keBelakang ? { ...DARI_PINTU[1] } : ke;
  const seberang = Math.abs(mula.x - hujung.x) > 0.4;
  if (seberang && mula.z < 2) titik.push({ x: Math.sign(mula.x || 1) * (Math.abs(mula.x) > 2 ? 2.98 : 1.1), z: 2.2 });
  if (seberang && hujung.z < 2)
    titik.push({ x: Math.sign(hujung.x || 1) * (Math.abs(hujung.x) > 2 ? 2.98 : 1.1), z: 2.2 });
  titik.push(...(keBelakang ? [...DARI_PINTU].reverse() : []), ke);
  if (!kenderaan) return titik;
  let dari = p;
  return titik.flatMap((q) => {
    const ruas = elakKenderaan(dari, q, kenderaan, kenderaan.w, kenderaan.l);
    dari = q;
    return ruas;
  });
}

function tuju(p: Dalaman, tempat: Tempat, babak: BabakPekerja, kenderaan: Badan | null) {
  p.tuju = { tempat, babak };
  p.laluan = rancang(p, tempat, kenderaan);
  p.babak = "jalan";
  p.t = 0;
}

/**
 * Satu langkah. `panggil`: sisi pulau tempat pelanggan membayar tunai, atau 0. Kedudukan setempat kepada stesen.
 */
export function langkahPekerja(
  p: Dalaman,
  dt: number,
  minit: number,
  panggil: number,
  kenderaan: Badan | null = null,
): void {
  const kerja = bersyif(minit);
  p.t += dt;
  const keTerima = p.tuju.babak === "terima";
  if (kerja && panggil && p.babak !== "tiada" && !(keTerima && p.sisi === panggil)) {
    if (bolehTerima(p, panggil, kenderaan)) {
      p.sisi = panggil;
      tuju(p, terima(panggil), "terima", kenderaan);
    }
  } else if (keTerima && !panggil && p.babak === "terima") tuju(p, rehat(p.sisi), "rehat", kenderaan);
  else if (!kerja && p.babak !== "tiada" && p.tuju.babak !== "tiada") tuju(p, PINTU, "tiada", kenderaan);
  else if (kerja && p.babak === "tiada") tuju(p, rehat(p.sisi), "rehat", kenderaan);
  else if ((p.babak === "lap" || p.babak === "rehat") && p.t > LAMA[p.babak]) {
    if (p.babak === "rehat") tuju(p, lap(p.sisi), "lap", kenderaan);
    else {
      p.sisi = -p.sisi;
      tuju(p, rehat(p.sisi), "rehat", kenderaan);
    }
  }
  p.laju = 0;
  let baki = LAJU * dt;
  while (p.babak === "jalan" && baki > 0) {
    const q = p.laluan[0];
    if (!q) {
      p.babak = p.tuju.babak;
      p.arah = p.tuju.tempat.arah;
      p.t = 0;
      break;
    }
    const [dx, dz] = [q.x - p.x, q.z - p.z];
    const jauh = Math.hypot(dx, dz);
    const langkah = Math.min(baki, jauh);
    if (jauh > 1e-6) {
      p.arah = Math.atan2(dx, dz);
      p.x += (dx / jauh) * langkah;
      p.z += (dz / jauh) * langkah;
    }
    baki -= langkah;
    p.laju = LAJU;
    if (jauh - langkah < 1e-6) p.laluan.shift();
  }
}
