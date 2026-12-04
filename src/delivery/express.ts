import { reputationStars } from "@/career/reputation";
import type { Packet } from "@/types/game";

export const EXPRESS_WINDOW_MS = 240_000;
export const EXPRESS_MIN_REPUTATION = 20;
export const EXPRESS_MULTIPLIER = 1.5;

export function expressDeadline(packet: Packet): number | null {
  if (packet.priority !== "express") return null;
  const start = packet.history.find((entry) => entry.status === "out_for_delivery");
  return start ? start.timestamp + EXPRESS_WINDOW_MS : null;
}

export function expressOutcome(packet: Packet, deliveredAt: number): "tepat" | "lewat" | null {
  const deadline = expressDeadline(packet);
  return deadline === null ? null : deliveredAt <= deadline ? "tepat" : "lewat";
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
