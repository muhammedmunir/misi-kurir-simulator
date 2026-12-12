import { type PosMessage, REMOTE_KINDS, type RemoteKind, WORLD_BOUNDS } from "./presence";

export const PROTOCOL_VERSION = 1;
export const MAX_MESSAGE_CHARS = 2048;
export const MAX_ROOM_PLAYERS = 8;

export type HelloMessage = {
  t: "hello";
  v: number;
  playerId: string;
  secret: string;
  name: string;
};
export type ClientMessage = HelloMessage | PosMessage;
export type SnapEntry = [id: string, x: number, z: number, h: number, vk: RemoteKind, s: number];
export type RoomPlayer = { id: string; name: string };

const errors = {
  versi: "Versi permainan tidak sepadan. Muat semula halaman.",
  nama: "Nama samaran mesti 3–16 aksara: huruf, nombor, ruang, sempang atau garis bawah.",
  "bilik-penuh": "Bilik ini sudah penuh.",
  "bilik-tiada": "Bilik tidak ditemui. Semak kod bilik.",
  "kunci-salah": "Identiti peranti tidak sepadan dengan rekod bilik.",
  diganti: "Sambungan ini diganti oleh tab lain.",
  kadar: "Terlalu banyak cubaan. Cuba lagi kemudian.",
  mesej: "Pelayan menerima mesej yang tidak sah.",
};
export type ErrorCode = keyof typeof errors;
export type ServerMessage =
  | { t: "welcome"; v: number; you: string; code: string; players: RoomPlayer[] }
  | { t: "join"; player: RoomPlayer }
  | { t: "leave"; id: string }
  | { t: "snap"; p: SnapEntry[] }
  | { t: "fix"; x: number; z: number; h: number }
  | { t: "err"; code: ErrorCode };

export function errorText(code: ErrorCode): string {
  return errors[code];
}

export function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.trim().replace(/\s+/g, " ");
  return /^[\p{L}\p{N} _-]{3,16}$/u.test(name) ? name : null;
}

export function isPlayerId(value: unknown): value is string {
  return (
    typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value)
  );
}

export function isSecret(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{32}$/.test(value);
}

export function parseClientMessage(raw: unknown): ClientMessage | null {
  if (typeof raw !== "string" || raw.length > MAX_MESSAGE_CHARS) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return null;
    const { t, v, playerId, secret, name, x, z, h, vk, s, seq } = value as Record<string, unknown>;
    if (t === "pos") {
      const kind = REMOTE_KINDS.find((item) => item === vk);
      if (
        typeof x !== "number" ||
        !Number.isFinite(x) ||
        x < WORLD_BOUNDS.minX ||
        x > WORLD_BOUNDS.maxX ||
        typeof z !== "number" ||
        !Number.isFinite(z) ||
        z < WORLD_BOUNDS.minZ ||
        z > WORLD_BOUNDS.maxZ ||
        typeof h !== "number" ||
        !Number.isFinite(h) ||
        kind === undefined ||
        typeof s !== "number" ||
        !Number.isFinite(s) ||
        Math.abs(s) > 60 ||
        typeof seq !== "number" ||
        !Number.isSafeInteger(seq) ||
        seq < 0
      )
        return null;
      return { t, x, z, h, vk: kind, s, seq };
    }
    if (
      t !== "hello" ||
      typeof v !== "number" ||
      !Number.isSafeInteger(v) ||
      !isPlayerId(playerId) ||
      !isSecret(secret) ||
      typeof name !== "string" ||
      name.length > 64
    )
      return null;
    return { t, v, playerId, secret, name };
  } catch {
    return null;
  }
}

export function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function hashSecret(secret: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return hex(new Uint8Array(digest));
}
