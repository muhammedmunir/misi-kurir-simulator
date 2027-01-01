import { isLookCode } from "./courier-look";
import { isKodTopi } from "./gaya-topi";
import { type PosMessage, REMOTE_KINDS, type RemoteKind, WORLD_BOUNDS } from "./presence";

export const PROTOCOL_VERSION = 1;
export const MAX_MESSAGE_CHARS = 2048;
export const MAX_ROOM_PLAYERS = 8;
export const TAHAP_PAPAR_MAKS = 50;

export type HelloMessage = {
  t: "hello";
  v: number;
  playerId: string;
  secret: string;
  name: string;
  look?: string;
  /** Gaya topi keledar; tidak seperti watak, ia boleh ditukar pada bila-bila masa. */
  topi?: string;
  /** Simpan kemajuan pada pelayan (O3). Tanpa medan ini pemain ialah tetamu seperti sebelum O3. */
  kekal?: true;
  /** Kehadiran sahaja: ekonominya berada dalam permainan solo, jadi bilik hanya menyampaikan kedudukan dan isyarat. */
  hadir?: true;
  /** Tahap kurier untuk dipaparkan di bawah nama. Tidak disahkan dan tidak memberi apa-apa kelebihan. */
  lv?: number;
};
export type Parcel = {
  id: string;
  tn: string;
  zone: string;
  name: string;
  w: number;
  v: number;
  cod: number;
  /** Muatan kilang di dalam van atau lori: diteruskan selepas 21:00. */
  malam?: true;
};
export type BoardEntry = [id: string, delivered: number, money: number];
export type ActMessage =
  | { t: "act"; a: "load"; id: string; vm: string }
  | { t: "act"; a: "deliver"; id: string; change?: number }
  | { t: "act"; a: "drop" }
  | { t: "act"; a: "lobi" };
/** Permintaan yang diselesaikan oleh storan pemain, bukan oleh bilik (O3). */
export const BAYAR_HAUS = ["servis", "tampal", "isi", "tukar", "petrol", "tunda"] as const;
export type BayarHaus = (typeof BAYAR_HAUS)[number];
/**
 * Keadaan `k` (0–100) dan tenaga `n` (0–1) kenderaan sebelum `b`; `ke` ialah tenaga selepas diisi. Tanpa `b` ia laporan haus sahaja dan tidak dijawab. Hanya
 * dihantar kepada pelayan yang memberi `haus` dalam `profil`; pelayan lama menganggapnya mesej yang tidak sah.
 */
export type HausMessage = { t: "kekal"; a: "haus"; id: string; k: number; n: number; b?: BayarHaus; ke?: number };
export type KekalMessage = { t: "kekal"; a: "beli"; id: string } | { t: "kekal"; a: "kod" } | HausMessage;

/** Isyarat tetap antara pemain sebilik; satu-satunya percakapan di bandar awam. Susunan ialah kontrak. */
export const ISYARAT = [
  "Hai!",
  "Ikut saya",
  "Tunggu saya",
  "Jom ke gudang",
  "Hati-hati",
  "Terima kasih",
  "Saya datang",
  "Di mana?",
  "Okey",
  "Maaf",
  "Cantik!",
  "Jumpa lagi",
] as const;
export const ISYARAT_SELA_MS = 1_500;
export type IsyaratMessage = { t: "isyarat"; k: number };
/** Teks bebas dalam bilik berkod sahaja. Pelayan menapisnya dan menolaknya di bandar awam. */
export type SembangMessage = { t: "sembang"; s: string };

const actErrors = {
  diambil: "Parsel sudah diambil pemain lain.",
  jauh: "Dekati tempat muat atau serah parsel dahulu.",
  penuh: "Ruang muatan kenderaan tidak mencukupi.",
  turun: "Turun dari kenderaan untuk menyerahkan parsel.",
  baki: "Baki salah, kira semula",
  "bukan-milik": "Parsel ini tiada dalam muatan anda.",
  kenderaan: "Model kenderaan tidak dikenali.",
  tutup: "Alamat ini tutup hingga 8 pagi. Pulangkan parsel ke gudang.",
  "belum-beli": "Kenderaan ini belum dimiliki. Beli di lobi dahulu.",
  malam: "Kerja malam hanya untuk van dan lori.",
};
const ralatKekal = {
  kenderaan: "Model kenderaan tidak dikenali.",
  "sudah-ada": "Kenderaan ini sudah dimiliki.",
  tahap: "Tahap anda belum mencukupi untuk kenderaan ini.",
  wang: "Wang online tidak mencukupi.",
  tetamu: "Pelayan ini belum menyimpan kemajuan.",
  jauh: "Dekati bengkel atau stesen dahulu.",
  "belum-perlu": "Kenderaan ini belum memerlukannya.",
};
export type RalatKekal = keyof typeof ralatKekal;
export const teksRalatKekal = (e: RalatKekal): string => ralatKekal[e];
export type ActError = keyof typeof actErrors;
export type ResultMessage = { t: "result"; a: ActMessage["a"]; id?: string } & (
  | { ok: true; money: number; xp: number; reward?: number; xpReward?: number }
  | { ok: false; e: ActError }
);

export function actErrorText(code: ActError): string {
  return actErrors[code];
}

export type ClientMessage = HelloMessage | PosMessage | ActMessage | KekalMessage | IsyaratMessage | SembangMessage;
export type SnapEntry = [id: string, x: number, z: number, h: number, vk: RemoteKind, s: number];
export type RoomPlayer = { id: string; name: string; look?: string; topi?: string; lv?: number };

const errors = {
  versi: "Versi permainan tidak sepadan. Muat semula halaman.",
  nama: "Nama samaran mesti 3–16 aksara: huruf, nombor, ruang, sempang atau garis bawah.",
  "bilik-penuh": "Bilik ini sudah penuh.",
  "bilik-tiada": "Bilik tidak ditemui. Semak kod bilik.",
  "kunci-salah":
    "Akaun online ini sudah dipindahkan atau dipadam. Tekan Padam kemajuan online di Profil untuk bermula semula.",
  diganti: "Sambungan ini diganti oleh tab lain.",
  kadar: "Terlalu banyak cubaan. Cuba lagi kemudian.",
  pelayan: "Pelayan bilik mencapai had harian. Cuba lagi selepas 8:00 pagi, atau main solo.",
  mesej: "Pelayan menerima mesej yang tidak sah.",
};
export type ErrorCode = keyof typeof errors;
export type ServerMessage =
  | { t: "welcome"; v: number; you: string; code: string; players: RoomPlayer[]; now?: number; sembang?: true }
  | { t: "join"; player: RoomPlayer }
  | { t: "leave"; id: string }
  | { t: "snap"; p: SnapEntry[] }
  | { t: "fix"; x: number; z: number; h: number }
  | { t: "held"; p: Parcel[] }
  | { t: "pool"; p: Parcel[] }
  | { t: "board"; p: BoardEntry[]; xp?: number[] }
  | {
      t: "profil";
      money: number;
      xp: number;
      vehicles: string[];
      look?: string;
      /** [keadaan, tenaga] bagi setiap kenderaan; kenderaan tanpa entri masih baharu. */
      haus?: Record<string, number[]>;
    }
  /** Jawapan bagi `HausMessage` yang berbayar: nilai sebenar dalam akaun, sama ada diterima atau ditolak. */
  | { t: "haus"; id: string; b: BayarHaus; money: number; nilai: number[]; e?: RalatKekal }
  | { t: "kod"; kod: string }
  | { t: "isyarat"; id: string; k: number }
  | { t: "sembang"; id: string; s: string }
  | { t: "tolak"; id?: string; e: RalatKekal }
  | ResultMessage
  | { t: "err"; code: ErrorCode };

export function errorText(code: ErrorCode): string {
  return errors[code];
}

export function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.trim().replace(/\s+/g, " ");
  return /^[\p{L}\p{N} _-]{3,16}$/u.test(name) ? name : null;
}

export function isPlayerId(value: unknown): value is string {
  return (
    typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value)
  );
}

export function isSecret(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{32}$/.test(value);
}

function isActId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9-]{1,40}$/.test(value);
}

const antara = (v: unknown, maks: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= maks;

function bacaHaus({ id, k, n, b, ke }: Record<string, unknown>): HausMessage | null {
  if (!isActId(id) || !antara(k, 100) || !antara(n, 1)) return null;
  const bayar = BAYAR_HAUS.find((item) => item === b);
  if (b !== undefined && !bayar) return null;
  if (ke !== undefined && !antara(ke, 1)) return null;
  return { t: "kekal", a: "haus", id, k, n, ...(bayar ? { b: bayar } : {}), ...(ke === undefined ? {} : { ke }) };
}

export function parseClientMessage(raw: unknown): ClientMessage | null {
  if (typeof raw !== "string" || raw.length > MAX_MESSAGE_CHARS) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return null;
    const { t, v, playerId, secret, name, x, z, h, vk, s, seq, a, id, vm, change } = value as Record<string, unknown>;
    if (t === "isyarat") {
      const { k } = value as Record<string, unknown>;
      return typeof k === "number" && Number.isInteger(k) && k >= 0 && k < ISYARAT.length ? { t, k } : null;
    }
    if (t === "sembang") {
      const { s: teks } = value as Record<string, unknown>;
      return typeof teks === "string" ? { t, s: teks } : null;
    }
    if (t === "kekal") {
      if (a === "kod") return { t, a };
      if (a === "haus") return bacaHaus(value as Record<string, unknown>);
      return a === "beli" && isActId(id) ? { t, a, id } : null;
    }
    if (t === "act") {
      if (a === "drop" || a === "lobi") return { t, a };
      if (!isActId(id)) return null;
      if (a === "load") return isActId(vm) ? { t, a, id, vm } : null;
      if (a !== "deliver") return null;
      if (change === undefined) return { t, a, id };
      return typeof change === "number" && Number.isFinite(change) && change >= 0 && change <= 100
        ? { t, a, id, change }
        : null;
    }
    if (t === "pos") {
      const kind = REMOTE_KINDS.find((item) => item === vk);
      if (
        typeof x !== "number" ||
        !Number.isFinite(x) ||
        x < WORLD_BOUNDS.minX ||
        x > WORLD_BOUNDS.maxX ||
        typeof z !== "number" ||
        !Number.isFinite(z) ||
        z < WORLD_BOUNDS.minZ ||
        z > WORLD_BOUNDS.maxZ ||
        typeof h !== "number" ||
        !Number.isFinite(h) ||
        kind === undefined ||
        typeof s !== "number" ||
        !Number.isFinite(s) ||
        Math.abs(s) > 60 ||
        typeof seq !== "number" ||
        !Number.isSafeInteger(seq) ||
        seq < 0
      )
        return null;
      return { t, x, z, h, vk: kind, s, seq };
    }
    if (
      t !== "hello" ||
      typeof v !== "number" ||
      !Number.isSafeInteger(v) ||
      !isPlayerId(playerId) ||
      !isSecret(secret) ||
      typeof name !== "string" ||
      name.length > 64
    )
      return null;
    const { look, topi, kekal, hadir, lv } = value as Record<string, unknown>;
    return {
      t,
      v,
      playerId,
      secret,
      name,
      ...(isLookCode(look) ? { look } : {}),
      ...(isKodTopi(topi) ? { topi } : {}),
      // Kehadiran tidak pernah membuka rekod kekal.
      ...(hadir === true ? { hadir } : kekal === true ? { kekal } : {}),
      ...(typeof lv === "number" && Number.isInteger(lv) && lv >= 1 && lv <= TAHAP_PAPAR_MAKS ? { lv } : {}),
    };
  } catch {
    return null;
  }
}

export function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function hashSecret(secret: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return hex(new Uint8Array(digest));
}
