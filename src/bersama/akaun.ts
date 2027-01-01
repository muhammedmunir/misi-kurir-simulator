/**
 * Satu akaun untuk solo dan online. Permainan solo menghantar jumlah bersihnya sendiri, iaitu baki tolak semua larasan
 * daripada pelayan. Pelayan mengingati jumlah terakhir yang dilihat dan hanya menambah bezanya, jadi permintaan yang
 * diulang selepas ralat rangkaian tidak dikira dua kali.
 */
import { cleanName, isPlayerId, isSecret } from "@/online/protocol";
import { STARTER_VEHICLE_ID, modelOf } from "@/vehicles/catalog";
import { type HantarSimpanan, SIMPANAN_MAKS, bacaSimpanan } from "./awan";
import { type Haus, gabungHaus, hausSah } from "./haus";

export const WANG_MAKS = 10_000_000;
export const XP_MAKS = 1_000_000_000;
/** Palet RM140 sebelum 0.23.0 (klien lama masih menghantarnya), ekspres 1.5 kali dan bonus 25% bagi bintang serta 25% bagi pangkat, dibundarkan ke atas. */
export const BAYARAN_MAKS = 330;
const SELA_SERAHAN_MS = 5_000;
const LONGGAR = 20;
const SERAHAN_MAKS = 2_000;
/** Permainan solo yang diingati bagi satu akaun: satu bagi setiap peranti atau permainan baharu. */
const JEJAK_MAKS = 8;

export type LaporanSolo = {
  /** Pengecam rawak permainan solo ini. Permainan baharu mendapat pengecam baharu. */
  salasilah: string;
  /** Baki dan XP yang dipegang pemain sekarang. */
  wang: number;
  xp: number;
  /** Jumlah bersih daripada solo sahaja, tanpa larasan pelayan. Boleh negatif. */
  bersihWang: number;
  bersihXp: number;
  serahan: number;
  hasil: number;
  kenderaan: string[];
  /** Keadaan dan tenaga setiap kenderaan, serta `hausRev` akaun yang terakhir dilihat. Tiada daripada klien sebelum 0.41.0. */
  haus?: Haus;
  hausRev?: number;
  /** Pemain memilih "Ganti dan mula": akaun bermula semula daripada permainan ini. */
  ganti?: true;
};
export type JejakSolo = Pick<LaporanSolo, "salasilah" | "bersihWang" | "bersihXp" | "serahan" | "hasil"> & {
  pada: number;
};
export type PermintaanSelaras = {
  playerId: string;
  secret: string;
  nama: string | null;
  solo: LaporanSolo;
  awan?: HantarSimpanan;
};

const nombor = (v: unknown, min: number, maks: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= maks;

const LAPORAN_MAKS = 2_048;

/** Nilai yang rosak dibuang tanpa menolak laporan: wang dan XP lebih penting daripada keadaan kenderaan. */
function bacaHausSolo(s: Record<string, unknown>, milik: readonly string[]): Pick<LaporanSolo, "haus" | "hausRev"> {
  if (!s.haus || typeof s.haus !== "object") return {};
  const nilai = s.haus as Record<string, unknown>;
  const haus: Haus = {};
  for (const id of milik) if (Object.hasOwn(nilai, id) && hausSah(nilai[id])) haus[id] = nilai[id];
  return { haus, hausRev: nombor(s.hausRev, 0, 1e9) ? Math.floor(s.hausRev) : 0 };
}

/** Badan `POST /pemain/selaras`. */
export function bacaSelaras(badan: string): PermintaanSelaras | null {
  if (badan.length > LAPORAN_MAKS + SIMPANAN_MAKS) return null;
  let v: Record<string, unknown>;
  try {
    v = JSON.parse(badan) ?? {};
  } catch {
    return null;
  }
  if (badan.length > LAPORAN_MAKS && !v.simpanan) return null;
  const s = (v.solo ?? {}) as Record<string, unknown>;
  if (!isPlayerId(v.playerId) || !isSecret(v.secret) || !isPlayerId(s.salasilah)) return null;
  if (!nombor(s.wang, 0, WANG_MAKS) || !nombor(s.xp, 0, XP_MAKS)) return null;
  if (!nombor(s.bersihWang, -WANG_MAKS, WANG_MAKS) || !nombor(s.bersihXp, -XP_MAKS, XP_MAKS)) return null;
  if (!nombor(s.serahan, 0, 1e9) || !nombor(s.hasil, 0, 1e12) || !Array.isArray(s.kenderaan)) return null;
  const awan = v.simpanan ? bacaSimpanan(v.simpanan, v.asas, s.salasilah) : undefined;
  if (awan === null) return null;
  const kenderaan = s.kenderaan.filter((id): id is string => typeof id === "string" && modelOf(id) !== undefined);
  return {
    playerId: v.playerId,
    secret: v.secret,
    nama: typeof v.nama === "string" ? cleanName(v.nama) : null,
    solo: {
      salasilah: s.salasilah,
      wang: s.wang,
      xp: s.xp,
      bersihWang: s.bersihWang,
      bersihXp: s.bersihXp,
      serahan: Math.floor(s.serahan),
      hasil: s.hasil,
      kenderaan: [...new Set(kenderaan)],
      ...bacaHausSolo(s, kenderaan),
      ...(s.ganti === true ? { ganti: true as const } : {}),
    },
    ...(awan ? { awan } : {}),
  };
}

type Akaun = {
  money: number;
  xp: number;
  vehicles: string[];
  haus?: Haus;
  hausRev?: number;
  solo?: JejakSolo[];
  /** Masa yang sudah digunakan oleh serahan solo pada papan, bagi semua peranti dan permainan solo akaun ini. */
  kreditPapan?: number;
};
export type HasilGabung = {
  akaun: Akaun & { solo: JejakSolo[]; kreditPapan: number };
  papan: { serahan: number; wang: number } | null;
};

const had = (v: number, maks: number) => Math.min(maks, Math.max(0, v));
const sen = (v: number) => Math.round(v * 100) / 100;

/** Gabung laporan solo ke dalam akaun. Permainan solo yang belum dikenali memakai nilai yang lebih tinggi. */
export function gabungSolo(akaun: Akaun, solo: LaporanSolo, now: number): HasilGabung {
  const jejak = akaun.solo?.find((j) => j.salasilah === solo.salasilah);
  const lain = (akaun.solo ?? []).filter((j) => j !== jejak);
  const { salasilah, bersihWang, bersihXp } = solo;
  // Hanya laporan pertama permainan itu boleh mengosongkan akaun; ulangannya dikira sebagai laporan biasa.
  const ganti = solo.ganti && !jejak;
  // Peranti yang membuka salinan lama permainan yang sama melaporkan kiraan yang lebih rendah. Kiraan tertinggi
  // diingati supaya penghantaran yang sudah berada pada papan tidak dikira sekali lagi.
  const serahan = Math.max(solo.serahan, jejak?.serahan ?? 0);
  const hasil = Math.max(solo.hasil, jejak?.hasil ?? 0);
  // Kelonggaran ialah baki yang dihabiskan; permintaan berulang atau permainan solo baharu tidak mengisinya semula.
  const kredit = akaun.kreditPapan ?? (jejak?.pada ?? now) - LONGGAR * SELA_SERAHAN_MS;
  const n = jejak
    ? had(serahan - jejak.serahan, Math.min(SERAHAN_MAKS, Math.max(0, Math.floor((now - kredit) / SELA_SERAHAN_MS))))
    : 0;
  const wang = jejak ? had(hasil - jejak.hasil, n * BAYARAN_MAKS) : 0;
  return {
    akaun: {
      money: sen(
        had(
          jejak ? akaun.money + bersihWang - jejak.bersihWang : ganti ? solo.wang : Math.max(akaun.money, solo.wang),
          WANG_MAKS,
        ),
      ),
      xp: had(jejak ? akaun.xp + bersihXp - jejak.bersihXp : ganti ? solo.xp : Math.max(akaun.xp, solo.xp), XP_MAKS),
      vehicles: [...new Set([...(ganti ? [STARTER_VEHICLE_ID] : akaun.vehicles), ...solo.kenderaan])],
      ...gabungHaus(akaun, { haus: solo.haus, hausRev: solo.hausRev, ganti }),
      solo: [...lain, { salasilah, bersihWang, bersihXp, serahan, hasil, pada: now }].slice(-JEJAK_MAKS),
      kreditPapan: n > 0 ? Math.max(kredit + n * SELA_SERAHAN_MS, now - LONGGAR * SELA_SERAHAN_MS) : kredit,
    },
    papan: n > 0 ? { serahan: n, wang } : null,
  };
}
