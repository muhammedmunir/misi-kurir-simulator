import { isBulk } from "@/delivery/bulk";
import { EXPRESS_MIN_REPUTATION } from "@/delivery/express";
import { type CargoLimits, createManifest, loadPacket } from "@/delivery/manifest";
import { advance, createPacket } from "@/delivery/packet";
import { isPallet } from "@/delivery/pallet";
import type { DeliverySession, DeliveryZone } from "@/types/delivery";
import type { Packet } from "@/types/game";
import type { VehicleModel } from "@/vehicles/catalog";
import { sebut } from "@/vehicles/sebutan";
import { namaPenerima } from "@/world/premises";

/** Paket terbesar yang boleh dijana `generateInbound`: isi padu 6 L, berat 5 kg. */
const LARGEST_PACKET_VOLUME = 6;
const LARGEST_PACKET_WEIGHT = 5;
/** Langka maksimum parsel gudang dalam satu kumpulan (kereta besar). */
const CAR_MAX_BATCH = 16;
/** Kumpulan lalai gudang; sama dengan `INBOUND_BATCH` di delivery-system (tiada import balikan). */
const DEFAULT_BATCH = 5;

export interface Deps {
  createId: () => string;
  createTrackingNumber: (prefix: string) => string;
  rng: () => number;
  /** Syif malam: bayaran asas lebih tinggi. */
  malam?: boolean;
}

/** Warehouse building footprint (world units). Door faces -z (towards the z=0 road). */
export const WAREHOUSE = {
  center: { x: 20, z: 20 },
  width: 20,
  depth: 14,
  doorWidth: 6,
} as const;

/** Tiang besi di ambang pintu, x dari tengah pintu: orang dan troli lalu di celahnya, kenderaan berhenti di luar. */
export const TIANG_PINTU = [-2.25, -0.75, 0.75, 2.25] as const;
export const TIANG_JEJARI = 0.08;

/**
 * Saiz kumpulan parsel gudang ikut kenderaan aktif (Pelan 041).
 *
 * Bukan kereta → `INBOUND_BATCH` (5): ekonomi sedia ada tidak berubah.
 * Kereta → kes terburuk setiap paket (6 L, 5 kg) tetap muat:
 * `min(16, floor(min(maxVolume / 6, maxWeight / 5)))` → Hatchback 8, Sedan 10; lebih selepas naik taraf di bengkel.
 */
export function inboundBatchFor(model?: VehicleModel): number {
  if (!model || model.kind !== "kereta") return DEFAULT_BATCH;
  return Math.min(
    CAR_MAX_BATCH,
    Math.floor(Math.min(model.cargo.maxVolume / LARGEST_PACKET_VOLUME, model.cargo.maxWeight / LARGEST_PACKET_WEIGHT)),
  );
}

/** New arrivals at the warehouse, each addressed to one of `destinations`. */
export function generateInbound(
  count: number,
  destinations: readonly DeliveryZone[],
  senderAddress: string,
  deps: Deps,
  now: number,
  reputation = 0,
  peluangEkspres = 0.2,
): { packets: Packet[]; targets: Record<string, string> } {
  const packets: Packet[] = [];
  const targets: Record<string, string> = {};
  for (let i = 0; i < count; i++) {
    const dest = destinations[Math.floor(deps.rng() * destinations.length)];
    // Gulungan nama lama kekal supaya turutan rng tidak berubah.
    deps.rng();
    const weight = Math.round((0.5 + deps.rng() * 4.5) * 10) / 10;
    const volume = 2 + Math.floor(deps.rng() * 5);
    // ~40% parsel adalah COD; jumlah RM10.00–RM95.50 dalam gandaan 50 sen.
    // Turutan gulungan rng adalah kontrak: destinasi, penerima, berat, isi padu, COD?, jumlah.
    const isCod = deps.rng() < 0.4;
    const codAmount = isCod ? 10 + Math.floor(deps.rng() * 172) * 0.5 : 0;
    const p = createPacket({
      id: deps.createId(),
      trackingNumber: deps.createTrackingNumber("MSK"),
      senderAddress,
      receiverName: namaPenerima(dest.id),
      receiverAddress: dest.name,
      areaCode: dest.areaCode,
      weight,
      volume,
      paymentMethod: isCod ? "cod" : "prepaid",
      codAmount,
      now,
    });
    if (reputation >= EXPRESS_MIN_REPUTATION && deps.rng() < peluangEkspres) p.priority = "express";
    packets.push(p);
    targets[p.id] = dest.id;
  }
  return { packets, targets };
}

type Outcome = { ok: true; session: DeliverySession } | { ok: false; error: string };

const canEditLoad = (s: DeliverySession) => s.phase === "idle" || s.phase === "loading";

/** Simulated barcode scan: received → sorting → ready_to_dispatch. */
export function scanPacket(s: DeliverySession, packetId: string, now: number): Outcome {
  const p = s.inbound.find((x) => x.id === packetId);
  if (!p) return { ok: false, error: "Parsel tiada di gudang" };
  if (p.status !== "received") return { ok: false, error: "Parsel sudah diimbas" };
  const ready = advance(p, ["sorting", "ready_to_dispatch"], "Diimbas dan diisih", now);
  return { ok: true, session: { ...s, inbound: s.inbound.map((x) => (x.id === packetId ? ready : x)) } };
}

const LOAD_ERRORS: Record<string, string> = {
  not_ready: "Imbas parsel dahulu",
  over_weight: "Melebihi had berat kenderaan",
  over_volume: "Tiada ruang dalam kotak motor",
  already_loaded: "Parsel sudah dimuat",
  manifest_closed: "Manifest sudah ditutup",
};

/** Mesej muatan ikut kenderaan (Pelan 042): van menyebut van, bukan kotak motor. */
function loadErrorsFor(vehicleName = "motor"): Record<string, string> {
  if (vehicleName === "motor") return LOAD_ERRORS;
  return {
    ...LOAD_ERRORS,
    over_weight: `Melebihi had berat ${sebut(vehicleName)}`,
    over_volume: `Tiada ruang dalam ${vehicleName === "basikal" ? "bakul basikal" : sebut(vehicleName)}`,
  };
}

/** Load one scanned packet; opens a manifest on the first load. Tanpa `vehicleName`, hanya had muatan disemak. */
export function loadOntoVehicle(
  s: DeliverySession,
  packetId: string,
  limits: CargoLimits,
  createId: () => string,
  now: number,
  vehicleName?: string,
): Outcome {
  if (!canEditLoad(s)) return { ok: false, error: "Tidak boleh memuat semasa penghantaran" };
  const p = s.inbound.find((x) => x.id === packetId);
  if (!p) return { ok: false, error: "Parsel tiada di gudang" };
  // Isi padu sahaja tidak memadai: kereta yang dinaik taraf cukup besar untuk kotak pukal.
  if (isBulk(p) && vehicleName && vehicleName !== "van") return { ok: false, error: "Perlu van" };
  const manifest = s.manifest ?? createManifest(createId(), now);
  const r = loadPacket(manifest, p, limits, now);
  if (!r.ok) return { ok: false, error: loadErrorsFor(vehicleName)[r.error] };
  return {
    ok: true,
    session: {
      ...s,
      phase: "loading",
      manifest: r.manifest,
      inbound: s.inbound.filter((x) => x.id !== packetId),
      cargo: [...s.cargo, r.packet],
    },
  };
}

/** Leave the warehouse: every loaded packet goes out for delivery. */
export function dispatch(s: DeliverySession, now: number): Outcome {
  if (s.phase !== "loading" || s.cargo.length === 0) return { ok: false, error: "Muat sekurang-kurangnya satu parsel" };
  const cargo = s.cargo.map((p) => advance(p, ["in_transit", "out_for_delivery"], "Keluar untuk penghantaran", now));
  // Kurier mengangkat semua parsel yang dimuat; mesti diletak dalam motor sebelum menunggang.
  // Pelan 042: kotak pukal terlalu besar untuk diangkat — kekal dalam van.
  const carry = cargo.filter((p) => !isBulk(p) && !isPallet(p)).map((p) => p.id);
  return { ok: true, session: { ...s, phase: "delivering", cargo, panelOpen: false, carry } };
}

/** Cargo load against limits, for the "2/3 parsel, 4.1/15 kg" indicator. */
export function cargoUsage(s: DeliverySession, limits: CargoLimits) {
  return {
    packets: s.cargo.length,
    weight: Math.round((s.manifest?.totalWeight ?? 0) * 10) / 10,
    maxWeight: limits.maxWeight,
    volume: s.manifest?.totalVolume ?? 0,
    maxVolume: limits.maxVolume,
  };
}
