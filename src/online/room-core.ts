import { createLimiter } from "./limiter";
import {
  type ErrorCode,
  type HelloMessage,
  MAX_ROOM_PLAYERS,
  PROTOCOL_VERSION,
  type RoomPlayer,
  type ServerMessage,
  cleanName,
} from "./protocol";

export const ROOM_TTL_MS = 24 * 60 * 60 * 1000;
export const MESSAGE_LIMIT = { count: 45, windowMs: 3000 };
export type Outbound = { to: string[]; msg: ServerMessage };
type KnownPlayer = RoomPlayer & { hash: string };
export type RoomSnapshot = { known: KnownPlayer[]; sockets: [string, string][]; emptySince: number | null };
type HelloResult = { ok: boolean; out: Outbound[]; close: string[] };

export class RoomCore {
  private readonly known: Map<string, KnownPlayer>;
  private sockets: Map<string, string>;
  private emptySince: number | null;
  private readonly limiter = createLimiter({ limit: MESSAGE_LIMIT.count, windowMs: MESSAGE_LIMIT.windowMs });

  constructor(
    readonly code: string,
    createdAt: number,
    snapshot?: RoomSnapshot,
  ) {
    this.known = new Map(snapshot?.known.map((player) => [player.id, { ...player }]));
    this.sockets = new Map(snapshot?.sockets);
    this.emptySince = snapshot ? snapshot.emptySince : createdAt;
  }

  snapshot(): RoomSnapshot {
    return {
      known: Array.from(this.known.values(), (player) => ({ ...player })),
      sockets: [...this.sockets],
      emptySince: this.emptySince,
    };
  }

  players(): RoomPlayer[] {
    return Array.from(this.sockets.values(), (id) => ({ id, name: this.known.get(id)?.name ?? "" }));
  }

  allow(socket: string, now: number): boolean {
    return this.limiter.hit(socket, now);
  }

  expired(now: number): boolean {
    return this.emptySince !== null && now >= this.emptySince + ROOM_TTL_MS;
  }

  hello(socket: string, msg: HelloMessage, hash: string, _now: number): HelloResult {
    const reject = (code: ErrorCode): HelloResult => ({
      ok: false,
      out: [{ to: [socket], msg: { t: "err", code } }],
      close: [socket],
    });
    if (this.sockets.has(socket)) return reject("mesej");
    if (msg.v !== PROTOCOL_VERSION) return reject("versi");
    const name = cleanName(msg.name);
    if (name === null) return reject("nama");
    const id = msg.playerId;
    const known = this.known.get(id);
    if (known && known.hash !== hash) return reject("kunci-salah");
    const previous = [...this.sockets].find(([, playerId]) => playerId === id)?.[0];
    if (!previous && this.sockets.size >= MAX_ROOM_PLAYERS) return reject("bilik-penuh");
    this.known.set(id, { id, name, hash });
    this.emptySince = null;
    if (previous) {
      this.sockets = new Map(
        Array.from(this.sockets, ([key, playerId]) => [key === previous ? socket : key, playerId]),
      );
      this.limiter.clear(previous);
    } else {
      this.sockets.set(socket, id);
    }
    const out: Outbound[] = [
      { to: [socket], msg: { t: "welcome", v: PROTOCOL_VERSION, you: id, code: this.code, players: this.players() } },
    ];
    const others = [...this.sockets.keys()].filter((key) => key !== socket);
    if (previous) out.push({ to: [previous], msg: { t: "err", code: "diganti" } });
    if (others.length && (!previous || known?.name !== name)) {
      out.push({ to: others, msg: { t: "join", player: { id, name } } });
    }
    return { ok: true, out, close: previous ? [previous] : [] };
  }

  leave(socket: string, now: number): Outbound[] {
    this.limiter.clear(socket);
    const id = this.sockets.get(socket);
    if (id === undefined) return [];
    this.sockets.delete(socket);
    if (this.sockets.size === 0) {
      this.emptySince = now;
      return [];
    }
    return [{ to: [...this.sockets.keys()], msg: { t: "leave", id } }];
  }
}
