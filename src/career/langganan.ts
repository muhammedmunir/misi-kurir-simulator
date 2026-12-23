/** Pelanggan tetap: penghuni sebuah alamat mengingati kurier yang kerap datang dan memberi tip. */
import { PREMISES } from "@/world/premises";

export type Langganan = Readonly<Record<string, number>>;

export const TAHAP_LANGGANAN = [
  { kali: 5, tip: 1, nama: "Pelanggan tetap" },
  { kali: 15, tip: 2, nama: "Pelanggan setia" },
  { kali: 30, tip: 3, nama: "Kawan baik" },
] as const;

export const tahapLangganan = (kali = 0) => TAHAP_LANGGANAN.filter((t) => kali >= t.kali).at(-1);
export const tahapBerikut = (kali = 0) => TAHAP_LANGGANAN.find((t) => kali < t.kali);

/** Satu kunjungan yang berjaya. Tip dibayar mengikut tahap selepas kunjungan ini. */
export function kunjungan(l: Langganan | undefined, zoneId: string) {
  if (!Object.hasOwn(PREMISES, zoneId)) return null;
  const kali = (l?.[zoneId] ?? 0) + 1;
  const tahap = tahapLangganan(kali);
  return { langganan: { ...l, [zoneId]: kali }, tip: tahap?.tip ?? 0, naik: tahap?.kali === kali ? tahap : null };
}

export function sahLangganan(v: unknown): Record<string, number> {
  if (typeof v !== "object" || v === null) return {};
  return Object.fromEntries(
    Object.entries(v).filter(([id, n]) => Object.hasOwn(PREMISES, id) && Number.isSafeInteger(n) && n > 0),
  );
}
