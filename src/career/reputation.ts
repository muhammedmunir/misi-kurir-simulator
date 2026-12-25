import type { Player } from "@/types/game";
import type { ParkingCheck } from "@/vehicles/motor-state";

export const REPUTATION_MAX = 100;

export type DeliveryOutcome = "home" | "neighbour" | "titip" | "absent" | "refuse";

/**
 * Reputasi ganjaran/hukuman untuk satu cubaan serahan.
 * - home/neighbour +2, titip +1, absent/refuse 0;
 * - jika motor diparkir di alamat ini: dalam kotak +1, luar kotak −2;
 * - parkir di alamat lain atau jauh tidak dikira.
 */
export function reputationDelta(args: {
  outcome: DeliveryOutcome;
  zoneId: string;
  parking: ParkingCheck | null;
}): number {
  const { outcome, zoneId, parking } = args;
  let delta = outcome === "home" || outcome === "neighbour" ? 2 : outcome === "titip" ? 1 : 0;
  if (parking && parking.zoneId === zoneId) {
    delta += parking.proper ? 1 : -2;
  }
  return delta;
}

/** Reputasi kekal antara 0 dan had. */
export const hadReputasi = (rep: number): number => Math.max(0, Math.min(REPUTATION_MAX, rep));

/** Statistik pemain selepas satu cubaan serahan. Tidak mengubah objek asal. */
export function applyDeliveryOutcome(player: Player, args: { success: boolean; reputation: number }): Player {
  const reputation = hadReputasi(player.reputation + args.reputation);
  return {
    ...player,
    totalDeliveries: player.totalDeliveries + 1,
    successfulDeliveries: player.successfulDeliveries + (args.success ? 1 : 0),
    failedDeliveries: player.failedDeliveries + (args.success ? 0 : 1),
    reputation,
    updatedAt: Date.now(),
  };
}

/** Bintang 0–5; setiap 20 mata = 1 bintang, dibundarkan ke bawah. */
export function reputationStars(rep: number): number {
  return Math.min(5, Math.floor(rep / 20));
}
