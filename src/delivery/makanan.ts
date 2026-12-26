/**
 * Pesanan makanan malam (Pelan 061): kerja untuk basikal dan motor selepas rumah berhenti menerima parsel.
 *
 * Pesanan ialah parsel ekspres biasa yang diambil di gerai, jadi muatan, penerima, bukti dan bayaran memakai aliran
 * yang sama. Bezanya: alamat menunggu walaupun sudah malam, masanya lebih singkat, dan manifest ditutup di pintu.
 */
import { advance, createPacket } from "@/delivery/packet";
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { pasarBuka } from "@/minggu/minggu";
import type { DeliverySession, DeliveryZone } from "@/types/delivery";
import type { Packet } from "@/types/game";
import { dispatch, loadOntoVehicle } from "@/warehouse/warehouse-logic";
import { musimKini } from "@/world/musim";
import { namaPenerima, premiseOf } from "@/world/premises";
import type { CargoLimits } from "./manifest";

/** Gerai menerima pesanan dari 7 malam hingga 1 pagi; pada bulan Ramadan dari 4 petang, dan semasa Pasar Malam dari 5. */
const jamBuka = () => (musimKini() === "ramadan" ? 16 : pasarBuka() ? 17 : 19);
const bukaPesanan = () => jamBuka() * 60;
const TUTUP_PESANAN = 60;
export const waktuPesananTeks = () => `${jamBuka() - 12} ${jamBuka() < 19 ? "petang" : "malam"} hingga 1 pagi`;
const UPAH = { asas: 6, setiap: 25, maks: 16 };

type Titik = { x: number; z: number };
const RUMAH = DELIVERY_ZONES.filter(
  (z) => z.type === "delivery" && z.receiverHome !== false && ["rumah", "flat"].includes(premiseOf(z.id)),
);

export const waktuPesanan = (minit: number): boolean => minit >= bukaPesanan() || minit < TUTUP_PESANAN;
export const kenderaanPesanan = (jenis?: string): boolean => jenis === "basikal" || jenis === "motor";

export interface Pesanan {
  zon: DeliveryZone;
  /** Jarak jalan bersegi, dalam meter. */
  jarak: number;
  upah: number;
  /** Alamat penghantar, jika ini kiriman pelanggan dan bukan makanan. */
  khas?: string;
}

/** Tetap bagi `nombor` yang sama, supaya membuka panel semula tidak menukar pesanan. */
export function pesananDi(gerai: Titik, nombor: number): Pesanan {
  const zon = RUMAH[(nombor * 7 + Math.abs(Math.round(gerai.x))) % RUMAH.length];
  const jarak = Math.abs(zon.position.x - gerai.x) + Math.abs(zon.position.z - gerai.z);
  return { zon, jarak, upah: Math.min(UPAH.maks, UPAH.asas + Math.round(jarak / UPAH.setiap)) };
}

export function ambilPesanan(
  s: DeliverySession,
  { zon, upah, khas }: Pick<Pesanan, "zon" | "upah" | "khas">,
  gerai: string,
  had: CargoLimits,
  createId: () => string,
  now: number,
): { ok: true; session: DeliverySession } | { ok: false; error: string } {
  if (s.phase !== "idle" || s.cargo.some((p) => p.status === "out_for_delivery"))
    return { ok: false, error: "Selesaikan parsel gudang dahulu" };
  const id = createId();
  const parsel: Packet = {
    ...createPacket({
      id,
      trackingNumber: `${khas ? "KRM" : "MKN"}${id.slice(-6).toUpperCase()}`,
      senderAddress: gerai,
      receiverName: namaPenerima(zon.id),
      receiverAddress: zon.name,
      areaCode: zon.areaCode,
      weight: 1.5,
      volume: 4,
      now,
    }),
    priority: "express",
    makanan: upah,
    ...(khas && { khas }),
  };
  const siap = advance(
    parsel,
    ["sorting", "ready_to_dispatch"],
    khas ? `Diterima daripada ${gerai}` : `Siap dimasak di ${gerai}`,
    now,
  );
  const muat = loadOntoVehicle(
    { ...s, inbound: [siap, ...s.inbound], targets: { ...s.targets, [id]: zon.id } },
    id,
    had,
    createId,
    now,
  );
  return muat.ok ? dispatch(muat.session, now) : muat;
}
