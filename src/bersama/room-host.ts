import type { ActMessage, HausMessage, HelloMessage, RalatKekal } from "@/online/protocol";
import { type Outbound, RoomCore, type RoomSnapshot, type StoredPos } from "@/online/room-core";
import { HAUS_BAHARU } from "./haus";
import type { HasilBeli, HasilHaus, Profil, Serahan } from "./pemain-kekal";
import { RoomDelivery, type RoomDeliverySnapshot } from "./room-delivery";

export const HOLD_MS = 60_000;
export type AwayEntry = [playerId: string, until: number, pos: StoredPos | null];

export class RoomHost extends RoomCore {
  private readonly delivery: RoomDelivery;
  private readonly away = new Map<string, AwayEntry>();
  /** Kenderaan pemain berekod kekal. Pemain tanpa entri ialah tetamu: semua kenderaan terbuka, kemajuan sementara. */
  private readonly profil: Map<string, string[]>;

  constructor(
    code: string,
    private readonly createdAt: number,
    snapshot?: RoomSnapshot,
    delivery?: RoomDeliverySnapshot,
    away?: AwayEntry[],
    profil?: [string, string[]][],
  ) {
    super(code, createdAt, snapshot);
    this.delivery = new RoomDelivery(delivery?.rng ?? crypto.getRandomValues(new Uint32Array(1))[0], delivery);
    this.profil = new Map(profil);
    for (const entry of away ?? []) this.away.set(entry[0], entry);
  }

  deliverySnapshot(): RoomDeliverySnapshot {
    return this.delivery.snapshot();
  }

  profilSnapshot(): [string, string[]][] {
    return [...this.profil];
  }

  profilOf(id: string): readonly string[] | undefined {
    return this.profil.get(id);
  }

  awaySnapshot(): AwayEntry[] {
    return [...this.away.values()].map(([id, until, pos]) => [id, until, pos && { ...pos }]);
  }

  sweep(now: number): Outbound[] {
    let dropped = this.delivery.tutupHari(now);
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
    const p = this.delivery.board(
      this.players()
        .map((p) => p.id)
        .filter((id) => !this.hanyaHadir(id)),
    );
    return { to: this.socketIds(), msg: { t: "board", p, xp: p.map(([id]) => this.delivery.wallet(id).xp) } };
  }

  private kirimProfil(socket: string, id: string, { haus }: Profil, look?: string): Outbound {
    const { money, xp } = this.delivery.wallet(id);
    const vehicles = this.profil.get(id) ?? [];
    return {
      to: [socket],
      msg: { t: "profil", money, xp, vehicles, ...(look ? { look } : {}), ...(haus ? { haus } : {}) },
    };
  }

  override hello(socket: string, msg: HelloMessage, hash: string, now: number, profil?: Profil) {
    const previous = this.socketIds().find((id) => this.playerOf(id) === msg.playerId);
    // Kedudukan kehadiran tidak disahkan, jadi ia tidak boleh dibawa ke permainan yang menghantar parsel di pelayan.
    const previousPos = previous === undefined || this.hanyaHadir(msg.playerId) ? undefined : this.posOf(previous);
    // Kod pemulihan menukar kunci peranti dalam rekod kekal, dan bilik mengikutnya. Tetamu tiada rekod: tempatnya tidak
    // boleh diambil oleh orang yang membuka rekod baharu dengan nombor pemainnya.
    if (profil && this.profil.has(msg.playerId)) this.tukarKunci(msg.playerId, hash);
    const result = super.hello(socket, profil?.look ? { ...msg, look: profil.look } : msg, hash, now);
    if (!result.ok) return result;
    const welcome = result.out[0].msg;
    if (welcome.t === "welcome") welcome.now = now;
    if (msg.hadir) return result;
    if (welcome.t === "welcome" && this.sembangDibuka) welcome.sembang = true;
    if (profil) {
      this.profil.set(msg.playerId, [...profil.vehicles]);
      this.delivery.setWallet(msg.playerId, profil);
    } else this.profil.delete(msg.playerId);
    const swept = this.sweep(now);
    const pos = previousPos ?? this.away.get(msg.playerId)?.[2];
    if (pos) this.restorePos(socket, pos);
    this.away.delete(msg.playerId);
    result.out.splice(1, 0, { to: [socket], msg: { t: "held", p: this.delivery.held(msg.playerId) } });
    result.out.push(...(swept.length ? swept : [this.pool([socket])]), this.board());
    if (profil) result.out.push(this.kirimProfil(socket, msg.playerId, profil, profil.look));
    return result;
  }

  /** Kemas kini bilik selepas storan memutuskan pembelian. */
  selepasBeli(socket: string, id: string, hasil: HasilBeli): { out: Outbound[]; changed: boolean } {
    const player = this.playerOf(socket);
    if (!player) return { out: [], changed: false };
    if (!hasil.ok) return { out: [{ to: [socket], msg: { t: "tolak", id, e: hasil.e } }], changed: false };
    this.profil.set(player, [...hasil.profil.vehicles]);
    this.delivery.setWallet(player, hasil.profil);
    return { out: [this.kirimProfil(socket, player, hasil.profil), this.board()], changed: true };
  }

  /** Laporan haus tidak dijawab. Yang berbayar dijawab dengan nilai sebenar, dan tundaan memindahkan pemain. */
  selepasHaus(socket: string, m: HausMessage, hasil: HasilHaus, now: number): { out: Outbound[]; changed: boolean } {
    const player = this.playerOf(socket);
    if (!player || !m.b) return { out: [], changed: false };
    const { id, b } = m;
    const money = hasil.profil?.money ?? this.delivery.wallet(player).money;
    const nilai = hasil.ok ? hasil.nilai : (hasil.profil?.haus?.[id] ?? HAUS_BAHARU);
    const jawab = (e?: RalatKekal): Outbound => ({
      to: [socket],
      msg: { t: "haus", id, b, money, nilai: [...nilai], ...(e ? { e } : {}) },
    });
    if (!hasil.ok) return { out: [jawab(hasil.e)], changed: false };
    const pos = hasil.pindah && this.posOf(socket);
    if (pos) this.restorePos(socket, { ...pos, ...hasil.pindah, s: 0, vk: "kaki", at: now, kredit: now });
    this.delivery.setWallet(player, hasil.profil);
    return { out: [jawab(), this.board()], changed: true };
  }

  act(
    socket: string,
    msg: ActMessage,
    now: number,
  ): { out: Outbound[]; changed: boolean; serahan?: Serahan } | undefined {
    const player = this.playerOf(socket);
    if (!player || this.hanyaHadir(player)) return undefined;
    const { reply, pool, board } = this.delivery.act(player, this.posOf(socket), msg, now, this.profil.get(player));
    if (msg.a === "lobi") this.clearPosition(socket);
    const out: Outbound[] = [{ to: [socket], msg: reply }];
    if (pool) out.push(this.pool());
    if (board) out.push(this.board());
    const dibayar = reply.ok && reply.reward !== undefined && this.profil.has(player);
    return {
      out,
      changed: pool || board,
      ...(dibayar
        ? {
            serahan: {
              resit: `${this.code}:${this.createdAt}:${reply.id}`,
              money: reply.reward ?? 0,
              xp: reply.xpReward ?? 0,
            },
          }
        : {}),
    };
  }

  override leave(socket: string, now: number, keep = false): Outbound[] {
    const id = this.playerOf(socket);
    const pos = this.posOf(socket);
    const hadir = this.hanyaHadir(id);
    const out = super.leave(socket, now);
    if (!id || hadir) return out;
    if (keep && (pos || this.delivery.held(id).length)) this.away.set(id, [id, now + HOLD_MS, pos ?? null]);
    const dropped = !keep && this.delivery.drop(id);
    if (!out.length) return out;
    if (dropped) out.push(this.pool());
    out.push(this.board());
    return out;
  }
}
