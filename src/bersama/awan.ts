/**
 * Simpanan penuh permainan solo dalam akaun (0.27.1). Pelayan menyimpan teksnya tanpa mentafsir isi: bentuk penuh
 * disahkan oleh `validateSave` pada peranti yang membukanya. Setiap tulisan menaikkan `rev`, dan peranti mesti menyebut
 * `rev` yang menjadi asas permainannya, supaya permainan daripada peranti lain tidak pernah ditimpa tanpa ditanya.
 */
import { isPlayerId } from "@/online/protocol";

/** Permainan baharu kira-kira 5 KB, dan lori penuh parsel kira-kira 60 KB. */
export const SIMPANAN_MAKS = 120_000;

/** Yang ditunjukkan kepada pemain apabila dua permainan perlu dibandingkan. */
export type RingkasPermainan = { nama: string; hari: number; tahap: number; wang: number; pada: number };
export type SimpananAwan = {
  rev: number;
  /** Kunci peranti yang terakhir menulis. */
  hash: string;
  salasilah: string;
  data: string;
  ringkas: RingkasPermainan;
};
/** Simpanan yang dihantar bersama laporan solo. `asas` ialah `rev` terakhir yang dilihat oleh peranti ini. */
export type HantarSimpanan = { asas: number; data: string; ringkas: Omit<RingkasPermainan, "pada"> };
export type KepalaAwan = { rev: number; salasilah: string; ringkas: RingkasPermainan };
export type BacaanAwan =
  | { rev: 0 }
  | (KepalaAwan & { simpanan?: string /** Peranti yang bertanya ialah penulis terakhirnya. */; sendiri?: true });

const objek = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : {};
const bulat = (v: unknown, min: number) =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min ? v : undefined;

/** `null` apabila simpanan rosak, terlalu besar, atau bukan daripada permainan solo yang dilaporkan. */
export function bacaSimpanan(simpanan: unknown, asas: unknown, salasilah: string): HantarSimpanan | null {
  const s = objek(simpanan);
  const player = objek(s.player);
  const { name, money } = player;
  const tahap = bulat(player.level, 1);
  const rev = bulat(asas, 0);
  if (!bulat(s.version, 1) || rev === undefined || tahap === undefined) return null;
  if (typeof name !== "string" || typeof money !== "number" || !Number.isFinite(money) || money < 0) return null;
  if (!isPlayerId(salasilah) || objek(player.akaun).salasilah !== salasilah) return null;
  const data = JSON.stringify(s);
  if (data.length > SIMPANAN_MAKS) return null;
  const hari = bulat(objek(s.career).day, 0) ?? 0;
  return { asas: rev, data, ringkas: { nama: name.slice(0, 24), hari, tahap, wang: money } };
}

/**
 * Peranti yang terakhir menulis boleh menyambung permainan yang sama walaupun jawapan sebelumnya tidak sampai
 * kepadanya; semua peranti lain mesti sudah melihat simpanan terkini.
 */
export const bolehTindih = (lama: SimpananAwan | undefined, asas: number, hash: string, salasilah: string): boolean =>
  !lama || asas === lama.rev || (lama.hash === hash && lama.salasilah === salasilah);

export const kepalaAwan = ({ rev, salasilah, ringkas }: SimpananAwan): KepalaAwan => ({ rev, salasilah, ringkas });
