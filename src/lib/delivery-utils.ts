import type { DeliveryZone } from "@/types/delivery";
import { isInRect } from "@/vehicles/motor-state";

const INTERACT_RADIUS = 4;

/** `dok`: petak parkir industri turut dikira sebagai alamat (pemandu dan kerja palet, bukan kurier yang membawa parsel). */
export function findNearbyInteractable(
  playerPos: { x: number; z: number },
  zones: DeliveryZone[],
  dok = true,
): DeliveryZone | null {
  let closest: DeliveryZone | null = null;
  let closestDist = INTERACT_RADIUS;

  for (const zone of zones) {
    if (!zone.interactable) continue;
    if (dok && zone.areaCode === "industri" && zone.parking && isInRect(playerPos, zone.parking)) return zone;
    const dx = playerPos.x - zone.position.x;
    const dz = playerPos.z - zone.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);

    if (dist < closestDist) {
      closestDist = dist;
      closest = zone;
    }
  }

  return closest;
}

export function getInteractionMessage(zone: DeliveryZone, hasPacket: boolean, deliveryTargetId: string | null): string {
  if (zone.type === "pickup" && !hasPacket) {
    return `Pilih parsel dari ${zone.name}`;
  }
  if (zone.type === "delivery" && hasPacket && zone.id === deliveryTargetId) {
    return `Serahkan parsel ke ${zone.name}`;
  }
  if (zone.type === "pickup" && hasPacket) {
    return "Anda sudah ada parsel. Hantar dulu yang sedia ada.";
  }
  return "Tiada aktiviti di sini";
}
