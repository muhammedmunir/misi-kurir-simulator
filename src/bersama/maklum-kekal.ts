/** Maklum balas yang diterima oleh pelayan. Tiada nombor pemain atau alamat IP disimpan bersamanya. */
import type { FeedbackEntry } from "@/feedback/types";
import { validateFeedback } from "@/feedback/validate";

export type MaklumBalas = Omit<FeedbackEntry, "status">;
/** `selesai` ditanda oleh pemilik pada papan pemuka; pemain tidak menghantarnya. */
export type MaklumPemilik = MaklumBalas & { selesai: boolean };
export const SIMPAN_MAKLUM_MS = 365 * 24 * 60 * 60 * 1000;
/** Melindungi storan percuma; yang tertua dibuang dahulu. */
export const HAD_MAKLUM = 5000;
const HAD_BADAN = 4096;

const nombor = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null);
const pendek = (v: unknown) => (typeof v === "string" && /^[\w.+-]{1,40}$/.test(v) ? v : null);

/** Baca badan `POST /maklum-balas`; hanya medan yang dikenali disalin. `null` = ditolak. */
export function bacaMaklum(badan: string, now: number): MaklumBalas | null {
  if (badan.length > HAD_BADAN) return null;
  let isi: Record<string, unknown>;
  try {
    isi = JSON.parse(badan) ?? {};
  } catch {
    return null;
  }
  const id = pendek(isi.id);
  const appVersion = pendek(isi.appVersion);
  const scene = pendek(isi.scene);
  if (!id || !appVersion || !scene || !Array.isArray(isi.confusion)) return null;
  const hasil = validateFeedback({
    id,
    // Jam pelayan, supaya tempoh simpanan tidak bergantung pada jam peranti.
    createdAt: now,
    appVersion,
    scene,
    rating: isi.rating as FeedbackEntry["rating"],
    confusion: isi.confusion,
    note: isi.note as string,
    gameMinutes: nombor(isi.gameMinutes),
    deliveries: nombor(isi.deliveries),
  });
  return hasil.ok ? hasil.entry : null;
}

const PANJANG_KUNCI_MIN = 12;

/** Kunci pemilik dibandingkan sebagai hash supaya masa jawapan tidak membocorkan aksara yang betul. */
export async function kunciPemilikSah(kunci: string | undefined, kepala: string | null): Promise<boolean> {
  if (!kunci || kunci.length < PANJANG_KUNCI_MIN || !kepala?.startsWith("Bearer ")) return false;
  const cerna = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([cerna(kunci), cerna(decodeURIComponentSelamat(kepala.slice(7)))]);
  let beza = 0;
  for (let i = 0; i < a.length; i++) beza |= a[i] ^ b[i];
  return beza === 0;
}

/** Kepala HTTP hanya menerima ASCII, jadi halaman pemilik mengekod kunci dahulu. */
function decodeURIComponentSelamat(teks: string): string {
  try {
    return decodeURIComponent(teks);
  } catch {
    return "";
  }
}
