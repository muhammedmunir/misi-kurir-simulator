/**
 * Kotak pukal (Pelan 042) — data tulen, tiada React/three.
 *
 * Kerja pukal ialah kotak besar (stok kedai, alat ganti, bekalan) ke premis
 * perniagaan: isi padu melebihi muatan Sedan (62 L), jadi hanya van boleh
 * membawanya. Kotak prabayar tanpa COD, keutamaan biasa, penerima ialah nama
 * premis. `generateInbound` TIDAK diubah: turutan gulungan rng parsel biasa
 * ialah kontrak (009/032).
 */
import { type NewPacket, createPacket } from "@/delivery/packet";
import type { DeliveryZone } from "@/types/delivery";
import type { Packet } from "@/types/game";
import type { VehicleModel } from "@/vehicles/catalog";
import type { Deps } from "@/warehouse/warehouse-logic";

/**
 * Alamat yang menerima kotak pukal: premis perniagaan sahaja. Rumah Pak Abu
 * (4) dan Flat Sri Mawar (9) dikecualikan — isi padu pukal tidak muat di
 * pintu rumah dan penerima pukal ialah pekerja premis, bukan penghuni.
 */
export const BULK_ZONE_IDS: readonly string[] = [
  "zone-delivery-1",
  "zone-delivery-2",
  "zone-delivery-3",
  "zone-delivery-5",
  "zone-delivery-6",
  "zone-delivery-7",
  "zone-delivery-8",
];

/** Ganjaran asas pukal (RM) sebelum bonus reputasi; jauh melebihi parsel biasa (RM3–8). */
export const BULK_REWARD_MIN = 18;
export const BULK_REWARD_MAX = 45;

/** Isi padu kotak pukal (L). Minimum melebihi muatan Sedan (62 L): hanya van muat. */
export const BULK_VOLUME = { min: 64, max: 96 };
/** Berat kotak pukal (kg). */
export const BULK_WEIGHT = { min: 20, max: 45 };

/** XP pukal lebih tinggi daripada parsel biasa (25–49): 60–89. */
export const BULK_XP_MIN = 60;
export const BULK_XP_MAX = 89;

/** Rekod pukal: medan pilihan `bulk`; simpanan lama tanpa medan = parsel biasa. */
export function isBulk(p: Packet): boolean {
  return p.bulk === true;
}

/**
 * Jana kotak pukal di gudang. Berbeza dengan `generateInbound`: tanpa COD,
 * tanpa lompatan keutamaan, dan satu gulungan rng sahaja per kotak (destinasi),
 * supaya fungsi ini tidak berkongsi turutan rng dengan parsel biasa.
 */
export function generateBulkInbound(
  count: number,
  destinations: readonly DeliveryZone[],
  senderAddress: string,
  deps: Deps,
  now: number,
): { packets: Packet[]; targets: Record<string, string> } {
  const packets: Packet[] = [];
  const targets: Record<string, string> = {};
  for (let i = 0; i < count; i++) {
    const dest = destinations[Math.floor(deps.rng() * destinations.length)];
    const weight = Math.round((BULK_WEIGHT.min + deps.rng() * (BULK_WEIGHT.max - BULK_WEIGHT.min)) * 10) / 10;
    const volume = Math.round(BULK_VOLUME.min + deps.rng() * (BULK_VOLUME.max - BULK_VOLUME.min));
    const base: NewPacket = {
      id: deps.createId(),
      trackingNumber: deps.createTrackingNumber("MSK"),
      senderAddress,
      // Penerima pukal ialah premis, bukan nama orang.
      receiverName: dest.name,
      receiverAddress: dest.name,
      areaCode: dest.areaCode,
      weight,
      volume,
      paymentMethod: "prepaid",
      codAmount: 0,
      now,
    };
    const p = createPacket(base);
    packets.push({ ...p, bulk: true });
    targets[p.id] = dest.id;
  }
  return { packets, targets };
}

/**
 * Bilangan kotak pukal satu kumpulan ikut kenderaan (Pelan 042):
 * van → kes terburuk setiap kotak (isi padu/berat maksimum) tetap muat,
 * 3–6 kotak; kenderaan lain → 0 (kotak pukal tidak muat).
 */
export function bulkBatchFor(model?: VehicleModel): number {
  if (!model || model.kind !== "van") return 0;
  return Math.min(
    6,
    Math.floor(Math.min(model.cargo.maxVolume / BULK_VOLUME.max, model.cargo.maxWeight / BULK_WEIGHT.max)),
  );
}
