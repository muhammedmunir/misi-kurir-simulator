import { BULK_ZONE_IDS, generateBulkInbound, isBulk } from "@/delivery/bulk";
import { type CustomerMood, rollCustomer } from "@/delivery/customer";
import { returnFailedPackets } from "@/delivery/handover";
import type { CargoLimits } from "@/delivery/manifest";
import type { DeliveryAction, DeliveryHandover, DeliveryResult, DeliverySession, DeliveryZone } from "@/types/delivery";
import type { Packet } from "@/types/game";
import type { Deps } from "@/warehouse/warehouse-logic";
import { WAREHOUSE, generateInbound } from "@/warehouse/warehouse-logic";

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

/** Alamat pukal (Pelan 042): premis perniagaan sahaja, bukan rumah/flat. */
const BULK_DESTINATIONS = DELIVERY_ZONES.filter((z) => BULK_ZONE_IDS.includes(z.id));

/** Kata sandang kenderaan dalam mesej: van → "van", kereta → "kereta", lain → "motor". */
function vehicleWord(vehicle: string | undefined): string {
  return vehicle === "van" || vehicle === "kereta" ? vehicle : "motor";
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

/** Utamakan parsel di tangan apabila beberapa parsel menuju alamat yang sama. */
export function deliverableAt(s: DeliverySession, zone: DeliveryZone): Packet | null {
  if (s.phase !== "delivering") return null;
  const matching = pendingCargo(s).filter((p) => s.targets[p.id] === zone.id);
  return matching.find((p) => s.carry?.includes(p.id)) ?? matching[0] ?? null;
}

/** Zone of the next pending packet (for HUD / zone highlight). */
export function nextTargetZone(s: DeliverySession): DeliveryZone | null {
  const next = pendingCargo(s)[0];
  if (!next) return null;
  return DELIVERY_ZONES.find((z) => z.id === s.targets[next.id]) ?? null;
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
    vehicle?: "basikal" | "motor" | "kereta" | "van";
    /** Saiz kumpulan parsel gudang (Pelan 041); lalai `INBOUND_BATCH`. */
    inboundBatch?: number;
    /** Saiz kumpulan kotak pukal van (Pelan 042); hanya digunakan untuk van. */
    bulkBatch?: number;
    nextCustomer?: CustomerMood;
    reputation?: number;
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

    if (session.phase === "delivering")
      return say(session, "nothing", `Hantar parsel dalam ${vehicleWord(ctx?.vehicle)} dahulu`, now);
    if (session.phase === "complete") return say(session, "nothing", "Manifest selesai. Tunggu sebentar.", now);

    let next: DeliverySession = { ...session, panelOpen: true, cooldownUntil: now + 300 };
    if (next.cargo.length === 0) {
      // Pelan 042: dua cabang eksklusif ikut kenderaan, supaya tiada kebuntuan
      // bila pemain bertukar kenderaan (kotak pukal/parsel tertinggal kekal di rak).
      // Van menjana kotak pukal ke alamat perniagaan (di luar turutan rng
      // generateInbound); kenderaan lain menjana parsel biasa seperti sekarang.
      const bulkBatch = ctx?.vehicle === "van" ? (ctx?.bulkBatch ?? 0) : 0;
      if (bulkBatch > 0) {
        if (!next.inbound.some(isBulk)) {
          const bulk = generateBulkInbound(bulkBatch, BULK_DESTINATIONS, zone.name, deps, now);
          next = {
            ...next,
            inbound: [...next.inbound, ...bulk.packets],
            targets: { ...next.targets, ...bulk.targets },
          };
        }
      } else if (!next.inbound.some((p) => !isBulk(p))) {
        const batch = generateInbound(
          ctx?.inboundBatch ?? INBOUND_BATCH,
          DESTINATIONS,
          zone.name,
          deps,
          now,
          ctx?.reputation,
        );
        next = {
          ...next,
          inbound: [...next.inbound, ...batch.packets],
          targets: { ...next.targets, ...batch.targets },
        };
      }
    }
    return { result: { action: "open_warehouse", message: "Gudang dibuka" }, session: next };
  }

  // ── Delivery zone ─────────────────────────────────────────────
  if (!flag) {
    // Masih menunggang — tekan butang turun dahulu. Kereta/van: kunci, perlu keluar.
    if (ctx?.vehicle === "kereta") return say(session, "nothing", "Keluar dari kereta dahulu", now);
    if (ctx?.vehicle === "van") return say(session, "nothing", "Keluar dari van dahulu", now);
    return say(session, "nothing", `Turun dari ${ctx?.vehicle ?? "motor"} dahulu`, now);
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
  const mood = isBulk(packet)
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
    completedAt: null,
    cooldownUntil: 0,
    summary: null,
    tally: { earned: 0, xp: 0 },
    targets,
  };
}
