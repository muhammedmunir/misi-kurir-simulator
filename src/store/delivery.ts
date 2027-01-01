import { acaraKini, acaraMusim, alamatSeterusnya, kemajuanAcara } from "@/acara/acara";
import { ambilBarang } from "@/acara/ambil";
import { modelBermuatan } from "@/bengkel/naik-taraf";
import { panggilanAktif } from "@/career/panggilan";
import { rank } from "@/career/ranks";
import { type DeliveryOutcome, reputationDelta } from "@/career/reputation";
import { kirimanDari } from "@/cerita/cerita";
import { terimaBayar } from "@/delivery/bayar";
import { bulkBatchFor } from "@/delivery/bulk";
import { ialahMakanan, stowCarry as stowCarryPure, takeFromMotor as takeFromMotorPure } from "@/delivery/carry";
import { codChange, collectCod as collectCodPure } from "@/delivery/cod";
import type { CustomerMood } from "@/delivery/customer";
import { MATA_AWAL, expressOutcome, sampaiAwal } from "@/delivery/express";
import { completeHandover, failHandover, takeProof as takeProofPure } from "@/delivery/handover";
import { type Pesanan, ambilPesanan, kenderaanPesanan, waktuPesanan } from "@/delivery/makanan";
import { REPUTASI_PECAH } from "@/delivery/mudah-pecah";
import { palletBatchFor } from "@/delivery/pallet";
import { angkatPulangan } from "@/delivery/pemulangan";
import { simpanUntukEsok, tutupKerja } from "@/delivery/tamat-hari";
import { visitCod, visitPackets } from "@/delivery/visit";
import { paparGanjaran } from "@/gaya/ganjaran";
import { beriGaya, tuntutGaya } from "@/gaya/gaya";
import { acknowledgeSummary as acknowledgeSummaryPure } from "@/lib/delivery-system";
import { zoneById } from "@/lib/delivery-system";
import {
  DELIVERY_ZONES,
  createSession,
  interact as interactPure,
  pendingCargo,
  tickSession,
} from "@/lib/delivery-system";
import { sendOnlineAct } from "@/lib/online-client";
import { useOnlineWorld } from "@/lib/online-world";
import { formatRinggit } from "@/lib/utils";
import { useTempat } from "@/malam/tempat";
import { TAMBAHAN_JUALAN, mingguAktif } from "@/minggu/minggu";
import { actErrorText } from "@/online/protocol";
import { useGameStateStore } from "@/store/gamestate";
import { useTutorial } from "@/tutorial/simpanan";
import type { DeliveryHandover, DeliveryResult, DeliverySession, DeliveryZone } from "@/types/delivery";
import type { Packet } from "@/types/game";
import { modelOf } from "@/vehicles/catalog";
import { activeVehicleOf } from "@/vehicles/garage";
import type { ParkingCheck } from "@/vehicles/motor-state";
import { cargoLimitsOf } from "@/vehicles/scooter-economy";
import { tahapGudang } from "@/warehouse/naik-gudang";
import { type Deps, dispatch, inboundBatchFor, loadOntoVehicle, scanPacket } from "@/warehouse/warehouse-logic";
import { isRaining } from "@/world/daytime";
import { INDUSTRIAL_ZONES } from "@/world/industrial";
import { tipMusim } from "@/world/musim";
import { namaPenerima } from "@/world/premises";
import { TEKS_TUTUP, bolehMuat, kenderaanMalam, menerima, syif } from "@/world/waktu-kerja";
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

const jenisAktif = () => modelOf(useGameStateStore.getState().activeVehicleId)?.kind;
const bolehMuatKini = (zoneId: string) => bolehMuat(zoneId, useGameStateStore.getState().worldMinutes, jenisAktif());

/** Bayaran mengikut waktu dunia semasa serahan. */
const ikutSyif = (deps: Deps): Deps =>
  syif(useGameStateStore.getState().worldMinutes) === "malam" && kenderaanMalam(jenisAktif())
    ? { ...deps, malam: true }
    : deps;

/** Outcome untuk reputasi daripada handover (titip = absent + jiran ada). */
function outcomeOf(handover: { mood?: string; neighbourAvailable?: boolean }): DeliveryOutcome {
  const mood = handover.mood ?? "home";
  if (mood === "absent") return handover.neighbourAvailable ? "titip" : "absent";
  return mood as DeliveryOutcome;
}

/** Tambah maklum balas reputasi pada mesej interaksi/selesai sesi. */
function withReputationFeedback(session: DeliverySession, delta: number): DeliverySession {
  if (delta === 0) return session;
  const sign = delta > 0 ? `+${delta}` : `${delta}`;
  const feedback = ` · ${sign} reputasi`;
  if (session.interactionMessage) {
    return { ...session, interactionMessage: `${session.interactionMessage}${feedback}` };
  }
  if (session.completeMessage) {
    return { ...session, completeMessage: `${session.completeMessage}${feedback}` };
  }
  return { ...session, interactionMessage: feedback.trim() };
}

function deliveryCredit(before: DeliverySession, after: DeliverySession, now: number) {
  const packet = after.cargo.find((p, i) => p.status === "delivered" && before.cargo[i]?.status !== "delivered");
  const express = packet ? expressOutcome(packet, now) : null;
  const delta =
    reputationDelta({
      outcome: outcomeOf(before.handover ?? { mood: "home" }),
      zoneId: before.handover?.zoneId ?? before.nearbyZone?.id ?? "",
      // Palet dipunggah dari dalam lori: rekod parkir ialah milik kali terakhir pemain turun, bukan dok ini.
      parking: before.handover ? before.lastParking : null,
    }) -
    (express === "lewat" ? 1 : 0) +
    (packet?.pecah ? REPUTASI_PECAH : 0);
  const goals: import("@/career/missions").MissionEvent[] = [];
  if (express === "tepat") goals.push("expressOnTime");
  if (express === "lewat") goals.push("late");
  for (const p of after.cargo) {
    if (p.status !== "delivered" || before.cargo.some((q) => q.id === p.id && q.status === "delivered")) continue;
    const start = p.history.find((h) => h.status === "out_for_delivery");
    if (start && now >= start.timestamp && now - start.timestamp <= 120000) goals.push("quick");
    if (!useGameStateStore.getState().career.damaged) goals.push("clean");
  }
  return { delta, goals };
}

/** Serah terima yang dibatalkan: pelanggan yang sama menjawab sama apabila pintu diketuk semula. */
interface Tergendala {
  manifest: string | undefined;
  handover: DeliveryHandover;
  /** Parsel dalam lawatan itu; bukti dan COD hanya kekal jika lawatan tidak berubah. */
  parsel: string;
}

const senaraiLawatan = (s: DeliverySession) =>
  visitPackets(s)
    .map((p) => p.id)
    .join();

function sambungLawatan(s: DeliverySession, lama: Tergendala | undefined): DeliverySession {
  const h = s.handover;
  if (!h || !lama || lama.manifest !== s.manifest?.id || lama.handover.zoneId !== h.zoneId) return s;
  if (lama.parsel === senaraiLawatan(s)) return { ...s, handover: lama.handover };
  const { mood, neighbourAvailable } = lama.handover;
  return { ...s, handover: { ...h, mood, neighbourAvailable } };
}

interface DeliveryStore {
  session: DeliverySession;
  zones: DeliveryZone[];
  /** Injected so tests can make ids/randomness deterministic. */
  deps: Deps;
  nextCustomer: CustomerMood | undefined;
  tergendala?: Tergendala;
  handoverPreview?: { handover: DeliveryHandover; zone: DeliveryZone; packet: Packet };

  tick: (now: number) => void;
  /** E key / action button. Applies the reward to the player on "deliver". Accepts optional onFoot context. */
  interact(
    now: number,
    ctx?: {
      onFoot: boolean;
      vehicle?: "basikal" | "motor" | "kereta" | "van" | "lori";
      dock?: { x: number; z: number; speed: number; heading?: number };
      belumAngkut?: number;
    },
  ): { result: DeliveryResult | null };

  // Warehouse panel
  scan: (packetId: string, now: number) => void;
  load: (packetId: string, now: number) => void;
  dispatch: (now: number) => void;
  /** Ambil pesanan makanan di gerai; `false` jika syaratnya tidak dipenuhi. */
  ambilMakanan: (pesanan: Pesanan, gerai: string, now: number) => boolean;
  /** Ambil kiriman pelanggan di pintu penghantarnya. */
  ambilKiriman: (dari: string, now: number) => boolean;
  /** Ambil barang acara bermusim di Dataran bagi perjalanan seterusnya. */
  ambilAcara: (now: number) => boolean;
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
  /** Ambil parsel untuk alamat berdekatan dari motor di `motor`. */
  takeFromMotor: (motor: { x: number; z: number }, now: number) => void;
  /** Angkat parsel pulangan dari kenderaan untuk dibawa ke meja isihan. */
  angkatPulangan: (parsel: readonly Packet[], now: number) => void;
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

  const interactOnline = (before: DeliverySession, session: DeliverySession, result: DeliveryResult) => {
    if (before.manifest?.status === "open" && session.manifest?.status === "closed")
      sendOnlineAct({ t: "act", a: "drop" });
    set({ session });
    return { result };
  };

  /** Pelayan mengesahkan setiap parsel; parsel seterusnya bagi alamat yang sama dihantar sebaik yang ini diterima. */
  const confirmHandoverOnline = () => {
    const before = get().session;
    const handover = before.handover;
    const [packet, ...rest] = visitPackets(before);
    const cod = [packet, ...rest].some((p) => p?.paymentMethod === "cod");
    if (!handover?.proofTaken || !packet || (cod && !handover.codCollected)) return;
    const change = packet.paymentMethod === "cod" ? codChange(packet.codAmount) : undefined;
    sendOnlineAct({ t: "act", a: "deliver", id: packet.id, change }, (result) => {
      if (!result.ok) {
        get().notify(actErrorText(result.e), Date.now());
        return;
      }
      const { reward, xpReward } = result;
      if (reward === undefined || xpReward === undefined) return;
      const { session } = completeHandover({ ...get().session, handover }, Date.now(), ikutSyif(get().deps), 0, {
        reward,
        xpReward,
      });
      const next = rest[0];
      set({ session: next ? { ...session, handover: { ...handover, packetId: next.id } } : session });
      if (next) confirmHandoverOnline();
    });
  };

  return {
    session: createSession(),
    zones: [...DELIVERY_ZONES, ...INDUSTRIAL_ZONES],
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
      const { deps, nextCustomer, tergendala } = get();
      const online = useOnlineWorld.getState().active;
      const { worldMinutes: minit, vehicles, activeVehicleId } = useGameStateStore.getState();
      const activeModel = modelBermuatan(activeVehicleOf(vehicles, activeVehicleId)) ?? modelOf(activeVehicleId);
      const gudang = tahapGudang(useGameStateStore.getState().player);
      const { mula, selesai } = useTutorial.getState();
      const pertama = !online && mula && !selesai && !useGameStateStore.getState().player?.successfulDeliveries;
      const pemanggil =
        !nextCustomer &&
        (panggilanAktif(useGameStateStore.getState().career.panggilan, s, minit)?.zoneId === s.nearbyZone.id ||
          s.cargo.some((p) => p.makanan && s.carry?.includes(p.id)));
      const { result, session } = interactPure(s, s.nearbyZone, now, ikutSyif(deps), {
        minit,
        rakKongsi: online,
        onFoot: ctx?.onFoot ?? false,
        vehicle: ctx?.vehicle,
        dock: ctx?.dock,
        belumAngkut: ctx?.belumAngkut,
        inboundBatch: online
          ? 0
          : inboundBatchFor(activeModel) + gudang.tambahan + (mingguAktif()?.jenis === "jualan" ? TAMBAHAN_JUALAN : 0),
        peluangEkspres: gudang.ekspres,
        bulkBatch: online ? 0 : bulkBatchFor(activeModel),
        palletBatch: online ? 0 : palletBatchFor(activeModel),
        // Pelanggan yang menelefon atau memesan makanan sedang menunggu di alamatnya.
        nextCustomer: online || pemanggil || (pertama && !nextCustomer) ? "home" : nextCustomer,
        pertama,
        reputation: useGameStateStore.getState().player?.reputation,
        grade: rank(useGameStateStore.getState().player),
      });
      if (online) return interactOnline(s, session, result);
      if (result.action === "deliver") {
        const { delta, goals } = deliveryCredit(s, session, now);
        const game = useGameStateStore.getState();
        const events = session.cargo.flatMap((p, i) =>
          p.status === "delivered" && s.cargo[i]?.status !== "delivered" ? ["delivered" as const] : [],
        );
        // Setiap palet ialah satu serahan; reputasi dan jumlah hasil punggahan dikira sekali.
        for (const i of events.keys())
          game.recordDeliveryOutcome({ success: true, reputation: i ? 0 : delta, hasil: i ? 0 : result.reward });
        game.addMoney(result.reward ?? 0);
        game.catatPendapatan(result.reward ?? 0);
        game.addXP(result.xpReward ?? 0);
        game.recordMissionEvents([...events, ...goals]);
        game.catatMinggu(events.length);
        set({ session: withReputationFeedback(session, delta), nextCustomer: undefined });
        return { result };
      }
      if (result.action === "open_warehouse" && gudang.isihAuto) {
        const siap = session.inbound
          .filter((p) => p.status === "received")
          .reduce((kini, p) => {
            const out = scanPacket(kini, p.id, now);
            return out.ok ? out.session : kini;
          }, session);
        set({ session: siap, nextCustomer });
        return { result };
      }
      const buka = result.action === "open_handover";
      // Notis serahan yang lalu tidak bercampur dengan notis serahan ini.
      if (buka) useGameStateStore.setState({ missionNotice: null });
      set({
        session: buka && !nextCustomer && !pemanggil ? sambungLawatan(session, tergendala) : session,
        nextCustomer: buka ? undefined : nextCustomer,
        tergendala: buka ? undefined : tergendala,
      });
      return { result };
    },

    scan: (packetId, now) => apply(scanPacket(get().session, packetId, now), now),
    load: (packetId, now) => {
      const zon = get().session.targets[packetId];
      if (zon && !bolehMuatKini(zon)) {
        const malam = menerima(zon, useGameStateStore.getState().worldMinutes, 0);
        get().notify(malam ? "Kerja malam hanya untuk van dan lori" : TEKS_TUTUP, now);
        return;
      }
      const { vehicles, activeVehicleId } = useGameStateStore.getState();
      const vehicle = activeVehicleOf(vehicles, activeVehicleId);
      const load = () =>
        apply(
          loadOntoVehicle(
            get().session,
            packetId,
            cargoLimitsOf(vehicle),
            get().deps.createId,
            now,
            modelOf(activeVehicleId)?.kind,
          ),
          now,
        );
      if (!useOnlineWorld.getState().active) return load();
      sendOnlineAct({ t: "act", a: "load", id: packetId, vm: activeVehicleId }, (result) => {
        if (result.ok) load();
        else get().notify(actErrorText(result.e), Date.now());
      });
    },
    dispatch: (now) => {
      const { session } = get();
      // Dimuat sebelum alamat tutup tetapi belum bertolak: parsel itu balik ke rak dan menunggu esok.
      const tutup = useOnlineWorld.getState().active
        ? []
        : session.cargo.filter((p) => !bolehMuatKini(session.targets[p.id]));
      if (tutup.length > 0) {
        const kini = simpanUntukEsok(session, tutup);
        set({ session: kini.cargo.length ? kini : { ...kini, phase: "idle", manifest: null } });
        if (!kini.cargo.length) {
          get().notify("Alamat sudah tutup. Parsel disimpan untuk esok", now);
          return;
        }
      }
      const out = dispatch(get().session, now);
      if (out.ok) {
        useGameStateStore.setState((s) => ({ career: { ...s.career, damaged: false } }));
        useTempat.setState({ tuju: null });
      }
      apply(out, now);
    },
    ambilMakanan: (pesanan, gerai, now) => {
      const { vehicles, activeVehicleId, worldMinutes } = useGameStateStore.getState();
      if (useOnlineWorld.getState().active || !waktuPesanan(worldMinutes) || !kenderaanPesanan(jenisAktif()))
        return false;
      const had = cargoLimitsOf(activeVehicleOf(vehicles, activeVehicleId));
      const out = ambilPesanan(get().session, pesanan, gerai, had, get().deps.createId, now);
      apply(out, now);
      if (out.ok) useTempat.setState({ buka: null, tuju: null, pesanan: null });
      return out.ok;
    },
    ambilKiriman: (dari, now) => {
      const { vehicles, activeVehicleId, worldMinutes } = useGameStateStore.getState();
      const kiriman = kirimanDari(dari);
      const zon = kiriman && zoneById(kiriman.ke);
      if (useOnlineWorld.getState().active || !zon || !menerima(dari, worldMinutes)) return false;
      const had = cargoLimitsOf(activeVehicleOf(vehicles, activeVehicleId));
      const pesanan = { zon, upah: kiriman.upah, khas: dari };
      const out = ambilPesanan(get().session, pesanan, namaPenerima(dari), had, get().deps.createId, now);
      apply(out, now);
      if (out.ok) useTempat.setState({ buka: null, tuju: null, kiriman: null });
      return out.ok;
    },
    ambilAcara: (now) => {
      const { vehicles, activeVehicleId, career } = useGameStateStore.getState();
      const acara = acaraKini();
      if (useOnlineWorld.getState().active || !acara) return false;
      const alamat = alamatSeterusnya(kemajuanAcara(career, acara.musim).siap);
      if (!alamat.length) return false;
      const had = cargoLimitsOf(activeVehicleOf(vehicles, activeVehicleId));
      const out = ambilBarang(get().session, acara, alamat, had, get().deps.createId, now);
      apply(out, now);
      if (out.ok) useTempat.setState({ buka: null, tuju: null });
      return out.ok;
    },
    closePanel: () => set({ session: { ...get().session, panelOpen: false } }),

    notify: (message, now) =>
      set({ session: { ...get().session, interactionMessage: message, interactionMessageTime: now } }),

    recordParking: (check, now) => {
      const s = { ...get().session, lastParking: check };
      if (check.zoneId) {
        s.interactionMessage = check.proper ? "Motor diparkir dalam kotak" : "Motor di luar kotak parkir";
        s.interactionMessageTime = now;
      }
      if (!useOnlineWorld.getState().active && check.proper && check.zoneId)
        useGameStateStore.getState().recordMissionEvents(["parkedProper"]);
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

    reset: () =>
      set({
        session: createSession(),
        nextCustomer: undefined,
        tergendala: undefined,
        handoverPreview: undefined,
      }),

    // Handover workflow
    takeProof: () => {
      set({ session: takeProofPure(get().session, Date.now()) });
    },
    stowCarry: (now) => set({ session: stowCarryPure(get().session, now) }),
    angkatPulangan: (parsel, now) => set({ session: angkatPulangan(get().session, parsel, now) }),
    takeFromMotor: (motor, now) =>
      set({ session: takeFromMotorPure(get().session, motor, now, useGameStateStore.getState().worldMinutes) }),
    collectCod: (change, now) => {
      const before = get().session;
      const session = collectCodPure(before, change, now);
      const handover = session.handover;
      if (!before.handover?.codCollected && handover?.codCollected) {
        const jumlah = visitCod(visitPackets(session));
        terimaBayar(jumlah, codChange(jumlah));
      }
      if (!useOnlineWorld.getState().active && !before.handover?.codCollected && handover?.codCollected) {
        const paid = visitPackets(session).filter((p) => p.paymentMethod === "cod" && !p.codMissionCredited);
        if (paid.length) {
          useGameStateStore.getState().recordMissionEvents(paid.map(() => "codCollected" as const));
          const cargo = session.cargo.map((p) => (paid.includes(p) ? { ...p, codMissionCredited: true } : p));
          set({ session: { ...session, cargo } });
          return;
        }
      }
      set({ session });
    },
    confirmHandover: (now) => {
      if (useOnlineWorld.getState().active) return confirmHandoverOnline();
      const { handover } = get().session;
      const packets = visitPackets(get().session);
      const wangAsal = useGameStateStore.getState().player?.money ?? 0;
      const total = { count: 0, reward: 0, xp: 0, delta: 0 };
      let session = get().session;
      for (const packetId of handover ? [handover.packetId, ...packets.slice(1).map((p) => p.id)] : [""]) {
        const before = handover ? { ...session, handover: { ...handover, packetId } } : session;
        const game = useGameStateStore.getState();
        const out = completeHandover(
          before,
          now,
          ikutSyif(get().deps),
          game.player?.reputation,
          undefined,
          rank(game.player),
        );
        session = out.session;
        if (out.result.action !== "deliver") break;
        const { delta, goals } = deliveryCredit(before, session, now);
        game.recordDeliveryOutcome({ success: true, reputation: delta, hasil: out.result.reward });
        game.addMoney(out.result.reward ?? 0);
        game.catatPendapatan(out.result.reward ?? 0);
        game.addXP(out.result.xpReward ?? 0);
        game.recordMissionEvents(["delivered", ...goals]);
        total.count++;
        total.reward += out.result.reward ?? 0;
        total.xp += out.result.xpReward ?? 0;
        total.delta += delta;
      }
      useGameStateStore.getState().catatMinggu(total.count, packets.some(ialahMakanan));
      if (total.count > 1) {
        const left = pendingCargo(session).length;
        session = {
          ...session,
          completeMessage: `${total.count} parsel diserahkan! ${formatRinggit(total.reward)} · +${total.xp} XP · ${left ? `${left} lagi` : "kembali ke gudang"}`,
        };
      }
      const asas = session.completeMessage ?? "";
      let gaya = 0;
      if (total.count) {
        if (packets.some((p) => sampaiAwal(p, now))) beriGaya("awal", MATA_AWAL);
        gaya = tuntutGaya();
        if (gaya) {
          useGameStateStore.getState().addXP(gaya);
          session = { ...session, completeMessage: `${session.completeMessage} · gaya +${gaya} XP` };
        }
      }
      if (total.count && handover && (handover.mood ?? "home") === "home") {
        const bonus = useGameStateStore.getState().jawabPanggilan(handover.zoneId, session.manifest?.id);
        if (bonus !== null)
          session = {
            ...session,
            completeMessage: `${session.completeMessage} · ${bonus ? `bonus panggilan ${formatRinggit(bonus)}` : "bonus panggilan terlepas"}`,
          };
        const tip = useGameStateStore.getState().catatKunjungan(handover.zoneId);
        if (tip) session = { ...session, completeMessage: `${session.completeMessage} · tip ${formatRinggit(tip)}` };
        const { settings, worldMinutes, addMoney, catatPendapatan } = useGameStateStore.getState();
        const musim = tipMusim(settings.rainMode === "auto" && isRaining("auto", worldMinutes));
        if (musim) {
          addMoney(musim.jumlah);
          catatPendapatan(musim.jumlah);
          session = {
            ...session,
            completeMessage: `${session.completeMessage} · ${musim.nama} ${formatRinggit(musim.jumlah)}`,
          };
        }
      }
      if (total.count) paparGanjaran((useGameStateStore.getState().player?.money ?? 0) - wangAsal, total.xp + gaya);
      // Pesanan makanan tamat di pintu: tiada apa-apa untuk dibawa balik ke gudang.
      if (total.count && packets.some((p) => p.makanan)) {
        // Penerima, bunyi dan getaran bertindak balas terhadap serahan sebelum muatannya dikosongkan.
        set({ session });
        // Tip dan duit raya yang baru dibayar kekal disebut.
        const tambahan = (session.completeMessage ?? "").slice(asas.length);
        const khas = packets.find((p) => p.khas)?.khas;
        if (khas) useGameStateStore.getState().tamatBab(khas);
        const acara = acaraMusim(packets.find((p) => p.acara)?.acara);
        if (acara && handover) useGameStateStore.getState().catatAcara(handover.zoneId, acara.musim);
        const nama = acara ? `${acara.barang[0].toUpperCase()}${acara.barang.slice(1)}` : khas ? "Kiriman" : "Makanan";
        session = {
          // Barang acara yang lain masih dalam muatan: manifest ditutup di alamat terakhir.
          ...(pendingCargo(session).length ? session : acknowledgeSummaryPure(tutupKerja(session, now))),
          completeMessage: `${nama} sampai! ${formatRinggit(total.reward)} · +${total.xp} XP${tambahan}`,
          completeMessageTime: now,
        };
      }
      set({ session: total.count ? withReputationFeedback(session, total.delta) : session });
    },
    reportAbsent: (now) => {
      if (useOnlineWorld.getState().active) return;
      const { session: before, handoverPreview } = get();
      const { handover } = before;
      if (!handover || handoverPreview || !before.cargo.some((packet) => packet.id === handover.packetId)) return;
      // Satu lawatan ke rumah kosong: setiap parsel gagal, tetapi reputasi dikira sekali.
      // Butang ini juga ada apabila pelanggan atau jiran menunggu; serahan tetap gagal.
      const outcome: DeliveryOutcome = handover.mood === "refuse" ? "refuse" : "absent";
      const delta = reputationDelta({ outcome, zoneId: handover.zoneId, parking: before.lastParking });
      let session = before;
      for (const [i, { id }] of visitPackets(before).entries()) {
        useGameStateStore.getState().recordDeliveryOutcome({ success: false, reputation: i ? 0 : delta });
        session = failHandover({ ...session, handover: { ...handover, packetId: id } }, now);
      }
      set({ session: withReputationFeedback(session, delta) });
    },
    cancelHandover: () => {
      if (get().handoverPreview) set({ handoverPreview: undefined });
      else
        set(({ session, tergendala }) => ({
          session: { ...session, handover: null },
          tergendala: session.handover
            ? { manifest: session.manifest?.id, handover: session.handover, parsel: senaraiLawatan(session) }
            : tergendala,
        }));
    },

    acknowledgeSummary: () => {
      set({ session: acknowledgeSummaryPure(get().session) });
    },
  };
});
