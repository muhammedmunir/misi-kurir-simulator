/**
 * Parsel mudah pecah (Pelan 019): kira-kira satu dalam tujuh parsel biasa.
 *
 * Sifat ini dikira daripada id parsel, jadi turutan rng `generateInbound` dan simpanan lama tidak berubah.
 */
import type { Packet } from "@/types/game";

/** Bahagian bayaran yang tinggal bagi parsel yang pecah, dan reputasi yang hilang semasa menyerahkannya. */
export const BAYARAN_PECAH = 0.5;
export const REPUTASI_PECAH = -2;

export function mudahPecah(p: Pick<Packet, "id" | "bulk" | "pallet">): boolean {
  if (p.bulk || p.pallet) return false;
  let h = 2166136261;
  for (let i = 0; i < p.id.length; i++) h = Math.imul(h ^ p.id.charCodeAt(i), 16777619);
  // Campuran akhir: id yang hanya berbeza pada satu angka tidak menghasilkan corak berselang.
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) % 7 === 0;
}

/** Jatuh memecahkan parsel mudah pecah yang sedang dibawa. */
export function pecahkan(cargo: readonly Packet[]): { cargo: Packet[]; bilangan: number } {
  let bilangan = 0;
  const baharu = cargo.map((p) => {
    if (p.status !== "out_for_delivery" || p.pecah || !mudahPecah(p)) return p;
    bilangan++;
    return { ...p, pecah: true };
  });
  return { cargo: baharu, bilangan };
}
