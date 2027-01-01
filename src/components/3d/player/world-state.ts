import { kosongkanGaya } from "@/gaya/gaya";
import { useTempat } from "@/malam/tempat";
import { useCharging } from "@/vehicles/charge-session";
import { useFuelStation } from "@/vehicles/fuel-stations";
import type { MotorState } from "@/vehicles/motor-state";
import { isIndustrialPosition } from "@/world/industrial";
import { MathUtils } from "three";
/**
 * Keadaan dunia untuk simpan/muat (Pelan 039).
 *
 * `WorldState` ialah sebarang yang disimpan dalam simpanan pemain: kedudukan,
 * sama ada berjalan kaki, dan kedudukan motor. `playerState` ialah permukaan
 * baca-sahaja yang digunakan kamera, HUD dan kawalan sentuh.
 */
import { MOTOR_TRANSITION_S } from "../motor-transition";
import { ROAD_WIDTH, WORLD_RING } from "../road-tiles";
import { GROUND_Y, MOTOR_Y } from "./constants";
import { dekatKenderaan } from "./dekat-kenderaan";
import { clearSprintInput } from "./input";
import { petakGudang } from "./petak-gudang";
import { FULL_STAMINA, playerMutable, stopped } from "./state";

export interface WorldState {
  pos: { x: number; z: number };
  onFoot: boolean;
  motor: { x: number; z: number; heading: number };
  /** Arah kamera semasa berjalan; tanpanya sama dengan arah kenderaan. */
  pandang?: number;
}

/** Letak kenderaan di petaknya di hadapan gudang, tanpa stereng atau condong. */
export function parkActiveAtWarehouse(id: string): void {
  const { x, z, heading } = petakGudang(id);
  Object.assign(playerMutable.motor, { x, z, heading, speed: 0 });
  playerMutable.motorSteer = 0;
  playerMutable.motorLean = 0;
}

export function getWorldState(): WorldState {
  const s = playerMutable;
  return {
    pos: { x: s.pos.x, z: s.pos.z },
    onFoot: s.onFoot,
    motor: { x: s.motor.x, z: s.motor.z, heading: s.motor.heading },
    ...(s.onFoot && { pandang: s.viewYaw }),
  };
}

/** `kekalTujuan`: permainan yang sama diteruskan, jadi tempat yang dituju dan kiriman yang diterima tidak dilupakan. */
export function restoreWorld(w: WorldState, kekalTujuan = false): void {
  const s = playerMutable;
  s.miniPickupStarted = Number.NEGATIVE_INFINITY;
  useFuelStation.setState({ station: null });
  useTempat.setState(kekalTujuan ? { buka: null } : { buka: null, tuju: null, kiriman: null, pesanan: null });
  useCharging.setState({ station: null, charging: false, spent: false, ditolak: null });
  kosongkanGaya();
  s.vehicleMetres = 0;
  s.transition = null;
  s.jatuh = s.goyang = null;
  s.rebah = 0;
  s.tolak = null;
  s.mintaBantuan = false;
  s.onFoot = w.onFoot;
  const edge = WORLD_RING + ROAD_WIDTH / 2;
  const inside = (value: number) => MathUtils.clamp(value, -edge, edge);
  const motorInside = isIndustrialPosition(w.motor);
  s.motor.x = motorInside ? w.motor.x : inside(w.motor.x);
  s.motor.z = motorInside ? w.motor.z : inside(w.motor.z);
  s.motor.heading = w.motor.heading;
  s.motor.speed = 0;
  s.motorSteer = 0;
  s.motorLean = 0;
  // Simpanan datang dari storan peranti, jadi arah yang rosak diabaikan.
  s.viewYaw = Number.isFinite(w.pandang) ? (w.pandang as number) : w.motor.heading;
  s.vel = stopped;
  s.footSpeed = 0;
  s.stamina = FULL_STAMINA;
  clearSprintInput();
  const playerInside = isIndustrialPosition(w.pos);
  s.pos.set(
    playerInside ? w.pos.x : inside(w.pos.x),
    s.onFoot ? GROUND_Y : MOTOR_Y,
    playerInside ? w.pos.z : inside(w.pos.z),
  );
}

// Exposed for camera, HUD and touch controls
export const playerState = {
  getPosition: () => playerMutable.pos,
  /** Arah pandangan kamera: viewYaw semasa berjalan, arah motor semasa memandu. */
  getHeading: () => {
    const s = playerMutable;
    return s.transition ? s.transitionHeading : s.onFoot ? s.viewYaw : s.motor.heading;
  },
  /** Tempat kenderaan aktif berada, sama ada ditunggang atau ditinggalkan. */
  getMotor: (): Readonly<MotorState> => playerMutable.motor,
  getSpeed: () => playerMutable.motor.speed,
  /** Stereng semasa (-1…1); roda depan kereta belok ikut nilai ini (Pelan 041c). */
  getSteer: () => playerMutable.motorSteer,
  /** Condongan semasa (rad); 0 untuk kereta (Pelan 041). */
  getLean: () => playerMutable.motorLean,
  getStamina: () => playerMutable.stamina,
  getThrottle: () => playerMutable.lastThrottle,
  isOnFoot: () => playerMutable.onFoot,
  motorTransition: () => playerMutable.transition?.kind ?? null,
  /**
   * Masa peralihan dalam detik simulasi: `{ elapsed, approachTime, duration }`,
   * atau `null` tiada peralihan. `approachTime` ialah tempoh kamera menyusul ke
   * sisi kenderaan semasa naik (0 semasa turun); `duration` ialah tempoh animasi
   * duduk/berdiri selepas approach. Jumlah `approachTime + duration` ialah tempoh
   * penuh peralihan.
   *
   * Diminta oleh ujian e2e: pada mesin perlahan kadar frame boleh ~3 FPS, jadi
   * ujian perlu mengukur kadar dalam masa simulasi, bukan masa pelayar.
   */
  getTransitionTiming: () => {
    const t = playerMutable.transition;
    if (!t) return null;
    const approachTime = "approachTime" in t ? t.approachTime : 0;
    const duration = t.duration ?? MOTOR_TRANSITION_S[t.kind === "mounting" ? "mount" : "dismount"];
    return { elapsed: t.elapsed, approachTime, duration };
  },
  getCameraPosition: () => (playerMutable.transition ? playerMutable.transitionPosition : playerMutable.pos),
  getCameraSeatBlend: () => (playerMutable.transition ? playerMutable.seatBlend : Number(!playerMutable.onFoot)),
  isNearMotor: () => playerMutable.onFoot && dekatKenderaan(),
};
