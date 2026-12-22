import type { ActMessage, HelloMessage } from "@/online/protocol";
import { type Outbound, RoomCore, type RoomSnapshot, type StoredPos } from "@/online/room-core";
import { RoomDelivery, type RoomDeliverySnapshot } from "./room-delivery";

export const HOLD_MS = 60_000;
export type AwayEntry = [playerId: string, until: number, pos: StoredPos | null];

export class RoomHost extends RoomCore {
  private readonly delivery: RoomDelivery;
  private readonly away = new Map<string, AwayEntry>();

  constructor(
    code: string,
    createdAt: number,
    snapshot?: RoomSnapshot,
    delivery?: RoomDeliverySnapshot,
    away?: AwayEntry[],
  ) {
    super(code, createdAt, snapshot);
    this.delivery = new RoomDelivery(delivery?.rng ?? crypto.getRandomValues(new Uint32Array(1))[0], delivery);
    for (const entry of away ?? []) this.away.set(entry[0], entry);
  }

  deliverySnapshot(): RoomDeliverySnapshot {
    return this.delivery.snapshot();
  }

  awaySnapshot(): AwayEntry[] {
    return [...this.away.values()].map(([id, until, pos]) => [id, until, pos && { ...pos }]);
  }

  sweep(now: number): Outbound[] {
    let dropped = false;
    for (const [id, [, until]] of this.away) {
      if (until > now) continue;
      this.away.delete(id);
      if (this.delivery.drop(id)) dropped = true;
    }
    const to = this.socketIds();
    return dropped && to.length ? [this.pool(to)] : [];
  }

  private pool(to = this.socketIds()): Outbound {
    return { to, msg: { t: "pool", p: this.delivery.pool() } };
  }

  private board(): Outbound {
    const p = this.delivery.board(this.players().map((p) => p.id));
    return { to: this.socketIds(), msg: { t: "board", p, xp: p.map(([id]) => this.delivery.wallet(id).xp) } };
  }

  override hello(socket: string, msg: HelloMessage, hash: string, now: number) {
    const previous = this.socketIds().find((id) => this.playerOf(id) === msg.playerId);
    const previousPos = previous === undefined ? undefined : this.posOf(previous);
    const result = super.hello(socket, msg, hash, now);
    if (!result.ok) return result;
    const welcome = result.out[0].msg;
    if (welcome.t === "welcome") welcome.now = now;
    const swept = this.sweep(now);
    const pos = previousPos ?? this.away.get(msg.playerId)?.[2];
    if (pos) this.restorePos(socket, pos);
    this.away.delete(msg.playerId);
    result.out.splice(1, 0, { to: [socket], msg: { t: "held", p: this.delivery.held(msg.playerId) } });
    result.out.push(...(swept.length ? swept : [this.pool([socket])]), this.board());
    return result;
  }

  act(socket: string, msg: ActMessage, now: number): { out: Outbound[]; changed: boolean } | undefined {
    const player = this.playerOf(socket);
    if (!player) return undefined;
    const { reply, pool, board } = this.delivery.act(player, this.posOf(socket), msg, now);
    if (msg.a === "lobi") this.clearPosition(socket);
    const out: Outbound[] = [{ to: [socket], msg: reply }];
    if (pool) out.push(this.pool());
    if (board) out.push(this.board());
    return { out, changed: pool || board };
  }

  override leave(socket: string, now: number, keep = false): Outbound[] {
    const id = this.playerOf(socket);
    const pos = this.posOf(socket);
    const out = super.leave(socket, now);
    if (!id) return out;
    if (keep && (pos || this.delivery.held(id).length)) this.away.set(id, [id, now + HOLD_MS, pos ?? null]);
    const dropped = !keep && this.delivery.drop(id);
    if (!out.length) return out;
    if (dropped) out.push(this.pool());
    out.push(this.board());
    return out;
  }
}
