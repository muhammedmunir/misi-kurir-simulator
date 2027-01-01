/**
 * Parsel yang dibawa balik ke meja isihan: alamatnya sudah tutup, atau pelanggan tiada atau menolaknya.
 * Kurier mengangkat semuanya sekali jalan; kotak pukal dan palet dipunggah oleh pekerja gudang.
 */
import { zoneById } from "@/lib/delivery-system";
import type { DeliverySession } from "@/types/delivery";
import type { Packet } from "@/types/game";
import { menerima } from "@/world/waktu-kerja";
import { isBulk } from "./bulk";
import { isPallet } from "./pallet";
import { bolehPulang, parselHarian } from "./tamat-hari";

const keluar = (p: Packet) => p.status === "out_for_delivery";
const gagal = (p: Packet) => p.status === "failed";
export const terlaluBerat = (p: Packet): boolean => isBulk(p) || isPallet(p);

/** Parsel yang diterima balik oleh meja sekarang. Rak dikongsi menerima semuanya sekali. */
export function untukPulang(s: DeliverySession, minit?: number, jenis?: string, rakKongsi = false): Packet[] {
  if (s.phase === "returning") return s.cargo.filter(gagal);
  if (!bolehPulang(s, minit, jenis)) return [];
  const harian = rakKongsi ? s.cargo.filter(keluar) : parselHarian(s, jenis);
  // Muatan kilang masih berjalan: manifest belum ditutup, jadi parsel gagal menunggu bersamanya.
  return s.cargo.some((p) => keluar(p) && !harian.includes(p)) ? harian : [...harian, ...s.cargo.filter(gagal)];
}

/** Ada yang tidak lagi boleh dihantar. Jika semuanya masih boleh, kurier memilih sendiri untuk pulang. */
export const wajibPulang = (s: DeliverySession, perlu: readonly Packet[], minit?: number): boolean =>
  perlu.some((p) => gagal(p) || (!p.makanan && !menerima(s.targets[p.id], minit, 0)));

/** Angkat parsel ini dari kenderaan bersama yang sudah di tangan. */
export function angkatPulangan(s: DeliverySession, parsel: readonly Packet[], now: number): DeliverySession {
  const tangan = s.carry ?? [];
  const baharu = parsel.filter((p) => !terlaluBerat(p) && !tangan.includes(p.id)).map((p) => p.id);
  if (baharu.length === 0) return s;
  return {
    ...s,
    carry: [...tangan, ...baharu],
    interactionMessage: `${tangan.length + baharu.length} parsel diangkat. Bawa ke meja isihan`,
    interactionMessageTime: now,
  };
}

/** Yang tertulis pada slip meja: parsel tutup menunggu esok, parsel gagal kembali kepada pengirim. */
export function kiraSlip(perlu: readonly Packet[], rakKongsi = false): { esok: number; pulang: number } {
  const esok = rakKongsi ? 0 : perlu.filter(keluar).length;
  return { esok, pulang: perlu.length - esok };
}

export const MEJA_ISIHAN = zoneById("zone-pickup-1")?.position ?? { x: 20, z: 21 };
