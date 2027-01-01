import { bolehPulang } from "@/delivery/tamat-hari";
import { deliverableAt, isInDock, palletsAt } from "@/lib/delivery-system";
import type { DeliverySession } from "@/types/delivery";
import { canDismount } from "@/vehicles/motor-state";
import { sebut } from "@/vehicles/sebutan";
import { TEKS_TUTUP, menerima } from "@/world/waktu-kerja";

export interface ButtonInfo {
  label: string;
  enabled: boolean;
  /** Rider must be on foot to use this button. */
  needsOnFoot?: boolean;
}

/** Keadaan yang patut diberitahu walaupun tindakan belum boleh dibuat. Label mati yang lain tidak dipaparkan. */
export const PERLU_DIBACA: ReadonlySet<string> = new Set([
  "AMBIL DI MOTOR",
  TEKS_TUTUP,
  "Berhenti di dok",
  "Naik lori untuk punggah palet",
]);

/**
 * Delivery part of the action button. Mirrors `interact()` in delivery-system:
 * no zone → nothing to do; cooldown only matters while standing in a zone.
 */
export function getInteractButtonInfo(
  session: DeliverySession,
  now: number,
  rider?: {
    onFoot: boolean;
    vehicle?: MotorContext["vehicle"];
    dock: { x: number; z: number; speed: number; heading?: number };
    /** Parsel pulangan yang masih dalam kenderaan, dan sama ada ia sedang ditawarkan di sana. */
    belumAngkut?: number;
    tawarAngkat?: boolean;
  },
  minit?: number,
): ButtonInfo {
  const zone = session.nearbyZone;
  if (!zone) return { label: "Tiada zon", enabled: false };

  if (now < session.cooldownUntil) return { label: "Tunggu...", enabled: false };

  if (zone.type === "pickup") {
    if (rider?.belumAngkut)
      return rider.tawarAngkat
        ? { label: "AMBIL DI MOTOR", enabled: false }
        : { label: "PULANGKAN PARSEL", enabled: true };
    if (session.phase === "returning") {
      const hasFailed = session.cargo.some((p) => p.status === "failed");
      if (hasFailed) return { label: "PULANGKAN PARSEL", enabled: true };
      return { label: "TUTUP MANIFEST", enabled: true };
    }
    if (bolehPulang(session, minit, rider?.vehicle)) return { label: "PULANGKAN PARSEL", enabled: true };
    if (session.phase === "delivering") return { label: "Hantar dulu", enabled: false };
    if (session.phase === "complete") return { label: "Tunggu...", enabled: false };
    return { label: "BUKA GUDANG", enabled: true };
  }

  if (palletsAt(session, zone).length > 0) {
    if (rider?.vehicle === "lori" && !rider.onFoot) {
      if (isInDock(zone, rider.dock) && Math.abs(rider.dock.speed) < 0.5) {
        return { label: "PUNGGAH PALET", enabled: true };
      }
      return { label: "Berhenti di dok", enabled: false };
    }
    return { label: "Naik lori untuk punggah palet", enabled: false };
  }

  const deliverable = deliverableAt(session, zone);
  if (deliverable) {
    if (!(session.carry ?? []).includes(deliverable.id))
      return { label: deliverable.makanan || menerima(zone.id, minit) ? "AMBIL DI MOTOR" : TEKS_TUTUP, enabled: false };
    return { label: "SERAH PARSEL", enabled: true, needsOnFoot: true };
  }
  if (session.phase === "delivering") return { label: "Bukan sini", enabled: false };
  return { label: "Tiada parsel", enabled: false };
}

export interface MotorContext {
  onFoot: boolean;
  nearMotor: boolean;
  atPump?: boolean;
  /** Label tempat yang boleh dimasuki di sini: rumah, bengkel atau gerai. */
  atTempat?: string;
  atCharger?: "cas" | "tukar";
  vehicle?: "basikal" | "motor" | "kereta" | "van" | "lori";
  /** Motor speed (units/s); dismounting needs canDismount(speed). */
  speed: number;
  /** Kurier memegang barang (mesti diletak dalam motor sebelum menunggang). */
  carrying?: boolean;
  /** Ada parsel dalam motor untuk alamat berdekatan. */
  canTake?: boolean;
  /** Parsel pulangan diangkat bersama yang sudah di tangan, sebelum ditawarkan untuk disimpan semula. */
  ambilPulangan?: boolean;
}

/** Kereta/van guna MASUK (pelan 041 D4, 042); motor/basikal kekal NAIK (kontrak 013/037/005). */
export function labelNaik(jenis: MotorContext["vehicle"] = "motor"): string {
  const nama = sebut(jenis).toUpperCase();
  return jenis === "kereta" || jenis === "van" || jenis === "lori" ? `MASUK ${nama}` : `NAIK ${nama}`;
}

/**
 * Full action button = what one tap (or the E key) will do.
 * Same priority as PlayerController.performInteract(): a delivery action wins,
 * a cooldown blocks everything, otherwise fall back to mounting/dismounting.
 */
export function getActionButton(delivery: ButtonInfo, motor: MotorContext): ButtonInfo {
  const vehicle = sebut(motor.vehicle ?? "motor").toUpperCase();
  const isCar = motor.vehicle === "kereta" || motor.vehicle === "van" || motor.vehicle === "lori";
  const dismountLabel = isCar ? `KELUAR ${vehicle}` : `TURUN ${vehicle}`;
  // Needs on foot but rider is on motor → suggest dismount instead of delivery action
  if (delivery.needsOnFoot && !motor.onFoot) {
    return canDismount(motor.speed)
      ? { label: dismountLabel, enabled: true }
      : { label: "BERHENTI DULU", enabled: false };
  }
  if (delivery.enabled) return delivery;
  if (delivery.label === "Tunggu..." || delivery.label === "Berhenti di dok") return delivery;
  if (!motor.onFoot) {
    return canDismount(motor.speed)
      ? { label: dismountLabel, enabled: true }
      : { label: "BERHENTI DULU", enabled: false };
  }
  if (motor.nearMotor) {
    if (motor.ambilPulangan) return { label: "AMBIL PARSEL", enabled: true };
    if (motor.carrying) return { label: "LETAK DALAM MOTOR", enabled: true };
    if (motor.canTake) return { label: "AMBIL PARSEL", enabled: true };
  }
  if (motor.atCharger) return { label: motor.atCharger === "cas" ? "CAS BATERI" : "TUKAR BATERI", enabled: true };
  if (motor.atPump) return { label: "ISI MINYAK / CAS", enabled: true };
  if (motor.nearMotor) return { label: labelNaik(motor.vehicle), enabled: true };
  if (motor.atTempat && !motor.carrying) return { label: motor.atTempat, enabled: true };
  return delivery;
}
