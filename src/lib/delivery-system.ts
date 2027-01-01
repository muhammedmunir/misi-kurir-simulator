import { basePay } from "@/career/ranks";
import { BULK_ZONE_IDS, generateBulkInbound, isBulk } from "@/delivery/bulk";
import { type CustomerMood, rollCustomer } from "@/delivery/customer";
import { rewardWithBonuses } from "@/delivery/express";
import { returnFailedPackets } from "@/delivery/handover";
import { isCarrying } from "@/delivery/manifest";
import type { CargoLimits } from "@/delivery/manifest";
import { transition } from "@/delivery/packet";
import {
  PALLET_REWARD_MAX,
  PALLET_REWARD_MIN,
  PALLET_ZONE_IDS,
  generatePalletInbound,
  isPallet,
} from "@/delivery/pallet";
import { mudahkanPertama } from "@/delivery/pertama";
import { bolehPulang, parselHarian, simpanUntukEsok, tutupKerja } from "@/delivery/tamat-hari";
import type { DeliveryAction, DeliveryHandover, DeliveryResult, DeliverySession, DeliveryZone } from "@/types/delivery";
import type { Packet } from "@/types/game";
import { carBody } from "@/vehicles/car-body";
import { fitsParkingBox } from "@/vehicles/motor-state";
import { sebut } from "@/vehicles/sebutan";
import type { Deps } from "@/warehouse/warehouse-logic";
import { WAREHOUSE, generateInbound } from "@/warehouse/warehouse-logic";
import { INDUSTRIAL_ZONES } from "@/world/industrial";
import { GANDA_MALAM, menerima, syif } from "@/world/waktu-kerja";

/** Anjakan zon interaksi dari pusat lot alamat. */
export const HOUSE = { doorOffset: 9 } as const;

/** Starter motor (Motor Matic) cargo, matching DEFAULT_VEHICLES specs. */
export const STARTER_CARGO: CargoLimits = { maxVolume: 20, maxWeight: 15 };

/** How many new packets arrive when the warehouse runs empty (kenderaan bukan kereta). */
export const INBOUND_BATCH = 5;

/**
 * An address on the block centred at (lotX, lotZ): the house faces +z towards
 * the road 20 units away; the door (zone) is just outside the house, the
 * parking box sits on the road shoulder in front.
 */
function destination(
  id: string,
  name: string,
  areaCode: string,
  lotX: number,
  lotZ: number,
  description: string,
  receiverHome = true,
): DeliveryZone {
  return {
    id,
    name,
    type: "delivery",
    position: { x: lotX, z: lotZ + HOUSE.doorOffset },
    areaCode,
    description,
    interactable: true,
    lot: { x: lotX, z: lotZ },
    parking: { x: lotX, z: lotZ + 17, halfX: 2.5, halfZ: 1.5 },
    receiverHome,
  };
}

// ── Zone Data ─────────────────────────────────────────────────────

export const DELIVERY_ZONES: DeliveryZone[] = [
  {
    id: "zone-pickup-1",
    name: "Gudang Pejabat Pos Pusat",
    type: "pickup",
    // Sorting desk, inside the warehouse building
    position: { x: WAREHOUSE.center.x, z: WAREHOUSE.center.z + 1 },
    areaCode: "bandar",
    description: "Meja isihan gudang",
    interactable: true,
    lot: WAREHOUSE.center,
  },
  destination("zone-delivery-1", "Kedai Runcit Mak Minah", "perumahan", 60, 20, "Penghantaran ke kedai runcit"),
  destination("zone-delivery-2", "Kafe Kampung Digital", "pasar", -20, -20, "Penghantaran ke kafe tempatan"),
  destination("zone-delivery-3", "Pusat Industri Timur", "industri", 100, -60, "Penghantaran kargo industri", false),
  // Pelan 010: alamat tambahan, semuanya di lot yang sedia kosong supaya susun atur bangunan tidak berubah.
  destination("zone-delivery-4", "Rumah Pak Abu", "perumahan", -60, 20, "Penghantaran ke rumah teres"),
  destination("zone-delivery-5", "Klinik Desa Sejahtera", "bandar", -20, 60, "Penghantaran bekalan klinik"),
  destination("zone-delivery-6", "Kedai Kopi Ah Seng", "pasar", 20, 60, "Penghantaran ke kedai kopi"),
  destination("zone-delivery-7", "Bengkel Motor Raju", "industri", 60, -20, "Penghantaran alat ganti"),
  destination("zone-delivery-8", "Pasar Mini Pak Din", "pasar", -60, -20, "Penghantaran ke pasar mini"),
  destination("zone-delivery-9", "Flat Sri Mawar", "perumahan", 60, 60, "Penghantaran ke flat"),
];

const DESTINATIONS = DELIVERY_ZONES.filter((z) => z.type === "delivery");
const PALLET_DESTINATIONS = INDUSTRIAL_ZONES.filter((z) => PALLET_ZONE_IDS.includes(z.id));

export function zoneById(id: string): DeliveryZone | undefined {
  return DELIVERY_ZONES.find((z) => z.id === id) ?? INDUSTRIAL_ZONES.find((z) => z.id === id);
}

/** Alamat pukal (Pelan 042): premis perniagaan sahaja, bukan rumah/flat. */
const BULK_DESTINATIONS = DELIVERY_ZONES.filter((z) => BULK_ZONE_IDS.includes(z.id));

/** Kata sandang kenderaan dalam mesej: van → "van", kereta → "kereta", lain → "motor". */
function vehicleWord(vehicle: string | undefined): string {
  return vehicle === "van" || vehicle === "kereta" || vehicle === "lori" ? vehicle : "motor";
}

/** Parking boxes of every destination, for checkParking(). */
export const PARKING_BOXES = DESTINATIONS.flatMap((z) => (z.parking ? [{ zoneId: z.id, box: z.parking }] : []));

// ── Session ───────────────────────────────────────────────────────

export function createSession(): DeliverySession {
  return {
    phase: "idle",
    inbound: [],
    manifest: null,
    cargo: [],
    targets: {},
    panelOpen: false,
    nearbyZone: null,
    cooldownUntil: 0,
    lastParking: null,
    completedAt: null,
    completeMessage: null,
    completeMessageTime: null,
    interactionMessage: null,
    interactionMessageTime: null,
    handover: null,
    tally: { earned: 0, xp: 0 },
    summary: null,
  };
}

/** Cargo packets still to be handed over. */
export function pendingCargo(s: DeliverySession): Packet[] {
  return s.cargo.filter((p) => p.status === "out_for_delivery");
}

export function palletsAt(session: DeliverySession, zone: DeliveryZone): Packet[] {
  if (session.phase !== "delivering" || !PALLET_ZONE_IDS.includes(zone.id)) return [];
  return pendingCargo(session).filter((p) => isPallet(p) && session.targets[p.id] === zone.id);
}

export function isInDock(zone: DeliveryZone, pos: { x: number; z: number; heading?: number }): boolean {
  return !!zone.parking && fitsParkingBox(pos, zone.parking, carBody("lori"));
}

/** Utamakan parsel di tangan apabila beberapa parsel menuju alamat yang sama. */
export function deliverableAt(s: DeliverySession, zone: DeliveryZone): Packet | null {
  if (s.phase !== "delivering") return null;
  const matching = pendingCargo(s).filter((p) => s.targets[p.id] === zone.id);
  return matching.find((p) => s.carry?.includes(p.id)) ?? matching[0] ?? null;
}

/** Parsel di tangan dahulu, kemudian parsel seterusnya yang alamatnya masih menerima. */
export function nextPending(s: DeliverySession, minit?: number): Packet | null {
  const menunggu = pendingCargo(s);
  return (
    menunggu.find((p) => s.carry?.includes(p.id)) ??
    menunggu.find((p) => p.makanan || menerima(s.targets[p.id], minit, 0)) ??
    null
  );
}

/** Ada alamat yang sudah tutup: kembali ke gudang didahulukan daripada muatan kilang. Parsel di tangan disiapkan dahulu. */
export function perluPulang(s: DeliverySession, minit?: number): boolean {
  return (
    s.phase === "delivering" &&
    !s.carry?.length &&
    pendingCargo(s).some((p) => !p.makanan && !menerima(s.targets[p.id], minit, 0))
  );
}

/** Zone of the next pending packet (for HUD / zone highlight). */
export function nextTargetZone(s: DeliverySession, minit?: number): DeliveryZone | null {
  const next = nextPending(s, minit);
  if (!next) return null;
  return zoneById(s.targets[next.id]) ?? null;
}

/** Call every frame: expire messages. No longer auto-resets complete→idle. */
export function tickSession(session: DeliverySession, now: number, messageClearMs = 4000): DeliverySession {
  const next = { ...session };

  if (next.completeMessageTime != null && now - next.completeMessageTime >= messageClearMs) {
    next.completeMessage = null;
    next.completeMessageTime = null;
  }

  if (next.interactionMessageTime != null && now - next.interactionMessageTime >= 3000) {
    next.interactionMessage = null;
    next.interactionMessageTime = null;
  }

  return next;
}

function say(session: DeliverySession, action: DeliveryAction, message: string, now: number) {
  return {
    result: { action, message },
    session: { ...session, interactionMessage: message, interactionMessageTime: now },
  };
}

/** Solo: parsel harian disimpan untuk esok, dan muatan kilang diteruskan. Rak dikongsi menerima semuanya sekali. */
function pulangkan(session: DeliverySession, now: number, ctx?: { vehicle?: string; rakKongsi?: boolean }) {
  let lepas: DeliverySession;
  let message: string;
  if (ctx?.rakKongsi) {
    const cargo = session.cargo.map((p) =>
      p.status === "out_for_delivery" ? transition(p, "failed", "Alamat sudah tutup", now) : p,
    );
    lepas = returnFailedPackets({ ...session, cargo, carry: [], handover: null }, now);
    message = "Parsel dipulangkan ke rak gudang";
  } else {
    const parsel = parselHarian(session, ctx?.vehicle);
    lepas = tutupKerja(simpanUntukEsok(session, parsel), now);
    if (lepas.phase === "returning") lepas = returnFailedPackets(lepas, now);
    if (lepas.summary) lepas = { ...lepas, summary: { ...lepas.summary, disimpan: parsel.length } };
    message = `${parsel.length} parsel disimpan untuk esok`;
    if (lepas.phase === "delivering") message += ". Muatan kilang masih boleh dihantar";
  }
  return {
    result: { action: "return_packets" as const, message },
    session: { ...lepas, cooldownUntil: now + 300, interactionMessage: message, interactionMessageTime: now },
  };
}

/**
 * One interaction (E key / action button). Pure: ids, tracking numbers and
 * randomness are injected.
 *  - warehouse desk: open the panel (restocking inbound if empty),
 *    or return failed packets when phase is "returning"
 *  - delivery zone: open handover workflow when onFoot
 */
export function interact(
  session: DeliverySession,
  zone: DeliveryZone | null,
  now: number,
  deps: Deps,
  ctx?: {
    onFoot: boolean;
    /** Kenderaan aktif pemain; menentukan kata "motor", "kereta" atau "van" dalam mesej. */
    vehicle?: "basikal" | "motor" | "kereta" | "van" | "lori";
    /** Saiz kumpulan parsel gudang (Pelan 041); lalai `INBOUND_BATCH`. */
    inboundBatch?: number;
    /** Saiz kumpulan kotak pukal van (Pelan 042); hanya digunakan untuk van. */
    bulkBatch?: number;
    palletBatch?: number;
    dock?: { x: number; z: number; speed: number; heading?: number };
    nextCustomer?: CustomerMood;
    reputation?: number;
    /** Peluang parsel ekspres mengikut tahap gudang. */
    peluangEkspres?: number;
    grade?: number;
    /** Minit dunia; tanpanya semua alamat dianggap buka. */
    minit?: number;
    /** Parsel pulangan yang masih dalam kenderaan; meja menerimanya selepas dibawa masuk. */
    belumAngkut?: number;
    /** Rak dikongsi: semua parsel yang dipulangkan terus tersedia untuk pemain lain. */
    rakKongsi?: boolean;
    /** Tutorial berjalan dan belum ada serahan: parsel pertama dekat dan tanpa COD. */
    pertama?: boolean;
  },
): { result: DeliveryResult; session: DeliverySession } {
  // Default: no context = onFoot is false (not inferred from zone type).
  const flag = ctx?.onFoot ?? false;

  if (zone && now < session.cooldownUntil) {
    return { result: { action: "blocked", message: "Tunggu sebentar..." }, session };
  }
  if (!zone) return { result: { action: "nothing", message: "Tiada zon berdekatan" }, session };

  // ── Warehouse desk ────────────────────────────────────────────
  if (zone.type === "pickup") {
    if (ctx?.belumAngkut) {
      return say(session, "nothing", `Ambil parsel di ${sebut(ctx.vehicle ?? "motor")} dahulu`, now);
    }
    if (session.phase === "returning") {
      // Delegate to returnFailedPackets which returns DeliverySession directly.
      // Derive action from whether failed packets were present.
      const hasFailed = session.cargo.some((p) => p.status === "failed");
      const returned = returnFailedPackets(session, now);
      const action: DeliveryAction = hasFailed ? "return_packets" : "close_manifest";

      return {
        result: { action, message: hasFailed ? "Parsel dipulangkan" : "Manifest ditutup" },
        session: {
          ...returned,
          handover: null,
          cooldownUntil: now + 300,
          interactionMessage: hasFailed ? "Parsel dipulangkan ke gudang" : "Manifest ditutup",
          interactionMessageTime: now,
        },
      };
    }

    if (bolehPulang(session, ctx?.minit, ctx?.vehicle)) return pulangkan(session, now, ctx);
    if (session.phase === "delivering")
      return say(session, "nothing", `Hantar parsel dalam ${vehicleWord(ctx?.vehicle)} dahulu`, now);
    if (session.phase === "complete") return say(session, "nothing", "Manifest selesai. Tunggu sebentar.", now);

    let next: DeliverySession = { ...session, panelOpen: true, cooldownUntil: now + 300 };
    if (next.cargo.length === 0) {
      // Isi hanya rak untuk jenis kerja aktif; muatan lain kekal apabila kenderaan ditukar.
      const palletBatch = ctx?.vehicle === "lori" ? (ctx.palletBatch ?? 0) : 0;
      const bulkBatch = ctx?.vehicle === "van" ? (ctx.bulkBatch ?? 0) : 0;
      if (palletBatch > 0) {
        if (!next.inbound.some(isPallet)) {
          const batch = generatePalletInbound(palletBatch, PALLET_DESTINATIONS, zone.name, deps, now);
          next = {
            ...next,
            inbound: [...next.inbound, ...batch.packets],
            targets: { ...next.targets, ...batch.targets },
          };
        }
      } else if (bulkBatch > 0) {
        if (!next.inbound.some((p) => isBulk(p) && !p.semalam && menerima(next.targets[p.id], ctx?.minit, 0))) {
          const bulkDest = BULK_DESTINATIONS.filter((z) => menerima(z.id, ctx?.minit, 0));
          const bulk = generateBulkInbound(bulkBatch, bulkDest, zone.name, deps, now);
          next = {
            ...next,
            inbound: [...next.inbound, ...bulk.packets],
            targets: { ...next.targets, ...bulk.targets },
          };
        }
      } else if (
        (ctx?.minit === undefined || syif(ctx.minit) === "siang") &&
        !next.inbound.some((p) => !isBulk(p) && !isPallet(p) && !p.semalam)
      ) {
        const tiba = generateInbound(
          ctx?.inboundBatch ?? INBOUND_BATCH,
          DESTINATIONS,
          zone.name,
          deps,
          now,
          ctx?.reputation,
          ctx?.peluangEkspres,
        );
        const batch = ctx?.pertama ? mudahkanPertama(tiba, DESTINATIONS, zone) : tiba;
        next = {
          ...next,
          inbound: [...next.inbound, ...batch.packets],
          targets: { ...next.targets, ...batch.targets },
        };
      }
    }
    return { result: { action: "open_warehouse", message: "Gudang dibuka" }, session: next };
  }

  const pallets = palletsAt(session, zone);
  if (pallets.length > 0) {
    if (flag) return say(session, "nothing", "Naik lori untuk punggah palet", now);
    if (ctx?.vehicle === "lori") {
      if (ctx.dock && (!isInDock(zone, ctx.dock) || Math.abs(ctx.dock.speed) >= 0.5)) {
        return say(session, "blocked", "Berhenti di dok", now);
      }
      const ids = new Set(pallets.map((p) => p.id));
      let reward = 0;
      let xpReward = 0;
      const cargo = session.cargo.map((p) => {
        if (!ids.has(p.id)) return p;
        reward += rewardWithBonuses(
          basePay(
            (PALLET_REWARD_MIN + deps.rng() * (PALLET_REWARD_MAX - PALLET_REWARD_MIN)) * (deps.malam ? GANDA_MALAM : 1),
            ctx.grade,
          ),
          {
            express: null,
            reputation: ctx.reputation ?? 0,
          },
        );
        xpReward += 120 + Math.floor(deps.rng() * 60);
        return transition(p, "delivered", "Palet dipunggah di dok kilang", now, {
          inOpenManifest: isCarrying(session.manifest, p.id),
          hasHandover: true,
        });
      });
      const done = !cargo.some((p) => p.status === "out_for_delivery");
      const message = `Palet dipunggah: ${pallets.length}`;
      return {
        result: { action: "deliver", message, reward, xpReward },
        session: {
          ...session,
          cargo,
          handover: null,
          ...(done && { phase: "returning", completedAt: now }),
          tally: { earned: session.tally.earned + reward, xp: session.tally.xp + xpReward },
          cooldownUntil: now + 1000,
          interactionMessage: message,
          interactionMessageTime: now,
        },
      };
    }
  }

  // ── Delivery zone ─────────────────────────────────────────────
  if (!flag) {
    // Masih menunggang — tekan butang turun dahulu. Kereta/van: kunci, perlu keluar.
    if (ctx?.vehicle === "kereta") return say(session, "nothing", "Keluar dari kereta dahulu", now);
    if (ctx?.vehicle === "van" || ctx?.vehicle === "lori")
      return say(session, "nothing", `Keluar dari ${sebut(ctx.vehicle)} dahulu`, now);
    return say(session, "nothing", `Turun dari ${sebut(ctx?.vehicle ?? "motor")} dahulu`, now);
  }

  const packet = deliverableAt(session, zone);
  if (!packet) {
    const msg =
      session.phase === "delivering" ? "Tiada parsel untuk alamat ini" : "Tiada parsel. Muat parsel di gudang dahulu.";
    return say(session, "nothing", msg, now);
  }

  // Parsel mesti di tangan: ambil dari motor dahulu.
  if (!(session.carry ?? []).includes(packet.id)) {
    return say(session, "nothing", `Ambil parsel dari ${vehicleWord(ctx?.vehicle)} dahulu`, now);
  }

  if (session.handover?.packetId === packet.id) {
    return { result: { action: "blocked", message: "Serah terima sedang berlangsung" }, session };
  }

  // Pelan 042: kotak pukal ke premis perniagaan sentiasa ada pekerja ("home").
  // Parsel biasa tidak berubah: zon tanpa penerima di rumah kekal "absent"
  // (override diabaikan), selain itu guna override/rollCustomer seperti dulu.
  // Barang acara juga: pekerja premis tahu ia akan sampai.
  const mood =
    isBulk(packet) || packet.acara
      ? "home"
      : zone.receiverHome === false
        ? "absent"
        : (ctx?.nextCustomer ?? rollCustomer(deps.rng, zone));
  const handover: DeliveryHandover = {
    packetId: packet.id,
    zoneId: zone.id,
    proofTaken: false,
    mood,
    ...(mood === "absent" && { neighbourAvailable: deps.rng() < 0.5 }),
  };
  return {
    result: { action: "open_handover", message: "Serah terima dibuka" },
    session: {
      ...session,
      handover,
      cooldownUntil: now + 300,
      interactionMessage: "Serah terima dibuka",
      interactionMessageTime: now,
    },
  };
}

/** Whether this interaction result consumes the press (so no motor mount/dismount). */
export function interactBlocksMotorSwap(action: DeliveryAction | null): boolean {
  return action !== null && action !== "nothing";
}

/**
 * Acknowledge the manifest summary and return to idle.
 * Clears manifest, cargo, summary, tally, completedAt, cooldown, targets
 * (keeps targets for inbound packets).
 */
export function acknowledgeSummary(session: DeliverySession): DeliverySession {
  if (session.phase !== "complete") return session;

  // Keep targets only for packets still in inbound
  const targets = Object.fromEntries(session.inbound.map((p) => [p.id, session.targets[p.id]]));

  return {
    ...session,
    phase: "idle",
    manifest: null,
    cargo: [],
    carry: [],
    completedAt: null,
    cooldownUntil: 0,
    summary: null,
    tally: { earned: 0, xp: 0 },
    targets,
  };
}
