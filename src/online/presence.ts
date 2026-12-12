export const INTEREST_RADIUS = 150;
export const ONLINE_SPAWN = { x: 0, z: 0 };
export const SPAWN_RADIUS = 40;
export const FIX_INTERVAL_MS = 1000;
export const REMOTE_KINDS = ["kaki", "basikal", "motor", "kereta", "van", "lori"] as const;
export type RemoteKind = (typeof REMOTE_KINDS)[number];
export const KIND_MAX_SPEED: Record<RemoteKind, number> = {
  kaki: 5.5,
  basikal: 6.5,
  motor: 30,
  kereta: 28,
  van: 22,
  lori: 17,
};
export const WORLD_BOUNDS = { minX: -166, maxX: 300, minZ: -166, maxZ: 166 };

export type PosMessage = { t: "pos"; x: number; z: number; h: number; vk: RemoteKind; s: number; seq: number };
export type Presence = Pick<PosMessage, "x" | "z" | "h" | "s">;
type Location = Pick<PosMessage, "x" | "z" | "vk">;

export function wrapHeading(h: number): number {
  const angle = h % (2 * Math.PI);
  if (angle <= -Math.PI) return angle + 2 * Math.PI;
  return angle > Math.PI ? angle - 2 * Math.PI : angle;
}

export function roundPresence({ x, z, h, s }: Presence): Presence {
  return {
    x: Math.round(x * 10) / 10,
    z: Math.round(z * 10) / 10,
    h: Math.round(wrapHeading(h) * 100) / 100,
    s: Math.round(s * 10) / 10,
  };
}

export function plausibleMove(prev: Location & { at: number }, next: Location, now: number): boolean {
  const dt = Math.min(10, Math.max(0, (now - prev.at) / 1000));
  const limit = Math.max(KIND_MAX_SPEED[prev.vk], KIND_MAX_SPEED[next.vk]) * 1.5 * dt + 2;
  return Math.hypot(next.x - prev.x, next.z - prev.z) <= limit;
}
