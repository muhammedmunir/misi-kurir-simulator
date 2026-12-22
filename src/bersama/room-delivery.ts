import { STARTING_MONEY, rollDeliveryReward } from "@/data/economy";
import { codChange } from "@/delivery/cod";
import { DELIVERY_ZONES, zoneById } from "@/lib/delivery-system";
import type { RemoteKind } from "@/online/presence";
import type { ActError, ActMessage, BoardEntry, Parcel, ResultMessage } from "@/online/protocol";
import { modelOf } from "@/vehicles/catalog";
import { WAREHOUSE, generateInbound } from "@/warehouse/warehouse-logic";

export const POOL_SIZE = 10;
export const POOL_REFILL_BELOW = 4;
export const ACT_RADIUS = 8;
export const ACT_MAX_AGE_MS = 10_000;
export const ONLINE_DESK = { x: WAREHOUSE.center.x, z: WAREHOUSE.center.z + 1 };
export const ONLINE_DESTINATIONS = DELIVERY_ZONES.filter(
  (zone) => zone.type === "delivery" && zone.receiverHome !== false,
);

export type Spot = { x: number; z: number; vk: RemoteKind; at: number };
type Wallet = { money: number; xp: number; delivered: number };
export type RoomDeliverySnapshot = {
  rng: number;
  serial: number;
  pool: Parcel[];
  held: [string, Parcel[]][];
  wallets: [string, Wallet][];
};
type Outcome = { reply: ResultMessage; pool: boolean; board: boolean };

function near(spot: Spot | undefined, target: { x: number; z: number }, now: number): spot is Spot {
  return !!spot && now - spot.at <= ACT_MAX_AGE_MS && Math.hypot(spot.x - target.x, spot.z - target.z) <= ACT_RADIUS;
}

export class RoomDelivery {
  private rngState: number;
  private serial: number;
  private parcels: Parcel[];
  private readonly loads: Map<string, Parcel[]>;
  private readonly wallets: Map<string, Wallet>;

  constructor(seed: number, snapshot?: RoomDeliverySnapshot) {
    this.rngState = snapshot?.rng ?? seed >>> 0;
    this.serial = snapshot?.serial ?? 0;
    this.parcels = snapshot?.pool ?? [];
    this.loads = new Map(snapshot?.held);
    this.wallets = new Map(snapshot?.wallets);
    if (!snapshot) this.refill();
  }

  private rng = () => {
    this.rngState = (this.rngState + 0x6d2b79f5) >>> 0;
    let n = this.rngState;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };

  private refill() {
    const { packets, targets } = generateInbound(
      POOL_SIZE - this.parcels.length,
      ONLINE_DESTINATIONS,
      "Gudang Pejabat Pos Pusat",
      {
        rng: this.rng,
        createId: () => `p${++this.serial}`,
        createTrackingNumber: (prefix) => `${prefix}${String(this.serial).padStart(8, "0")}`,
      },
      0,
    );
    this.parcels = [
      ...this.parcels,
      ...packets.map((p) => ({
        id: p.id,
        tn: p.trackingNumber,
        zone: targets[p.id],
        name: p.receiverName,
        w: p.weight,
        v: p.volume,
        cod: p.codAmount,
      })),
    ];
  }

  pool(): Parcel[] {
    return [...this.parcels];
  }

  held(id: string): Parcel[] {
    return [...(this.loads.get(id) ?? [])];
  }

  wallet(id: string): Wallet {
    return this.wallets.get(id) ?? { money: STARTING_MONEY, xp: 0, delivered: 0 };
  }

  /** Dompet daripada rekod kekal pemain; menggantikan kiraan bilik. */
  setWallet(id: string, { money, xp, delivered }: Wallet) {
    this.wallets.set(id, { money, xp, delivered });
  }

  board(ids: readonly string[]): BoardEntry[] {
    return ids.map((id) => {
      const { delivered, money } = this.wallet(id);
      return [id, delivered, money];
    });
  }

  act(playerId: string, spot: Spot | undefined, msg: ActMessage, now: number, owned?: readonly string[]): Outcome {
    const base = { t: "result", a: msg.a, ...("id" in msg ? { id: msg.id } : {}) } as const;
    const { money, xp, delivered } = this.wallet(playerId);
    const fail = (e: ActError): Outcome => ({ reply: { ...base, ok: false, e }, pool: false, board: false });
    const ok = { ...base, ok: true, money, xp } as const;
    if (msg.a === "drop" || msg.a === "lobi") return { reply: ok, pool: this.drop(playerId), board: false };

    const held = this.held(playerId);
    if (msg.a === "load") {
      const model = modelOf(msg.vm);
      if (!model) return fail("kenderaan");
      if (owned && !owned.includes(msg.vm)) return fail("belum-beli");
      if (!near(spot, ONLINE_DESK, now)) return fail("jauh");
      const parcel = this.parcels.find((p) => p.id === msg.id);
      if (!parcel) return fail("diambil");
      const weight = held.reduce((total, p) => total + p.w, parcel.w);
      const volume = held.reduce((total, p) => total + p.v, parcel.v);
      if (weight > model.cargo.maxWeight + 1e-9 || volume > model.cargo.maxVolume) return fail("penuh");
      this.loads.set(playerId, [...held, parcel]);
      this.parcels = this.parcels.filter((p) => p.id !== parcel.id);
      if (this.parcels.length < POOL_REFILL_BELOW) this.refill();
      return { reply: ok, pool: true, board: false };
    }

    const parcel = held.find((p) => p.id === msg.id);
    if (!parcel) return fail("bukan-milik");
    const zone = zoneById(parcel.zone);
    if (!zone || !near(spot, zone.position, now)) return fail("jauh");
    if (spot.vk !== "kaki") return fail("turun");
    if (parcel.cod > 0 && msg.change !== codChange(parcel.cod)) return fail("baki");
    const reward = rollDeliveryReward(this.rng);
    const xpReward = 25 + Math.floor(this.rng() * 25);
    const wallet = { money: money + reward, xp: xp + xpReward, delivered: delivered + 1 };
    this.wallets.set(playerId, wallet);
    if (held.length === 1) this.loads.delete(playerId);
    else
      this.loads.set(
        playerId,
        held.filter((p) => p.id !== parcel.id),
      );
    return { reply: { ...ok, money: wallet.money, xp: wallet.xp, reward, xpReward }, pool: false, board: true };
  }

  drop(id: string): boolean {
    const held = this.loads.get(id);
    if (!held?.length) return false;
    this.loads.delete(id);
    this.parcels = [...this.parcels, ...held];
    return true;
  }

  snapshot(): RoomDeliverySnapshot {
    return {
      rng: this.rngState,
      serial: this.serial,
      pool: this.pool(),
      held: [...this.loads],
      wallets: [...this.wallets],
    };
  }
}
