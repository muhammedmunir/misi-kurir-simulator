import { isProfileOpen } from "@/lib/profile-panel";
/**
 * Input pemain: papan kekunci + joystick sentuh (Pelan 039).
 *
 * `keysDown` ialah set kod kekunci yang sedang ditahan; `readInput`
 * menggabungkannya dengan `touchInput` menjadi satu pasangan (hadapan, kanan)
 * untuk consumed oleh `foot.ts` dan `vehicle.ts`.
 */
import { touchInput } from "@/lib/touch";
import { useDeliveryStore } from "@/store/delivery";
import { stopCharging, useCharging } from "@/vehicles/charge-session";
import { useFuelStation } from "@/vehicles/fuel-stations";
import { bolehTukarPandangan, tukarPandangan } from "./kamera-penunggang";
import { keKenderaan } from "./ke-kenderaan";
import { playerMutable } from "./state";

const keysDown = new Set<string>();

/** Buang input pecut: kekunci dilepas, panel terbuka, atau tab disembunyikan. */
export function clearSprintInput(): void {
  keysDown.delete("ShiftLeft");
  keysDown.delete("ShiftRight");
  touchInput.sprint = false;
}

/** Pelayar tidak menghantar keyup kepada tetingkap yang hilang fokus, jadi semua kekunci dianggap dilepaskan. */
function lepasSemua(): void {
  keysDown.clear();
  clearSprintInput();
}

/** Pasang pendengar papan kekunci; pulangkan fungsi nyahpasang. */
export function bindKeyboard(): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
      const { session, handoverPreview } = useDeliveryStore.getState();
      if (
        e.repeat ||
        !playerMutable.onFoot ||
        playerMutable.transition ||
        document.hidden ||
        isProfileOpen() ||
        useFuelStation.getState().station ||
        useCharging.getState().station ||
        session.panelOpen ||
        session.handover ||
        handoverPreview
      )
        return;
    }
    if (e.code === "KeyV" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && bolehTukarPandangan())
      tukarPandangan();
    if (e.code === "KeyF" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) keKenderaan();
    keysDown.add(e.code);
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keysDown.delete(e.code);
  };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", lepasSemua);
  document.addEventListener("visibilitychange", lepasSemua);
  return () => {
    lepasSemua();
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", lepasSemua);
    document.removeEventListener("visibilitychange", lepasSemua);
  };
}

/** Pasang kekunci E untuk interaksi satu kali (auto-repeat diabaikan). */
export function bindInteractKey(handler: () => void): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === "Escape" && useCharging.getState().station) {
      e.preventDefault();
      stopCharging(true);
      return;
    }
    // Ignore auto-repeat
    if (e.code !== "KeyE" || e.repeat) return;
    e.preventDefault();
    handler();
  };
  window.addEventListener("keydown", onKeyDown);
  return () => window.removeEventListener("keydown", onKeyDown);
}

export interface PlayerInput {
  forward: number;
  right: number;
  sprint: boolean;
  brake: boolean;
  /** Kawalan sentuh sedang dipakai; `bantuPandu` membantu memandu. */
  sentuh?: boolean;
  santai?: boolean;
}

/**
 * Input bingkai ini: papan kekunci, ditimpa joystick sentuh bila aktif.
 * Panel profil atau stesen minyak terbuka = input dihentikan sepenuhnya.
 */
export function readInput(): PlayerInput {
  let forward = 0;
  let right = 0;
  if (keysDown.has("KeyW") || keysDown.has("ArrowUp")) forward += 1;
  if (keysDown.has("KeyS") || keysDown.has("ArrowDown")) forward -= 1;
  if (keysDown.has("KeyD") || keysDown.has("ArrowRight")) right += 1;
  if (keysDown.has("KeyA") || keysDown.has("ArrowLeft")) right -= 1;

  const ti = touchInput;
  if (ti.joystick.active) {
    forward = ti.joystick.forward;
    right = ti.joystick.right;
  }
  return {
    forward,
    right,
    sprint: keysDown.has("ShiftLeft") || keysDown.has("ShiftRight") || ti.sprint,
    brake: ti.brake,
    ...(ti.joystick.active && { sentuh: true, santai: ti.joystick.santai }),
  };
}

/** Panel terbuka: kosongkan semua input dan hentikan setiap gerakan. */
export function freezeInput(): void {
  lepasSemua();
  touchInput.joystick.forward = 0;
  touchInput.joystick.right = 0;
  touchInput.joystick.active = false;
  touchInput.brake = false;
}
