/**
 * Interaksi satu butang (Pelan 039).
 *
 * Satu tekanan (kekunci E atau butang sentuh) membuat satu keputusan: serahan
 * dahulu; jika keputusan itu tidak menelan tekanan, barulah naik/turun motor.
 * Modul ini juga membaca label butang untuk HUD dan konteks kenderaan semasa.
 */
import { inHand, takeableFromMotor } from "@/delivery/carry";
import { interactBlocksMotorSwap } from "@/lib/delivery-system";
import { type ButtonInfo, getActionButton, getInteractButtonInfo } from "@/lib/interact-button";
import { useOnlineWorld } from "@/lib/online-world";
import { isProfileOpen } from "@/lib/profile-panel";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { useCharging } from "@/vehicles/charge-session";
import { chargeStationAt } from "@/vehicles/charge-stations";
import { pumpFor, useFuelStation } from "@/vehicles/fuel-stations";
import { activeVehicleOf } from "@/vehicles/garage";
import { canMount } from "@/vehicles/motor-state";
import { useCharacterSet } from "../character-style";
import { muatan, mulaMuatan } from "./muatan";
import { playerMutable } from "./state";
import { toggleMotor } from "./transition";
import { flushVehicleDistance } from "./vehicle";

/** Konteks kenderaan untuk butang tindakan (sama keutamaan dengan performInteract). */
function vehicleLabel(): "basikal" | "motor" | "kereta" | "van" | "lori" {
  const model = modelOf(useGameStateStore.getState().activeVehicleId);
  if (model?.kind === "kereta") return "kereta";
  if (model?.kind === "van" || model?.kind === "lori") return model.kind;
  return model?.energy === "manusia" ? "basikal" : "motor";
}

/** Interaksi dilumpuhkan: peralihan, panel, stesen minyak, atau sesi terbuka. */
function interactPaused(): boolean {
  const { session, handoverPreview } = useDeliveryStore.getState();
  return !!(
    playerMutable.transition ||
    muatan.aktif ||
    isProfileOpen() ||
    useFuelStation.getState().station ||
    useCharging.getState().station ||
    handoverPreview ||
    session.panelOpen ||
    session.handover ||
    session.summary
  );
}

/** Pam yang boleh digunakan pemain yang sedang berjalan kaki, jika ada. */
function availablePump() {
  if (!playerMutable.onFoot) return undefined;
  const { vehicles, activeVehicleId } = useGameStateStore.getState();
  const vehicle = activeVehicleOf(vehicles, activeVehicleId);
  const model = modelOf(activeVehicleId);
  if (!vehicle || !model) return undefined;
  return pumpFor(playerMutable.pos, {
    full: vehicle.fuel >= vehicle.specs.fuelCapacity,
    human: model.energy === "manusia",
    electric: model.energy === "elektrik",
  });
}

function availableCharger() {
  if (!playerMutable.onFoot || !canMount(playerMutable.pos, playerMutable.motor)) return undefined;
  const { vehicles, activeVehicleId } = useGameStateStore.getState();
  const vehicle = activeVehicleOf(vehicles, activeVehicleId);
  if (modelOf(activeVehicleId)?.energy !== "elektrik" || !vehicle || vehicle.fuel >= vehicle.specs.fuelCapacity)
    return undefined;
  return chargeStationAt(playerMutable.motor);
}

const minitDunia = () => useGameStateStore.getState().worldMinutes;

/** Keadaan butang tindakan untuk HUD: label dan sama ada butang boleh ditekan. */
export function readActionButton(): ButtonInfo {
  if (interactPaused()) return { label: "Tunggu...", enabled: false };
  const session = useDeliveryStore.getState().session;
  return getActionButton(
    getInteractButtonInfo(
      session,
      Date.now(),
      {
        onFoot: playerMutable.onFoot,
        vehicle: vehicleLabel(),
        dock: playerMutable.motor,
      },
      minitDunia(),
    ),
    {
      onFoot: playerMutable.onFoot,
      nearMotor: playerMutable.onFoot && canMount(playerMutable.pos, playerMutable.motor),
      atPump: !useOnlineWorld.getState().active && !!availablePump(),
      atCharger: useOnlineWorld.getState().active ? undefined : availableCharger()?.kind,
      vehicle: vehicleLabel(),
      speed: playerMutable.motor.speed,
      carrying: inHand(session).length > 0,
      canTake: takeableFromMotor(session, playerMutable.motor, minitDunia()) !== null,
    },
  );
}

/**
 * One interaction (E key or touch action button): delivery first; if the
 * delivery result does not consume the press, mount/dismount the motor.
 */
export function performInteract(): void {
  if (interactPaused()) return;
  const now = Date.now();
  const { result } = useDeliveryStore.getState().interact(now, {
    onFoot: playerMutable.onFoot,
    vehicle: vehicleLabel(),
    dock: playerMutable.motor,
  });
  if (interactBlocksMotorSwap(result?.action ?? null)) return;
  const store = useDeliveryStore.getState();
  if (playerMutable.onFoot && canMount(playerMutable.pos, playerMutable.motor)) {
    // Di sebelah motor: letak barang dahulu, kemudian ambil parsel, barulah naik.
    if (inHand(store.session).length > 0) {
      mulaMuatan("masuk", inHand(store.session).length);
      store.stowCarry(now);
      return;
    }
    if (takeableFromMotor(store.session, playerMutable.motor, minitDunia())) {
      store.takeFromMotor({ x: playerMutable.motor.x, z: playerMutable.motor.z }, now);
      const taken = inHand(useDeliveryStore.getState().session).length;
      if (!mulaMuatan("keluar", taken) && ["mini", "realistik"].includes(useCharacterSet.getState().id))
        playerMutable.miniPickupStarted = performance.now();
      return;
    }
  }
  if (useOnlineWorld.getState().active) {
    toggleMotor();
    return;
  }
  const charger = availableCharger();
  if (charger) {
    flushVehicleDistance();
    useCharging.setState({ station: charger, charging: false, spent: false });
    return;
  }
  const station = availablePump();
  if (station) {
    flushVehicleDistance();
    useFuelStation.setState({ station });
    return;
  }
  toggleMotor();
}
