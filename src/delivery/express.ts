import { reputationStars } from "@/career/reputation";
import type { DeliverySession } from "@/types/delivery";
import type { Packet } from "@/types/game";

export const EXPRESS_WINDOW_MS = 240_000;
/** Makanan sejuk lebih cepat daripada parsel. */
export const MASA_MAKANAN_MS = 180_000;
export const EXPRESS_MIN_REPUTATION = 20;
export const EXPRESS_MULTIPLIER = 1.5;

export function expressDeadline(packet: Packet): number | null {
  if (packet.priority !== "express") return null;
  const start = packet.history.find((entry) => entry.status === "out_for_delivery");
  return start ? start.timestamp + (packet.makanan ? MASA_MAKANAN_MS : EXPRESS_WINDOW_MS) : null;
}

export function expressOutcome(packet: Packet, deliveredAt: number): "tepat" | "lewat" | null {
  const deadline = expressDeadline(packet);
  return deadline === null ? null : deliveredAt <= deadline ? "tepat" : "lewat";
}

export const MATA_AWAL = 150;
/** Ekspres yang sampai dengan sekurang-kurangnya satu pertiga masanya masih berbaki. */
export function sampaiAwal(packet: Packet, now: number): boolean {
  const deadline = expressDeadline(packet);
  return deadline !== null && deadline - now >= (packet.makanan ? MASA_MAKANAN_MS : EXPRESS_WINDOW_MS) / 3;
}

/** Jam permainan berhenti antara `dari` dan `hingga`: masa manifest dan parsel yang belum dihantar turut berhenti. */
export function jedaMasa(s: DeliverySession, dari: number, hingga: number): DeliverySession {
  const anjak = (t: number) => t + Math.max(0, hingga - Math.max(dari, t));
  return {
    ...s,
    manifest: s.manifest && { ...s.manifest, createdAt: anjak(s.manifest.createdAt) },
    cargo: s.cargo.map((p) =>
      p.status === "out_for_delivery"
        ? {
            ...p,
            history: p.history.map((h) =>
              h.status === "out_for_delivery" ? { ...h, timestamp: anjak(h.timestamp) } : h,
            ),
          }
        : p,
    ),
  };
}

export function reputationBonusPercent(reputation: number): number {
  return reputationStars(reputation) * 5;
}

export function rewardWithBonuses(
  base: number,
  { express, reputation }: { express: ReturnType<typeof expressOutcome>; reputation: number },
): number {
  const multiplier =
    express === "lewat"
      ? 1
      : (1 + reputationBonusPercent(reputation) / 100) * (express === "tepat" ? EXPRESS_MULTIPLIER : 1);
  return Math.round((base * multiplier + Number.EPSILON) * 100) / 100;
}
