/** Senarai pesanan makanan dalam telefon kurier (Pelan 021, perkara 6). Peraturannya sendiri berada di `@/delivery/makanan`. */
import { acaraMusim } from "@/acara/acara";
import { kunciCiri } from "@/career/ciri";
import { type Pesanan, pesananDi } from "@/delivery/makanan";
import { pendingCargo, zoneById } from "@/lib/delivery-system";
import { UPAH_PASAR, pasarBuka } from "@/minggu/minggu";
import type { DeliverySession } from "@/types/delivery";
import type { Player } from "@/types/game";
import { PASAR, type Tempat, geraiBuka } from "./tempat";

export interface Tawaran {
  gerai: Tempat;
  pesanan: Pesanan;
  /** Dari pemain ke gerai, dalam meter jalan. */
  keGerai: number;
}

const jalan = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);

/** Semasa Pasar Malam, kurier baharu boleh mencuba kerja ini sebelum levelnya sampai. */
export const kunciMakanan = (pemain: Pick<Player, "level" | "kerjaya"> | null): string | null =>
  pasarBuka() ? null : kunciCiri(pemain, "makanan");

export function pesananGerai(gerai: Tempat, nombor: number): Pesanan {
  const p = pesananDi(gerai.position, nombor);
  return gerai === PASAR ? { ...p, upah: p.upah + UPAH_PASAR } : p;
}

/** Pesanan semasa setiap gerai, dan satu lagi dari gerai terdekat; yang paling dekat dahulu. */
export function tawaran(dari: { x: number; z: number }, nombor: number): Tawaran[] {
  const gerai = [...geraiBuka()]
    .map((g) => ({ gerai: g, keGerai: jalan(dari, g.parking) }))
    .sort((a, b) => a.keGerai - b.keGerai);
  const semua = [
    ...gerai.map((g) => ({ ...g, pesanan: pesananGerai(g.gerai, nombor) })),
    { ...gerai[0], pesanan: pesananGerai(gerai[0].gerai, nombor + 1) },
  ];
  return semua
    .filter((t, i) => semua.findIndex((u) => u.gerai === t.gerai && u.pesanan.zon === t.pesanan.zon) === i)
    .sort((a, b) => a.keGerai + a.pesanan.jarak - (b.keGerai + b.pesanan.jarak));
}

const SEBUT = { khas: "kiriman", biasa: "makanan" };

/** Kerja yang perlu disiapkan sebelum pesanan boleh diterima, atau null jika kurier lapang. */
export function kerjaDahulu(session: DeliverySession): string | null {
  const baki = pendingCargo(session);
  const makanan = baki.find((p) => p.makanan);
  if (makanan)
    return `Hantar ${acaraMusim(makanan.acara)?.barang ?? (makanan.khas ? SEBUT.khas : SEBUT.biasa)} ke ${zoneById(session.targets[makanan.id])?.name ?? makanan.receiverAddress} dahulu.`;
  if (baki.length) return `${baki.length} parsel masih dalam muatan. Hantar, atau bawa balik ke gudang dahulu.`;
  if (session.phase === "loading") return "Muatan di meja isihan belum bertolak. Selesaikannya dahulu.";
  return session.phase === "idle" ? null : "Parsel sudah habis. Tutup manifest di meja isihan dahulu.";
}
