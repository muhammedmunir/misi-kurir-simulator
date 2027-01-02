/**
 * Bantuan memandu untuk kawalan sentuh. Papan kekunci tidak melaluinya, dan fizik kenderaan tidak berubah: modul ini
 * hanya melaraskan minyak, brek dan stereng seperti yang dibuat oleh penunggang sebenar.
 */
import { JALAN } from "@/navigation/laluan";
import type { TujuPandu } from "@/navigation/tuju-pandu";
import { type Chassis, kadarBelok } from "@/vehicles/motor-physics";
import { ROAD_WIDTH } from "../road-tiles";
import type { Rect } from "../world-collision";
import type { PlayerInput } from "./input";

/** Hendal yang ditolak dengan ibu jari mengekalkan laju bandar (50 km/j); pedal minyak melepasi had ini. */
export const LAJU_BANDAR = 14;
/** Di atas rumput, kaki lima dan halaman, hendal menahan laju di bawah had yang menjatuhkan penunggang (34 km/j). */
export const LAJU_HALAMAN = 7;
/** Laju semasa stereng dipusing penuh: cukup perlahan untuk membelok di simpang dua lorong. */
export const LAJU_SELEKOH = 6.2;
/** Sudut (rad) dari paksi jalan yang masih diluruskan apabila ibu jari di tengah. */
const LURUS = 0.6;
const LAJU_LURUS = 3;
/** Ibu jari dileret melebihi ini sebelum simpang bermaksud "belok di sini"; kurang daripadanya ialah menukar lorong. */
const NIAT = 0.4;
/** Tengah lorong kiri dari garis tengah jalan (m). */
const LORONG = 3;
const SEPARUH = ROAD_WIDTH / 2;
/** Laluan masuk dari jalan z = 0 ke halaman gudang: dibelok seperti simpang, tetapi tiada lorong. */
const MASUK_GUDANG = { ax: "z", v: 20, a: 0, b: 10 } as const;

const had = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lilit = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

type Motor = { x: number; z: number; heading: number; speed: number };

/** Selekoh yang sedang diambil: menuju lorong kiri pada jalan `v` yang selari dengan paksi `ax`. */
interface Selekoh {
  ax: "x" | "z";
  lorong: number;
  /** Arah (rad) selepas membelok. */
  arah: number;
  /** −1 kiri, 1 kanan. */
  sisi: number;
  siap: boolean;
  /** Masa (s) sejak selekoh siap. */
  tahan: number;
  /** Ibu jari sudah kembali ke tengah; leretan berikutnya ialah arahan baharu. */
  lepas?: boolean;
}
export interface KeadaanBantu {
  selekoh: Selekoh | null;
  /** Sudut (rad) yang sudah dipusing sejak ibu jari dileret, untuk mengenali pusingan U. */
  pusing: number;
  arah: number;
}
export const keadaanBantu = (): KeadaanBantu => ({ selekoh: null, pusing: 0, arah: 0 });
/** Pusingan melebihi ini bermaksud pemain mahu berpatah balik. */
const PUSINGAN_U = 2;
/** Di luar jarak ini (m) dari garis tengah, kenderaan sudah menghampiri bahu jalan. */
const TEPI_LORONG = 4.8;
/** Kaki lima masih dikira tepi jalan sehingga jarak ini (m). */
const KAKI_LIMA = 10;

/** Jalan selari `ax` yang garis tengahnya dalam `lebar` meter dari kenderaan. */
const jalanDi = (p: Motor, ax: "x" | "z", lebar = SEPARUH) =>
  JALAN.find((j) => {
    const [sisi, sepanjang] = j.ax === "x" ? [p.z, p.x] : [p.x, p.z];
    return j.ax === ax && Math.abs(sisi - j.v) < lebar && sepanjang > j.a - SEPARUH && sepanjang < j.b + SEPARUH;
  });

/** Jarak (m) titik itu di luar tepi jalan terdekat; negatif di atas jalan. */
function luarJalan(p: { x: number; z: number }): number {
  let lebih = Number.POSITIVE_INFINITY;
  for (const j of JALAN) {
    const [sisi, sepanjang] = j.ax === "x" ? [p.z, p.x] : [p.x, p.z];
    lebih = Math.min(lebih, Math.max(Math.abs(sisi - j.v), j.a - sepanjang, sepanjang - j.b) - SEPARUH);
  }
  return lebih;
}

/**
 * 0 selagi kenderaan kekal di atas jalan, 1 apabila ia di tepi atau sedang menuju ke situ. Titik dekat diperiksa satu demi
 * satu supaya motor yang memotong bucu simpang nampak tiangnya, bukan hanya jalan di sebelah sana. Laju yang bakal
 * dicapai diambil kira: motor yang bertolak serong dari petak tidak sempat memecut ke tiang di bahu jalan.
 */
function menghalaKeluar({ x, z, heading, speed }: Motor): number {
  const laju = Math.max(speed, Math.min(speed + 3, 8));
  const di = (saat: number) =>
    luarJalan({ x: x + Math.sin(heading) * laju * saat, z: z + Math.cos(heading) * laju * saat });
  return had(Math.max(di(0) + 1, di(0.25) + 1.5, di(0.5) + 1.5, (di(0.8) - 0.5) / 1.5), 0, 1);
}

/** Separuh lebar dan hidung dari pusat (m) badan yang dipandu, dengan sedikit ruang. */
const BADAN: Record<Chassis, readonly [number, number]> = {
  motor: [0.6, 1],
  kereta: [1.1, 2.3],
  van: [1.2, 2.7],
  lori: [1.3, 3.5],
};
/** Nyahpecutan selesa (m/s²), ruang di belakang kereta hadapan (m), dan laju merangkak supaya pemain tidak tersekat. */
const IKUT = { brek: 5, ruang: 2.5, rangkak: 2 };

/** Laju yang masih sempat berhenti sebelum kereta atau pejalan kaki di hadapan. */
function lajuIkut(m: Motor, casis: Chassis, halangan: readonly Rect[]): number {
  const [separuh, hidung] = BADAN[casis];
  const ux = Math.sin(m.heading);
  const uz = Math.cos(m.heading);
  let jarak = Number.POSITIVE_INFINITY;
  for (const r of halangan) {
    const [x1, x2] = [(r.minX - separuh - m.x) / ux, (r.maxX + separuh - m.x) / ux];
    const [z1, z2] = [(r.minZ - separuh - m.z) / uz, (r.maxZ + separuh - m.z) / uz];
    const masuk = Math.max(Math.min(x1, x2), Math.min(z1, z2));
    // Di sisi atau di belakang: bukan kereta yang diikut.
    if (masuk > 0 && masuk < Math.min(Math.max(x1, x2), Math.max(z1, z2))) jarak = Math.min(jarak, masuk - hidung);
  }
  return Math.max(IKUT.rangkak, Math.sqrt(2 * IKUT.brek * Math.max(0, jarak - IKUT.ruang)));
}

/** Menghampiri petak: nyahpecutan (m/s²), laju apabila tiba (m/s), dan jarak (m) laju itu sudah dicapai. */
const TIBA = { brek: 2.5, laju: 4.5, awal: 4, sisi: 14 };

/** Laju yang membolehkan brek hendal menghentikan kenderaan di petak yang dituju. */
function lajuTiba(m: Motor, tuju: TujuPandu | null): number {
  if (!tuju) return Number.POSITIVE_INFINITY;
  const [dx, dz] = [tuju.x - m.x, tuju.z - m.z];
  const maju = dx * Math.sin(m.heading) + dz * Math.cos(m.heading);
  const sisi = Math.abs(dx * Math.cos(m.heading) - dz * Math.sin(m.heading));
  // Sudah melepasi petak, atau petak itu di jalan lain.
  if (maju < -1 || sisi > TIBA.sisi) return Number.POSITIVE_INFINITY;
  return Math.sqrt(TIBA.laju ** 2 + 2 * TIBA.brek * Math.max(0, Math.hypot(dx, dz) - TIBA.awal));
}

/** Arah paksi terdekat, paksi jalannya, dan sisi kiri pemandu pada paksi itu. */
function paksiKini(heading: number) {
  const arah = Math.round(heading / (Math.PI / 2)) * (Math.PI / 2);
  const ex = Math.round(Math.sin(arah));
  // Kiri bagi arah (dx, dz) ialah (dz, −dx).
  return { arah, ax: ex ? ("x" as const) : ("z" as const), kiri: ex ? -ex : Math.round(Math.cos(arah)) };
}

/** Lori membelok paling lebar, jadi ia masuk simpang lebih perlahan. */
const lajuSelekoh = (casis: Chassis) => (casis === "lori" ? 4.8 : LAJU_SELEKOH);

/** Jejari selekoh bagi casis ini, dengan sedikit baki stereng untuk membetulkan arah. */
const jejari = (laju: number, casis: Chassis) =>
  Math.max(laju, 1) / kadarBelok(Math.max(laju, 1), casis) / (casis === "lori" ? 0.95 : 0.85);

/** Jalan seterusnya yang boleh dibelok ke arah `sisi`, jika simpangnya cukup dekat. */
function cariSelekoh(m: Motor, sisi: number, casis: Chassis, puncak: number): Selekoh | null {
  const paksi = Math.round(m.heading / (Math.PI / 2)) * (Math.PI / 2);
  if (Math.abs(lilit(m.heading - paksi)) > 0.5) return null;
  const dx = Math.round(Math.sin(paksi));
  const dz = Math.round(Math.cos(paksi));
  const ax = dx ? "x" : "z";
  if (!jalanDi(m, ax)) return null;
  const arah = paksi - (sisi * Math.PI) / 2;
  const ex = Math.round(Math.sin(arah));
  const ez = Math.round(Math.cos(arah));
  // Kiri bagi arah (dx, dz) ialah (dz, −dx).
  const kiri = ex ? -ex : ez;
  const r = jejari(Math.min(lajuSelekoh(casis), puncak), casis);
  let pilih: Selekoh | null = null;
  let dekat = Number.POSITIVE_INFINITY;
  for (const j of [...JALAN, MASUK_GUDANG]) {
    if (j.ax === ax) continue;
    const masuk = j === MASUK_GUDANG;
    const [kini, sepanjang, maju, keluar] = ax === "x" ? [m.x, m.z, dx, ez] : [m.z, m.x, dz, ex];
    // Jalan itu mesti bersambung ke arah yang dipilih.
    if (sepanjang < j.a - SEPARUH || sepanjang > j.b + SEPARUH) continue;
    if (masuk ? keluar < 0 : keluar > 0 ? j.b - sepanjang < ROAD_WIDTH : sepanjang - j.a < ROAD_WIDTH) continue;
    const lorong = masuk ? j.v : j.v + kiri * LORONG;
    const baki = (lorong - kini) * maju;
    // Terlepas sedikit masih boleh diambil; terlalu jauh bermaksud pemain hanya menukar lorong.
    if (baki < -2 || baki - r > had(m.speed * 1.7, 6, 15) || baki >= dekat) continue;
    dekat = baki;
    pilih = { ax: ax === "x" ? "z" : "x", lorong, arah, sisi, siap: false, tahan: 0 };
  }
  return pilih;
}

/** Stereng ke arah `tuju`; bahagian kadar belok yang diperlukan untuk menutup ralat itu. */
const halaTuju = (m: Motor, tuju: number, kuat: number) => had(lilit(m.heading - tuju) * kuat, -1, 1);

export function bantuPandu(
  input: PlayerInput,
  motor: Motor,
  lajuPuncak: number,
  casis: Chassis = "motor",
  dt = 1 / 60,
  keadaan: KeadaanBantu = keadaanBantu(),
  halangan: readonly Rect[] = [],
  tuju: TujuPandu | null = null,
): PlayerInput {
  // Brek perlahan pada hendal mengekalkan selekoh; brek cemas dan undur membatalkannya.
  if (!input.sentuh || input.brake || input.forward < -0.5 || (input.forward < 0 && motor.speed < 1)) {
    Object.assign(keadaan, keadaanBantu());
    return input;
  }
  let { forward, right } = input;
  const { speed, heading } = motor;
  const leret = Math.abs(right);
  let s = keadaan.selekoh;

  // Papan arah menyuruh berpusing balik: stereng penuh ialah pusingan U, bukan selekoh ke simpang sebelah. Kereta tidak
  // muat berpusing dalam satu jalan.
  if (!s && leret > NIAT && speed > 1 && !(tuju?.pusing && casis === "motor"))
    s = cariSelekoh(motor, Math.sign(right), casis, lajuPuncak);
  const putar = Math.abs(lilit(heading - keadaan.arah));
  keadaan.pusing = !s && leret > NIAT && putar < 0.5 ? keadaan.pusing + putar : 0;
  keadaan.arah = heading;
  if (!s && keadaan.pusing > PUSINGAN_U) {
    // Pusingan U: luruskan ke lorong kiri arah yang bertentangan walaupun ibu jari dilepaskan lewat.
    const { arah, ax, kiri } = paksiKini(heading);
    const jalan = jalanDi(motor, ax, KAKI_LIMA);
    if (jalan && Math.abs(lilit(heading - arah)) < 1.2)
      s = { ax, lorong: jalan.v + kiri * LORONG, arah, sisi: Math.sign(right), siap: true, tahan: 0 };
  }
  // Ibu jari dibalas ke arah lain, atau terus ditahan selepas selekoh siap: pemain mengambil semula stereng.
  if (s && right * s.sisi < -0.25) s = null;
  if (s?.siap) {
    s.tahan += dt;
    if (leret < 0.2) s.lepas = true;
    const sisi = (s.ax === "x" ? motor.z : motor.x) - s.lorong;
    const kemas = Math.abs(sisi) < 0.8 && Math.abs(lilit(s.arah - heading)) < 0.08;
    if (s.lepas ? leret >= 0.2 || kemas || s.tahan > 4 : s.tahan > 1.5) s = null;
  }
  // Dilepaskan sebelum simpang bermaksud batal; dilepaskan semasa membelok, selekoh itu diselesaikan.
  const beza = s ? lilit(s.arah - heading) : 0;
  if (s && !s.siap && leret < 0.2 && Math.abs(beza) > Math.PI / 2 - 0.25) s = null;
  keadaan.selekoh = s;

  let perlahan = Math.min(1, leret);
  if (s) {
    const sisa = s.ax === "x" ? s.lorong - motor.z : s.lorong - motor.x;
    // Arah asal, sebelum membelok: sisa jarak ke lorong baharu diukur sepanjangnya.
    const asal = s.arah + (s.sisi * Math.PI) / 2;
    const baki = sisa * (s.ax === "x" ? Math.cos(asal) : Math.sin(asal));
    const r = jejari(Math.max(speed, 2), casis);
    const sudut = Math.abs(beza);
    // Lengkok selekoh: pada baki `b`, baki sudut sepatutnya acos(1 − b/r).
    const patut = baki >= r ? Math.PI / 2 : Math.acos(had(1 - baki / r, -1, 1));
    if (s.siap || sudut < 0.3) {
      // Masuk ke tengah lorong, kemudian lurus.
      right = halaTuju(motor, s.arah + s.sisi * had(baki * 0.1, -0.35, 0.35), 2.2);
      if (sudut < 0.1 && Math.abs(baki) < 1.5) s.siap = true;
    } else right = halaTuju(motor, s.arah + s.sisi * (baki > 0 ? patut : had(baki * 0.15, -0.4, 0)), 3.2);
    perlahan = s.siap ? 0 : baki > r ? had(1 - (baki - r - 1) / had(speed * 0.9, 3, 12), 0, 1) : 1;
  }
  if (forward > 0.15) {
    const luar = input.santai ? menghalaKeluar(motor) : 0;
    const puncak = input.santai
      ? Math.min(
          Math.min(lajuPuncak, LAJU_BANDAR) * (1 - luar) + Math.min(lajuPuncak * 0.75, LAJU_HALAMAN) * luar,
          lajuIkut(motor, casis, halangan),
          lajuTiba(motor, tuju),
        )
      : lajuPuncak;
    const sasaran = puncak + (Math.min(puncak, lajuSelekoh(casis)) - puncak) * perlahan;
    if (speed > sasaran + 0.5) forward = -had((speed - sasaran) * 0.4, 0.16, 1);
    else if (sasaran < lajuPuncak) forward *= had((sasaran - speed) * 0.8, 0, 1);
  }
  if (!s && leret < NIAT && speed > 0.5) {
    const { arah, ax, kiri } = paksiKini(heading);
    const jalan = jalanDi(motor, ax, KAKI_LIMA);
    if (jalan && Math.abs(lilit(heading - arah)) < LURUS) {
      const sisi = (ax === "x" ? motor.z : motor.x) - jalan.v;
      // Setengah saat di hadapan: stereng dibetulkan semasa motor mula menyerong ke bahu, bukan selepas ia sampai.
      const hanyut = (ax === "x" ? Math.cos(heading) : Math.sin(heading)) * speed * 0.5 * Math.sign(sisi);
      const lebih = Math.abs(sisi) + had(hanyut, 0, 3) - TEPI_LORONG;
      // Terlalu ke tepi atau di kaki lima: kembali ke jalan, jauh dari pagar dan kereta yang diparkir.
      const turun = Math.sign(sisi) * kiri * had(lebih * 0.25, 0, 0.45);
      if (input.right === 0) {
        if (turun !== 0 || (speed > LAJU_LURUS && Math.abs(sisi) < SEPARUH))
          right = had(halaTuju(motor, arah - turun, 2), -0.6, 0.6);
      } else if (turun !== 0) {
        // Leretan kecil di kaki lima ditambah dorongan ke jalan; leretan yang jelas tidak diganggu.
        right = had(right + halaTuju(motor, arah - turun, 1.4), -0.8, 0.8);
      }
    }
  }
  return { ...input, forward, right };
}
