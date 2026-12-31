import { watakSama } from "./courier-look";
import { createLimiter } from "./limiter";
import {
  FIX_INTERVAL_MS,
  INTEREST_RADIUS,
  KIND_MAX_SPEED,
  ONLINE_SPAWN,
  type PosMessage,
  SPAWN_RADIUS,
  plausibleMove,
  roundPresence,
} from "./presence";
import {
  type ErrorCode,
  type HelloMessage,
  ISYARAT_SELA_MS,
  MAX_ROOM_PLAYERS,
  PROTOCOL_VERSION,
  type RoomPlayer,
  type ServerMessage,
  cleanName,
} from "./protocol";
import { bersihSembang } from "./tapis-sembang";

export const ROOM_TTL_MS = 24 * 60 * 60 * 1000;
export const MESSAGE_LIMIT = { count: 45, windowMs: 3000 };
export type Outbound = { to: string[]; msg: ServerMessage };
/** `kredit` = masa yang sudah digunakan oleh jarak yang diterima; tiada dalam kedudukan yang disimpan sebelum ini. */
export type StoredPos = Omit<PosMessage, "t"> & { at: number; kredit?: number };
/** Mesej yang tersekat pada rangkaian tiba serentak, jadi masa perjalanannya boleh dituntut selama ini sahaja. */
const KREDIT_MAKS_MS = 3000;
type KnownPlayer = RoomPlayer & { hash: string; hadir?: true };
export type RoomSnapshot = { known: KnownPlayer[]; sockets: [string, string][]; emptySince: number | null };
type HelloResult = { ok: boolean; out: Outbound[]; close: string[] };

/** Jarak yang diterima menghabiskan masa pada had laju, supaya purata laju tidak melebihi had walaupun mesej berkelompok. */
function kreditSelepas(prev: StoredPos, next: PosMessage, now: number): number {
  const had = Math.max(KIND_MAX_SPEED[prev.vk], KIND_MAX_SPEED[next.vk]) * 1.5;
  const guna = (Math.hypot(next.x - prev.x, next.z - prev.z) / had) * 1000;
  return Math.min(now, Math.max((prev.kredit ?? prev.at) + guna, now - KREDIT_MAKS_MS));
}

export class RoomCore {
  private readonly known: Map<string, KnownPlayer>;
  private sockets: Map<string, string>;
  private readonly positions = new Map<string, StoredPos>();
  private readonly fixes = new Map<string, number>();
  private readonly isyaratLalu = new Map<string, number>();
  private readonly sembangLalu = new Map<string, number>();
  /** Dibuka oleh pelayan bagi bilik berkod sahaja; bandar awam tidak pernah membukanya. */
  sembangDibuka = false;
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
    return Array.from(this.sockets.values(), (id) => {
      const player = this.known.get(id);
      return {
        id,
        name: player?.name ?? "",
        ...(player?.look ? { look: player.look } : {}),
        ...(player?.topi ? { topi: player.topi } : {}),
        ...(player?.lv ? { lv: player.lv } : {}),
      };
    });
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
    // Lelaki atau perempuan dipilih sekali bagi setiap bilik; gaya dan pakaiannya boleh ditukar. Kehadiran mengikut
    // permainan solo, yang mungkin baru dimulakan dengan kurier lain.
    const look = msg.look && (msg.hadir || watakSama(known?.look, msg.look)) ? msg.look : known?.look;
    const { topi, lv } = msg;
    const player = { id, name, ...(look ? { look } : {}), ...(topi ? { topi } : {}), ...(lv ? { lv } : {}) };
    this.known.set(id, { ...player, hash, ...(msg.hadir ? { hadir: true as const } : {}) });
    this.emptySince = null;
    if (previous) {
      this.sockets = new Map(
        Array.from(this.sockets, ([key, playerId]) => [key === previous ? socket : key, playerId]),
      );
      this.clearSocket(previous);
    } else {
      this.sockets.set(socket, id);
    }
    const out: Outbound[] = [
      { to: [socket], msg: { t: "welcome", v: PROTOCOL_VERSION, you: id, code: this.code, players: this.players() } },
    ];
    const others = [...this.sockets.keys()].filter((key) => key !== socket);
    if (previous) out.push({ to: [previous], msg: { t: "err", code: "diganti" } });
    if (others.length && (!previous || known?.name !== name || known?.look !== look || known?.topi !== topi)) {
      out.push({ to: others, msg: { t: "join", player } });
    }
    return { ok: true, out, close: previous ? [previous] : [] };
  }

  /** Pemain ini telah dikenal pasti di luar bilik; terima kunci peranti baharunya. */
  protected tukarKunci(id: string, hash: string): void {
    const known = this.known.get(id);
    if (known) this.known.set(id, { ...known, hash });
  }

  /** Pemain ini hanya hadir; permainannya sendiri berjalan pada peranti. */
  protected hanyaHadir(id: string | undefined): boolean {
    return id !== undefined && this.known.get(id)?.hadir === true;
  }

  hasSocket(socket: string): boolean {
    return this.sockets.has(socket);
  }

  playerOf(socket: string): string | undefined {
    return this.sockets.get(socket);
  }

  socketIds(): string[] {
    return [...this.sockets.keys()];
  }

  posOf(socket: string): StoredPos | undefined {
    return this.positions.get(socket);
  }

  restorePos(socket: string, stored: StoredPos): void {
    if (this.hasSocket(socket)) this.positions.set(socket, { ...stored });
  }

  pos(socket: string, msg: PosMessage, now: number): Outbound[] {
    const id = this.sockets.get(socket);
    const prev = this.posOf(socket);
    if (id === undefined || (prev && msg.seq <= prev.seq)) return [];
    // Permainan solo boleh memindahkan pemain (tidur, balik ke bilik sewa), dan kedudukan ini tidak bernilai wang.
    const valid = this.hanyaHadir(id)
      ? true
      : prev
        ? plausibleMove({ ...prev, at: prev.kredit ?? prev.at }, msg, now)
        : Math.hypot(msg.x - ONLINE_SPAWN.x, msg.z - ONLINE_SPAWN.z) <= SPAWN_RADIUS;
    if (!valid) {
      const lastFix = this.fixes.get(socket);
      if (lastFix !== undefined && now - lastFix < FIX_INTERVAL_MS) return [];
      this.fixes.set(socket, now);
      const { x, z, h } = prev ?? { ...ONLINE_SPAWN, h: 0 };
      return [{ to: [socket], msg: { t: "fix", x, z, h } }];
    }
    const { x, z, h, s } = roundPresence(msg);
    const { vk, seq } = msg;
    this.positions.set(socket, { x, z, h, s, vk, seq, at: now, kredit: prev ? kreditSelepas(prev, msg, now) : now });
    const to = [...this.positions]
      .filter(([key, p]) => key !== socket && Math.hypot(p.x - x, p.z - z) <= INTEREST_RADIUS)
      .map(([key]) => key);
    return to.length ? [{ to, msg: { t: "snap", p: [[id, x, z, h, vk, s]] } }] : [];
  }

  /** Diterima oleh semua pemain sebilik, dekat atau jauh. Isyarat yang terlalu kerap diabaikan tanpa memutuskan sambungan. */
  isyarat(socket: string, k: number, now: number): Outbound[] {
    const id = this.sockets.get(socket);
    if (id === undefined || now - (this.isyaratLalu.get(socket) ?? Number.NEGATIVE_INFINITY) < ISYARAT_SELA_MS)
      return [];
    this.isyaratLalu.set(socket, now);
    const to = this.socketIds().filter((key) => key !== socket);
    return to.length ? [{ to, msg: { t: "isyarat", id, k } }] : [];
  }

  /** Penghantar turut menerimanya, supaya dia melihat teks yang sudah ditapis seperti orang lain. */
  sembang(socket: string, mentah: string, now: number): Outbound[] {
    const id = this.sockets.get(socket);
    if (!this.sembangDibuka || id === undefined || this.hanyaHadir(id)) return [];
    if (now - (this.sembangLalu.get(socket) ?? Number.NEGATIVE_INFINITY) < ISYARAT_SELA_MS) return [];
    const s = bersihSembang(mentah);
    if (s === null) return [];
    this.sembangLalu.set(socket, now);
    const to = this.socketIds().filter((key) => !this.hanyaHadir(this.sockets.get(key)));
    return [{ to, msg: { t: "sembang", id, s } }];
  }

  protected clearPosition(socket: string): void {
    this.positions.delete(socket);
    this.fixes.delete(socket);
  }

  private clearSocket(socket: string): void {
    this.limiter.clear(socket);
    this.isyaratLalu.delete(socket);
    this.sembangLalu.delete(socket);
    this.clearPosition(socket);
  }

  leave(socket: string, now: number): Outbound[] {
    this.clearSocket(socket);
    const id = this.sockets.get(socket);
    if (id === undefined) return [];
    this.sockets.delete(socket);
    // Identiti kehadiran dijana semula setiap kali permainan dibuka, jadi ia tidak disimpan.
    if (this.hanyaHadir(id)) this.known.delete(id);
    if (this.sockets.size === 0) {
      this.emptySince = now;
      return [];
    }
    return [{ to: [...this.sockets.keys()], msg: { t: "leave", id } }];
  }
}
