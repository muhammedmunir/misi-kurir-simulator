import type { ActMessage, HelloMessage } from "@/online/protocol";
import type { Outbound } from "@/online/room-core";
import { RoomCore, type RoomSnapshot } from "@/online/room-core";
import { RoomDelivery, type RoomDeliverySnapshot } from "./room-delivery";

export class RoomHost extends RoomCore {
  private readonly delivery: RoomDelivery;

  constructor(code: string, createdAt: number, snapshot?: RoomSnapshot, delivery?: RoomDeliverySnapshot) {
    super(code, createdAt, snapshot);
    this.delivery = new RoomDelivery(delivery?.rng ?? crypto.getRandomValues(new Uint32Array(1))[0], delivery);
  }

  deliverySnapshot(): RoomDeliverySnapshot {
    return this.delivery.snapshot();
  }

  private pool(to = this.socketIds()): Outbound {
    return { to, msg: { t: "pool", p: this.delivery.pool() } };
  }

  private board(): Outbound {
    return { to: this.socketIds(), msg: { t: "board", p: this.delivery.board(this.players().map((p) => p.id)) } };
  }

  override hello(socket: string, msg: HelloMessage, hash: string, now: number) {
    const result = super.hello(socket, msg, hash, now);
    if (result.ok) result.out.push(this.pool([socket]), this.board());
    return result;
  }

  act(socket: string, msg: ActMessage, now: number): { out: Outbound[]; changed: boolean } | undefined {
    const player = this.playerOf(socket);
    if (!player) return undefined;
    const { reply, pool, board } = this.delivery.act(player, this.posOf(socket), msg, now);
    const out: Outbound[] = [{ to: [socket], msg: reply }];
    if (pool) out.push(this.pool());
    if (board) out.push(this.board());
    return { out, changed: pool || board };
  }

  override leave(socket: string, now: number): Outbound[] {
    const id = this.playerOf(socket);
    const out = super.leave(socket, now);
    if (!id) return out;
    const dropped = this.delivery.drop(id);
    if (!out.length) return out;
    if (dropped) out.push(this.pool());
    out.push(this.board());
    return out;
  }
}
