import { createPacket } from "@/delivery/packet";
import { DELIVERY_ZONES, zoneById } from "@/lib/delivery-system";
import type { Parcel } from "@/online/protocol";
import type { DeliverySession } from "@/types/delivery";
import type { Packet } from "@/types/game";

export function parcelToPacket(parcel: Parcel, now: number): Packet {
  const zone = zoneById(parcel.zone);
  return createPacket({
    id: parcel.id,
    trackingNumber: parcel.tn,
    senderAddress: DELIVERY_ZONES[0].name,
    receiverName: parcel.name,
    receiverAddress: zone?.name ?? parcel.zone,
    areaCode: zone?.areaCode ?? "",
    weight: parcel.w,
    volume: parcel.v,
    paymentMethod: parcel.cod > 0 ? "cod" : "prepaid",
    codAmount: parcel.cod,
    now,
  });
}

export function mergePool(session: DeliverySession, pool: readonly Parcel[], now: number): DeliverySession {
  const cargoIds = new Set(session.cargo.map((p) => p.id));
  const previous = new Map(session.inbound.map((p) => [p.id, p]));
  const inbound = pool.filter((p) => !cargoIds.has(p.id)).map((p) => previous.get(p.id) ?? parcelToPacket(p, now));
  const targets = Object.fromEntries(pool.map((p) => [p.id, p.zone]));
  for (const p of session.cargo) if (session.targets[p.id]) targets[p.id] = session.targets[p.id];
  return { ...session, inbound, targets };
}
