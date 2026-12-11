import { createPacket } from "@/delivery/packet";
import type { DeliveryZone } from "@/types/delivery";
import type { Packet } from "@/types/game";
import type { VehicleModel } from "@/vehicles/catalog";
import type { Deps } from "@/warehouse/warehouse-logic";
import { INDUSTRIAL_ZONES } from "@/world/industrial";

export const PALLET_ZONE_IDS: readonly string[] = INDUSTRIAL_ZONES.map((zone) => zone.id);

export const PALLET_VOLUME = { min: 500, max: 700 };
export const PALLET_WEIGHT = { min: 150, max: 300 };
export const PALLET_REWARD_MIN = 70;
export const PALLET_REWARD_MAX = 140;

export function isPallet(packet: Packet): boolean {
  return packet.pallet === true;
}

export function generatePalletInbound(
  count: number,
  destinations: readonly DeliveryZone[],
  senderAddress: string,
  deps: Deps,
  now: number,
): { packets: Packet[]; targets: Record<string, string> } {
  const packets: Packet[] = [];
  const targets: Record<string, string> = {};
  if (destinations.length === 0) return { packets, targets };
  for (let i = 0; i < count; i++) {
    const zone = destinations[Math.floor(deps.rng() * destinations.length)];
    const size = deps.rng();
    const packet = createPacket({
      id: deps.createId(),
      trackingNumber: deps.createTrackingNumber("MSK"),
      senderAddress,
      receiverName: zone.name,
      receiverAddress: zone.name,
      areaCode: zone.areaCode,
      weight: Math.round(PALLET_WEIGHT.min + size * (PALLET_WEIGHT.max - PALLET_WEIGHT.min)),
      volume: Math.round(PALLET_VOLUME.min + size * (PALLET_VOLUME.max - PALLET_VOLUME.min)),
      paymentMethod: "prepaid",
      codAmount: 0,
      now,
    });
    packets.push({ ...packet, pallet: true });
    targets[packet.id] = zone.id;
  }
  return { packets, targets };
}

export function palletBatchFor(model?: VehicleModel): number {
  if (model?.kind !== "lori") return 0;
  return Math.min(
    8,
    Math.floor(Math.min(model.cargo.maxVolume / PALLET_VOLUME.max, model.cargo.maxWeight / PALLET_WEIGHT.max)),
  );
}
