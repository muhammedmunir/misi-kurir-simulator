import { DurableObject } from "cloudflare:workers";
import type { Catatan } from "@/bersama/papan";
import type { RoomDeliverySnapshot } from "@/bersama/room-delivery";
import { type AwayEntry, RoomHost } from "@/bersama/room-host";
import { bukaProfil, urusAct } from "@/bersama/urus-kekal";
import { createLimiter } from "@/online/limiter";
import { type ErrorCode, hashSecret, parseClientMessage } from "@/online/protocol";
import { type Outbound, ROOM_TTL_MS, type RoomSnapshot, type StoredPos } from "@/online/room-core";

import type { StorPemain } from "@/bersama/pemain-kekal";
import { type PapanPendahulu, storPapan } from "./papan";
import { type Pemain, storPemain } from "./pemain";
import { type Senarai, senaraiAwam } from "./senarai";

export type EnvKekal = {
  DEV_ORIGINS?: string;
  JAM_ANJAK?: string;
  PEMAIN: DurableObjectNamespace<Pemain>;
  SENARAI: DurableObjectNamespace<Senarai>;
  PAPAN: DurableObjectNamespace<PapanPendahulu>;
};
type SocketAttachment = { socket: string; pos?: StoredPos };
type StoredRoom = {
  code: string;
  createdAt: number;
  snapshot: RoomSnapshot;
  delivery?: RoomDeliverySnapshot;
  away?: AwayEntry[];
  profil?: [string, string[]][];
  awam?: boolean;
};
const ROOM = "room";
/** Lapan pemain, sambungan lama yang belum ditutup, dan sambungan yang belum menghantar hello. */
const SOKET_MAKS = 32;

export class Bilik extends DurableObject<EnvKekal | undefined> {
  private room?: RoomHost;
  private createdAt = 0;
  private awam = false;
  /** Setiap kod baharu menulis beberapa objek storan. */
  private readonly kod = createLimiter({ limit: 5, windowMs: 60_000 });
  private readonly stor: StorPemain | undefined;
  private readonly catat: ((c: Catatan) => Promise<void>) | undefined;

  /** Ujian sahaja: jam bilik dianjak supaya hari bermula 08:00. Sentiasa sifar pada pelayan sebenar. */
  private readonly anjak: number;
  private kini = () => Date.now() + this.anjak;

  constructor(ctx: DurableObjectState, env?: EnvKekal) {
    super(ctx, env);
    this.anjak = env?.DEV_ORIGINS === "1" ? Number(env.JAM_ANJAK ?? 0) : 0;
    this.stor = env?.PEMAIN && storPemain(env.PEMAIN);
    this.catat = env?.PAPAN && (async (c) => storPapan(env).catat(c));
    const saved = ctx.storage.kv.get<StoredRoom>(ROOM);
    if (saved) {
      this.createdAt = saved.createdAt;
      this.awam = saved.awam ?? false;
      this.room = new RoomHost(saved.code, saved.createdAt, saved.snapshot, saved.delivery, saved.away, saved.profil);
      this.room.sembangDibuka = !this.awam;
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
      profil: room.profilSnapshot(),
      awam: this.awam,
    });
    if (!membershipChanged) return;
    this.lapor(room);
    const expiry = snapshot.emptySince === null ? Number.POSITIVE_INFINITY : snapshot.emptySince + ROOM_TTL_MS;
    const next = away.reduce((earliest, [, until]) => Math.min(earliest, until), expiry);
    return Number.isFinite(next) ? this.ctx.storage.setAlarm(next - this.anjak) : this.ctx.storage.deleteAlarm();
  }

  /** Beritahu direktori bilangan pemain; kegagalan tidak menjejaskan bilik. */
  private lapor(room: RoomHost) {
    if (this.awam && this.env)
      this.ctx.waitUntil(
        senaraiAwam(this.env)
          .lapor(room.code, room.socketIds().length)
          .catch(() => {}),
      );
  }

  async init(code: string, awam = false): Promise<boolean> {
    if (this.room) return false;
    this.awam = awam;
    this.createdAt = this.kini();
    this.room = new RoomHost(code, this.createdAt);
    this.room.sembangDibuka = !awam;
    await this.persist(this.room);
    return true;
  }

  exists(): boolean {
    return !!this.room && !this.room.expired(this.kini());
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response(null, { status: 426 });
    if (this.ctx.getWebSockets().length >= SOKET_MAKS) return new Response(null, { status: 503 });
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
    const now = this.kini();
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
    if (msg.t === "isyarat") {
      if (!room.hasSocket(socket)) return this.reject(ws, "mesej");
      return this.dispatch(room.isyarat(socket, msg.k, now));
    }
    if (msg.t === "sembang") {
      if (!room.hasSocket(socket)) return this.reject(ws, "mesej");
      return this.dispatch(room.sembang(socket, msg.s, now));
    }
    if (msg.t === "act" || msg.t === "kekal") {
      if (msg.t === "kekal" && msg.a === "kod" && !this.kod.hit(room.playerOf(socket) ?? socket, now)) return;
      const result = await urusAct(room, this.stor, socket, msg, now, this.catat);
      if (!result) return this.reject(ws, "mesej");
      if (msg.t === "act" && msg.a === "lobi") ws.serializeAttachment({ socket } satisfies SocketAttachment);
      const ditunda = msg.t === "kekal" && msg.a === "haus" && msg.b === "tunda" && room.posOf(socket);
      if (ditunda) ws.serializeAttachment({ socket, pos: ditunda } satisfies SocketAttachment);
      if (result.changed) this.persist(room, false);
      this.dispatch(result.out);
      return;
    }
    const hash = await hashSecret(msg.secret);
    const profil = await bukaProfil(this.stor, msg, hash);
    if (ws.readyState !== WebSocket.OPEN) return;
    if (profil === null) return this.reject(ws, "kunci-salah");
    if (room !== this.room || room.expired(this.kini())) return this.reject(ws, "bilik-tiada");
    const result = room.hello(socket, msg, hash, this.kini(), profil);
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
      const out = room.leave(id, this.kini(), code !== 1000);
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
    const now = this.kini();
    if (room.expired(now)) {
      this.room = undefined;
      if (this.awam && this.env)
        await senaraiAwam(this.env)
          .buang(room.code)
          .catch(() => {});
      await this.ctx.storage.deleteAll();
      return;
    }
    const out = room.sweep(now);
    const saved = this.persist(room);
    this.dispatch(out);
    await saved;
  }
}
