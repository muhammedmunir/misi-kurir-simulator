import { useFuelStation } from "@/vehicles/fuel-stations";
import { canMount } from "@/vehicles/motor-state";
import { MathUtils } from "three";
/**
 * Keadaan dunia untuk simpan/muat (Pelan 039).
 *
 * `WorldState` ialah sebarang yang disimpan dalam simpanan pemain: kedudukan,
 * sama ada berjalan kaki, dan kedudukan motor. `playerState` ialah permukaan
 * baca-sahaja yang digunakan kamera, HUD dan kawalan sentuh.
 */
import { ROAD_WIDTH, WORLD_RING } from "../road-tiles";
import { GROUND_Y, MOTOR_START, MOTOR_Y } from "./constants";
import { clearSprintInput } from "./input";
import { FULL_STAMINA, playerMutable, stopped } from "./state";

export interface WorldState {
  pos: { x: number; z: number };
  onFoot: boolean;
  motor: { x: number; z: number; heading: number };
}

/** Parkir kenderaan aktif di gudang: kedudukan asal, tanpa stereng atau condong. */
export function parkActiveAtWarehouse(): void {
  Object.assign(playerMutable.motor, MOTOR_START, { heading: 0, speed: 0 });
  playerMutable.motorSteer = 0;
  playerMutable.motorLean = 0;
}

export function getWorldState(): WorldState {
  const s = playerMutable;
  return {
    pos: { x: s.pos.x, z: s.pos.z },
    onFoot: s.onFoot,
    motor: { x: s.motor.x, z: s.motor.z, heading: s.motor.heading },
  };
}

export function restoreWorld(w: WorldState): void {
  const s = playerMutable;
  s.miniPickupStarted = Number.NEGATIVE_INFINITY;
  useFuelStation.setState({ station: null });
  s.vehicleMetres = 0;
  s.transition = null;
  s.onFoot = w.onFoot;
  const edge = WORLD_RING + ROAD_WIDTH / 2;
  const inside = (value: number) => MathUtils.clamp(value, -edge, edge);
  s.motor.x = inside(w.motor.x);
  s.motor.z = inside(w.motor.z);
  s.motor.heading = w.motor.heading;
  s.motor.speed = 0;
  s.motorSteer = 0;
  s.motorLean = 0;
  s.viewYaw = w.motor.heading;
  s.vel = stopped;
  s.footSpeed = 0;
  s.stamina = FULL_STAMINA;
  clearSprintInput();
  s.pos.set(inside(w.pos.x), s.onFoot ? GROUND_Y : MOTOR_Y, inside(w.pos.z));
}

// Exposed for camera, HUD and touch controls
export const playerState = {
  getPosition: () => playerMutable.pos,
  /** Arah pandangan kamera: viewYaw semasa berjalan, arah motor semasa memandu. */
  getHeading: () => {
    const s = playerMutable;
    return s.transition ? s.transitionHeading : s.onFoot ? s.viewYaw : s.motor.heading;
  },
  getSpeed: () => playerMutable.motor.speed,
  /** Condongan semasa (rad); 0 untuk kereta (Pelan 041). */
  getLean: () => playerMutable.motorLean,
  getStamina: () => playerMutable.stamina,
  getThrottle: () => playerMutable.lastThrottle,
  isOnFoot: () => playerMutable.onFoot,
  motorTransition: () => playerMutable.transition?.kind ?? null,
  getCameraPosition: () => (playerMutable.transition ? playerMutable.transitionPosition : playerMutable.pos),
  getCameraSeatBlend: () => (playerMutable.transition ? playerMutable.seatBlend : Number(!playerMutable.onFoot)),
  isNearMotor: () => playerMutable.onFoot && canMount(playerMutable.pos, playerMutable.motor),
};
