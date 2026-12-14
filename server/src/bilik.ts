import { DurableObject } from "cloudflare:workers";
import type { RoomDeliverySnapshot } from "@/bersama/room-delivery";
import { type AwayEntry, RoomHost } from "@/bersama/room-host";
import { type ErrorCode, hashSecret, parseClientMessage } from "@/online/protocol";
import { type Outbound, ROOM_TTL_MS, type RoomSnapshot, type StoredPos } from "@/online/room-core";

type SocketAttachment = { socket: string; pos?: StoredPos };
type StoredRoom = {
  code: string;
  createdAt: number;
  snapshot: RoomSnapshot;
  delivery?: RoomDeliverySnapshot;
  away?: AwayEntry[];
};
const ROOM = "room";

export class Bilik extends DurableObject<unknown> {
  private room?: RoomHost;
  private createdAt = 0;

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    const saved = ctx.storage.kv.get<StoredRoom>(ROOM);
    if (saved) {
      this.createdAt = saved.createdAt;
      this.room = new RoomHost(saved.code, saved.createdAt, saved.snapshot, saved.delivery, saved.away);
      for (const ws of ctx.getWebSockets()) {
        const { socket, pos } = ws.deserializeAttachment() as SocketAttachment;
        if (pos) this.room.restorePos(socket, pos);
      }
    }
  }

  private persist(room: RoomHost, membershipChanged = true) {
    const snapshot = room.snapshot();
    const away = room.awaySnapshot();
    this.ctx.storage.kv.put<StoredRoom>(ROOM, {
      code: room.code,
      createdAt: this.createdAt,
      snapshot,
      delivery: room.deliverySnapshot(),
      away,
    });
    if (!membershipChanged) return;
    const expiry = snapshot.emptySince === null ? Number.POSITIVE_INFINITY : snapshot.emptySince + ROOM_TTL_MS;
    const next = away.reduce((earliest, [, until]) => Math.min(earliest, until), expiry);
    return Number.isFinite(next) ? this.ctx.storage.setAlarm(next) : this.ctx.storage.deleteAlarm();
  }

  async init(code: string): Promise<boolean> {
    if (this.room) return false;
    this.createdAt = Date.now();
    this.room = new RoomHost(code, this.createdAt);
    await this.persist(this.room);
    return true;
  }

  exists(): boolean {
    return !!this.room && !this.room.expired(Date.now());
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response(null, { status: 426 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ socket: crypto.randomUUID() });
    // Tunggu hello sebelum menghantar ralat supaya pelayar sudah menerima naik taraf 101.
    return new Response(null, { status: 101, webSocket: client });
  }

  private socketId(ws: WebSocket): string {
    return (ws.deserializeAttachment() as { socket: string }).socket;
  }

  private reject(ws: WebSocket, code: ErrorCode) {
    ws.send(JSON.stringify({ t: "err", code }));
    ws.close(1008, code);
  }

  private dispatch(out: Outbound[], close: string[] = []) {
    const sockets = new Map(this.ctx.getWebSockets().map((ws) => [this.socketId(ws), ws]));
    for (const { to, msg } of out) {
      const data = JSON.stringify(msg);
      for (const id of to) {
        const peer = sockets.get(id);
        if (peer?.readyState === WebSocket.OPEN) peer.send(data);
      }
    }
    for (const id of close) sockets.get(id)?.close(1008);
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const room = this.room;
    const now = Date.now();
    if (!room || room.expired(now)) return this.reject(ws, "bilik-tiada");
    const socket = this.socketId(ws);
    if (!room.allow(socket, now)) return this.reject(ws, "kadar");
    const msg = parseClientMessage(raw);
    if (!msg) return this.reject(ws, "mesej");
    if (msg.t === "pos") {
      if (!room.hasSocket(socket)) return this.reject(ws, "mesej");
      const before = room.posOf(socket);
      const out = room.pos(socket, msg, now);
      const pos = room.posOf(socket);
      if (pos && pos !== before) ws.serializeAttachment({ socket, pos } satisfies SocketAttachment);
      if (out.length) this.dispatch(out);
      return;
    }
    if (msg.t === "act") {
      const result = room.act(socket, msg, now);
      if (!result) return this.reject(ws, "mesej");
      if (msg.a === "lobi") ws.serializeAttachment({ socket } satisfies SocketAttachment);
      if (result.changed) this.persist(room, false);
      this.dispatch(result.out);
      return;
    }
    const hash = await hashSecret(msg.secret);
    if (ws.readyState !== WebSocket.OPEN) return;
    if (room !== this.room || room.expired(Date.now())) return this.reject(ws, "bilik-tiada");
    const result = room.hello(socket, msg, hash, Date.now());
    const pos = result.ok ? room.posOf(socket) : undefined;
    if (pos) ws.serializeAttachment({ socket, pos } satisfies SocketAttachment);
    const saved = result.ok ? this.persist(room) : undefined;
    this.dispatch(result.out, result.close);
    await saved;
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string) {
    const room = this.room;
    if (room) {
      const id = this.socketId(ws);
      const wasMember = room.hasSocket(id);
      const out = room.leave(id, Date.now(), code !== 1000);
      if (wasMember) {
        const saved = this.persist(room);
        this.dispatch(out);
        await saved;
      }
    }
    if (ws.readyState !== WebSocket.CLOSED) ws.close(code === 1006 || code === 1005 ? 1000 : code, reason);
  }

  async webSocketError(ws: WebSocket) {
    await this.webSocketClose(ws, 1011, "mesej");
  }

  async alarm() {
    const room = this.room;
    if (!room) return;
    const now = Date.now();
    if (room.expired(now)) {
      this.room = undefined;
      await this.ctx.storage.deleteAll();
      return;
    }
    const out = room.sweep(now);
    const saved = this.persist(room);
    this.dispatch(out);
    await saved;
  }
}
