import { hadiahAntara } from "@/career/tahap";
import { STARTING_MONEY, rollDeliveryReward } from "@/data/economy";
import { codChange } from "@/delivery/cod";
import { DELIVERY_ZONES, zoneById } from "@/lib/delivery-system";
import { hariTamat, minitPelayan } from "@/online/jam";
import type { RemoteKind } from "@/online/presence";
import type { ActError, ActMessage, BoardEntry, Parcel, ResultMessage } from "@/online/protocol";
import { modelOf } from "@/vehicles/catalog";
import { WAREHOUSE, generateInbound } from "@/warehouse/warehouse-logic";
import { GANDA_MALAM, bolehMuat, buka24Jam, kerjaMalam, menerima, syif } from "@/world/waktu-kerja";

export const POOL_SIZE = 10;
export const POOL_REFILL_BELOW = 4;
export const ACT_RADIUS = 8;
export const ACT_MAX_AGE_MS = 10_000;
export const ONLINE_DESK = { x: WAREHOUSE.center.x, z: WAREHOUSE.center.z + 1 };
export const ONLINE_DESTINATIONS = DELIVERY_ZONES.filter(
  (zone) => zone.type === "delivery" && zone.receiverHome !== false,
);

const DESTINASI_24_JAM = ONLINE_DESTINATIONS.filter((zone) => buka24Jam(zone.id));
export const POOL_24_JAM = 3;
const TANGGUH_SERAHAN_MS = 90_000;

export type Spot = { x: number; z: number; vk: RemoteKind; at: number };
type Wallet = { money: number; xp: number; delivered: number };
export type RoomDeliverySnapshot = {
  rng: number;
  serial: number;
  pool: Parcel[];
  held: [string, Parcel[]][];
  wallets: [string, Wallet][];
  /** Hari kerja terakhir yang sudah ditutup. */
  tamat?: number;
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
  private tamat: number | undefined;

  constructor(seed: number, snapshot?: RoomDeliverySnapshot) {
    this.rngState = snapshot?.rng ?? seed >>> 0;
    this.serial = snapshot?.serial ?? 0;
    this.parcels = snapshot?.pool ?? [];
    this.loads = new Map(snapshot?.held);
    this.wallets = new Map(snapshot?.wallets);
    this.tamat = snapshot?.tamat;
    this.refill();
  }

  private rng = () => {
    this.rngState = (this.rngState + 0x6d2b79f5) >>> 0;
    let n = this.rngState;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };

  /** Kumpulan sentiasa mengandungi parsel premis 24 jam, supaya syif malam tidak kehabisan kerja. */
  private refill() {
    if (this.parcels.length < POOL_REFILL_BELOW) this.tambah(POOL_SIZE - this.parcels.length, ONLINE_DESTINATIONS);
    const malam = this.parcels.filter((p) => buka24Jam(p.zone)).length;
    // Kolam kekal pada saiznya: parsel alamat siang yang paling lama menunggu diganti.
    for (let n = malam; n < POOL_24_JAM; n++) {
      const siang = this.parcels.findIndex((p) => !buka24Jam(p.zone));
      if (siang < 0) break;
      this.parcels.splice(siang, 1);
      this.tambah(1, DESTINASI_24_JAM);
    }
  }

  private tambah(bilangan: number, destinasi: typeof ONLINE_DESTINATIONS) {
    const { packets, targets } = generateInbound(
      bilangan,
      destinasi,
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

  /**
   * Selepas 21:00 parsel siang yang belum dihantar kembali ke rak untuk kurier lain. Muatan kilang di dalam van atau
   * lori kekal. Tangguh yang sama seperti serahan: serah terima yang sudah dimulakan masih boleh disiapkan.
   */
  tutupHari(now: number): boolean {
    const hari = hariTamat(now - TANGGUH_SERAHAN_MS);
    if (hari === this.tamat) return false;
    const mula = this.tamat === undefined;
    this.tamat = hari;
    if (mula) return false;
    let berubah = false;
    for (const [id, muatan] of this.loads) {
      const kekal = muatan.filter((p) => p.malam);
      if (kekal.length === muatan.length) continue;
      berubah = true;
      this.parcels = [...this.parcels, ...muatan.filter((p) => !p.malam)];
      if (kekal.length) this.loads.set(id, kekal);
      else this.loads.delete(id);
    }
    return berubah;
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
    const tamat = this.tutupHari(now);
    const hasil = this.laku(playerId, spot, msg, now, owned);
    return tamat ? { ...hasil, pool: true } : hasil;
  }

  private laku(
    playerId: string,
    spot: Spot | undefined,
    msg: ActMessage,
    now: number,
    owned?: readonly string[],
  ): Outcome {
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
      const minit = minitPelayan(now);
      if (!bolehMuat(parcel.zone, minit, model.kind)) return fail(menerima(parcel.zone, minit, 0) ? "malam" : "tutup");
      const weight = held.reduce((total, p) => total + p.w, parcel.w);
      const volume = held.reduce((total, p) => total + p.v, parcel.v);
      if (weight > model.cargo.maxWeight + 1e-9 || volume > model.cargo.maxVolume) return fail("penuh");
      const malam = kerjaMalam(parcel.zone, model.kind);
      this.loads.set(playerId, [...held, malam ? { ...parcel, malam } : parcel]);
      this.parcels = this.parcels.filter((p) => p.id !== parcel.id);
      this.refill();
      return { reply: ok, pool: true, board: false };
    }

    const parcel = held.find((p) => p.id === msg.id);
    if (!parcel) return fail("bukan-milik");
    const zone = zoneById(parcel.zone);
    if (!zone || !near(spot, zone.position, now)) return fail("jauh");
    // Serah terima yang dimulakan sebelum tutup masih boleh disiapkan.
    if (!menerima(zone.id, minitPelayan(now), 0) && !menerima(zone.id, minitPelayan(now - TANGGUH_SERAHAN_MS), 0))
      return fail("tutup");
    if (spot.vk !== "kaki") return fail("turun");
    if (parcel.cod > 0 && msg.change !== codChange(parcel.cod)) return fail("baki");
    const reward =
      Math.round(
        rollDeliveryReward(this.rng) * (parcel.malam && syif(minitPelayan(now)) === "malam" ? GANDA_MALAM : 1) * 100,
      ) / 100;
    const xpReward = 25 + Math.floor(this.rng() * 25);
    // Hadiah naik level masuk ke dompet sahaja; papan bilik mengira bayaran serahan.
    const wallet = {
      money: money + reward + hadiahAntara(xp, xp + xpReward),
      xp: xp + xpReward,
      delivered: delivered + 1,
    };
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
    this.parcels = [...this.parcels, ...held.map(({ malam: _, ...p }) => p)];
    return true;
  }

  snapshot(): RoomDeliverySnapshot {
    return {
      rng: this.rngState,
      serial: this.serial,
      pool: this.pool(),
      held: [...this.loads],
      wallets: [...this.wallets],
      ...(this.tamat === undefined ? {} : { tamat: this.tamat }),
    };
  }
}
