import { type DeliveryOutcome, reputationDelta } from "@/career/reputation";
import { stowCarry as stowCarryPure, takeFromMotor as takeFromMotorPure } from "@/delivery/carry";
import { collectCod as collectCodPure } from "@/delivery/cod";
import type { CustomerMood } from "@/delivery/customer";
import { completeHandover, failHandover, takeProof as takeProofPure } from "@/delivery/handover";
import { acknowledgeSummary as acknowledgeSummaryPure } from "@/lib/delivery-system";
import { DELIVERY_ZONES, createSession, interact as interactPure, tickSession } from "@/lib/delivery-system";
import { useGameStateStore } from "@/store/gamestate";
import type { DeliveryHandover, DeliveryResult, DeliverySession, DeliveryZone } from "@/types/delivery";
import type { Packet } from "@/types/game";
import type { ParkingCheck } from "@/vehicles/motor-state";
import { cargoLimitsOf, scooterOf } from "@/vehicles/scooter-economy";
import { type Deps, dispatch, loadOntoVehicle, scanPacket } from "@/warehouse/warehouse-logic";
import { create } from "zustand";

let idCounter = 0;
function genId(): string {
  idCounter += 1;
  return `del-${Date.now().toString(36)}-${idCounter}`;
}

function genTrackingNumber(prefix = "MSK"): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
}

const runtimeDeps: Deps = { createId: genId, createTrackingNumber: genTrackingNumber, rng: Math.random };

/** Outcome untuk reputasi daripada handover (titip = absent + jiran ada). */
function outcomeOf(handover: { mood?: string; neighbourAvailable?: boolean }): DeliveryOutcome {
  const mood = handover.mood ?? "home";
  if (mood === "absent") return handover.neighbourAvailable ? "titip" : "absent";
  return mood as DeliveryOutcome;
}

/** Tambah maklum balas reputasi pada mesej interaksi/selesai sesi. */
function withReputationFeedback(session: DeliverySession, delta: number): DeliverySession {
  const sign = delta >= 0 ? `+${delta}` : `${delta}`;
  const feedback = ` · ${sign} reputasi`;
  if (session.interactionMessage) {
    return { ...session, interactionMessage: `${session.interactionMessage}${feedback}` };
  }
  if (session.completeMessage) {
    return { ...session, completeMessage: `${session.completeMessage}${feedback}` };
  }
  return { ...session, interactionMessage: feedback.trim() };
}

interface DeliveryStore {
  session: DeliverySession;
  zones: DeliveryZone[];
  /** Injected so tests can make ids/randomness deterministic. */
  deps: Deps;
  nextCustomer: CustomerMood | undefined;
  handoverPreview?: { handover: DeliveryHandover; zone: DeliveryZone; packet: Packet };

  tick: (now: number) => void;
  /** E key / action button. Applies the reward to the player on "deliver". Accepts optional onFoot context. */
  interact(now: number, ctx?: { onFoot: boolean }): { result: DeliveryResult | null };

  // Warehouse panel
  scan: (packetId: string, now: number) => void;
  load: (packetId: string, now: number) => void;
  dispatch: (now: number) => void;
  closePanel: () => void;

  /** Show a short message in the HUD / panel. */
  notify: (message: string, now: number) => void;
  /** Called when the rider gets off the motor. */
  recordParking: (check: ParkingCheck, now: number) => void;

  playerPos: { x: number; z: number } | null;
  setPlayerPosition: (pos: { x: number; z: number }) => void;
  setNearbyZone: (zone: DeliveryZone | null) => void;
  reset: () => void;

  // Handover workflow
  takeProof: () => void;
  /** Letak barang di tangan ke dalam motor. */
  stowCarry: (now: number) => void;
  /** Ambil paket untuk alamat berdekatan dari motor di `motor`. */
  takeFromMotor: (motor: { x: number; z: number }, now: number) => void;
  /** Collect COD cash for the active handover. Does NOT add money to the player. */
  collectCod: (change: number, now: number) => void;
  confirmHandover(now: number): void;
  reportAbsent: (now: number) => void;
  cancelHandover: () => void;
  /** Acknowledge manifest summary and return to idle. */
  acknowledgeSummary: () => void;
}

const TICK_KEYS = [
  "phase",
  "manifest",
  "cargo",
  "targets",
  "cooldownUntil",
  "completedAt",
  "completeMessage",
  "interactionMessage",
] as const;

export const useDeliveryStore = create<DeliveryStore>((set, get) => {
  /** Apply a warehouse outcome, or show its error as the interaction message. */
  const apply = (outcome: { ok: true; session: DeliverySession } | { ok: false; error: string }, now: number) => {
    if (outcome.ok) {
      set({ session: outcome.session });
    } else {
      set({ session: { ...get().session, interactionMessage: outcome.error, interactionMessageTime: now } });
    }
  };

  return {
    session: createSession(),
    zones: DELIVERY_ZONES,
    deps: runtimeDeps,
    nextCustomer: undefined,

    tick: (now) => {
      const session = get().session;
      const next = tickSession(session, now);
      // Only notify subscribers when something visible changed.
      if (TICK_KEYS.some((k) => next[k] !== session[k])) set({ session: next });
    },

    interact: (now, ctx) => {
      const s = get().session;
      if (!s.nearbyZone) return { result: null };
      const { deps, nextCustomer } = get();
      const { result, session } = interactPure(s, s.nearbyZone, now, deps, {
        onFoot: ctx?.onFoot ?? false,
        nextCustomer,
      });
      if (result.action === "deliver") {
        const outcome = outcomeOf(s.handover ?? { mood: "home" });
        const delta = reputationDelta({
          outcome,
          zoneId: s.handover?.zoneId ?? s.nearbyZone.id,
          parking: s.lastParking,
        });
        useGameStateStore.getState().recordDeliveryOutcome({ success: true, reputation: delta });
        useGameStateStore.getState().addMoney(result.reward ?? 0);
        useGameStateStore.getState().addXP(result.xpReward ?? 0);
        set({
          session: withReputationFeedback(session, delta),
          nextCustomer: undefined,
        });
        return { result };
      }
      set({ session, nextCustomer: result.action === "open_handover" ? undefined : nextCustomer });
      return { result };
    },

    scan: (packetId, now) => apply(scanPacket(get().session, packetId, now), now),
    load: (packetId, now) =>
      apply(
        loadOntoVehicle(
          get().session,
          packetId,
          cargoLimitsOf(scooterOf(useGameStateStore.getState().vehicles)),
          get().deps.createId,
          now,
        ),
        now,
      ),
    dispatch: (now) => apply(dispatch(get().session, now), now),
    closePanel: () => set({ session: { ...get().session, panelOpen: false } }),

    notify: (message, now) =>
      set({ session: { ...get().session, interactionMessage: message, interactionMessageTime: now } }),

    recordParking: (check, now) => {
      const s = { ...get().session, lastParking: check };
      if (check.zoneId) {
        s.interactionMessage = check.proper ? "Motor diparkir dalam kotak" : "Motor di luar kotak parkir";
        s.interactionMessageTime = now;
      }
      set({ session: s });
    },

    playerPos: null,
    setPlayerPosition: (pos) => set({ playerPos: pos }),

    setNearbyZone: (zone) => {
      const s = get().session;
      if (s.nearbyZone?.id === zone?.id) return;
      // Walking away from the desk closes the warehouse panel.
      const panelOpen = s.panelOpen && zone?.type === "pickup";
      // Walking away from a delivery zone closes the handover workflow.
      let handover = s.handover;
      if (s.nearbyZone?.type === "delivery" && zone?.type !== "delivery") {
        handover = null;
      }
      set({ session: { ...s, nearbyZone: zone, panelOpen, handover } });
    },

    reset: () => set({ session: createSession(), nextCustomer: undefined, handoverPreview: undefined }),

    // Handover workflow
    takeProof: () => {
      set({ session: takeProofPure(get().session, Date.now()) });
    },
    stowCarry: (now) => set({ session: stowCarryPure(get().session, now) }),
    takeFromMotor: (motor, now) => set({ session: takeFromMotorPure(get().session, motor, now) }),
    collectCod: (change, now) => {
      set({ session: collectCodPure(get().session, change, now) });
    },
    confirmHandover: (now) => {
      const { result, session } = completeHandover(get().session, now, get().deps);
      if (result.action === "deliver") {
        const before = get().session;
        const outcome = outcomeOf(before.handover ?? { mood: "home" });
        const delta = reputationDelta({ outcome, zoneId: before.handover?.zoneId ?? "", parking: before.lastParking });
        useGameStateStore.getState().recordDeliveryOutcome({ success: true, reputation: delta });
        useGameStateStore.getState().addMoney(result.reward ?? 0);
        useGameStateStore.getState().addXP(result.xpReward ?? 0);
        set({ session: withReputationFeedback(session, delta) });
        return;
      }
      set({ session });
    },
    reportAbsent: (now) => {
      const { session: before, handoverPreview } = get();
      const { handover } = before;
      if (!handover || handoverPreview || !before.cargo.some((packet) => packet.id === handover.packetId)) return;
      const outcome = outcomeOf(handover);
      const delta = reputationDelta({ outcome, zoneId: handover.zoneId, parking: before.lastParking });
      useGameStateStore.getState().recordDeliveryOutcome({ success: false, reputation: delta });
      set({ session: withReputationFeedback(failHandover(before, now), delta) });
    },
    cancelHandover: () => {
      if (get().handoverPreview) set({ handoverPreview: undefined });
      else set((s) => ({ session: { ...s.session, handover: null } }));
    },

    acknowledgeSummary: () => {
      set({ session: acknowledgeSummaryPure(get().session) });
    },
  };
});
