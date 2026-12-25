/**
 * Gerakan kaki + stamina (Pelan 039).
 *
 * Halaju kaki lancar (tiada brek bergantung kadar frame), dipecahkan dengan
 * `resolveCircle` pada jejari pemain, dan stamina menyusut hanya semasa benar-
 * benar berlari. Kamera menyusul arah hadapan hanya bila bergerak ke depan.
 */
import { useGameStateStore } from "@/store/gamestate";
import { SPRINT_FROM, footTargetSpeed, stepFootVelocity } from "../courier-anim";
import { canSprint, stepStamina } from "../stamina";
import { PLAYER_RADIUS, angleDelta, moveHeading, resolveCircle } from "../world-collision";
import { COLLIDERS } from "./colliders";
import { GROUND_Y, VIEW_FOLLOW, VIEW_FOLLOW_SISI } from "./constants";
import { elakBadan } from "./halang-kenderaan";
import { playerMutable, stopped } from "./state";

/** Hasil satu langkah kaki; jenis ini tidak dieksport kerana hanya digunakan di sini. */
type FootResult = {
  /** Arah hadapan relatif kamera (rad), atau null bila tiada input gerakan. */
  angle: number | null;
  /** Berlari atau tidak — pemacu animasi larian. */
  sprinting: boolean;
  /** Semasa serah terima: kurier menghadap penerima, bukan arah gerakan. */
  facing: boolean;
};

const kenyang = () => {
  const { career } = useGameStateStore.getState();
  return career.kenyang !== undefined && career.day <= career.kenyang;
};

/** Satu langkah gerakan kaki; `dt` sudah diklimkan (maks 0.05). */
export function stepFoot(
  forward: number,
  right: number,
  sprint: boolean,
  held: number,
  paused: boolean,
  /** Semasa serah terima (bukan panel profil): kurier menghadap penerima. */
  facing: boolean,
  dt: number,
  /** Pelan 042: kotak pukal di tangan — jalan perlahan, tiada lari. */
  heavy = false,
): FootResult {
  const s = playerMutable;
  if (paused) {
    playerMutable.vel = stopped;
    playerMutable.footSpeed = 0;
  }
  const running = canSprint(playerMutable.stamina, sprint, held > 0);

  // Arah relatif kepada kamera: D/joystick kanan = kanan skrin.
  const angle = paused ? null : moveHeading(s.viewYaw, forward, right);
  let target = stopped;
  if (angle !== null) {
    const speed = footTargetSpeed(Math.hypot(forward, right), running, held > 0, heavy);
    target = { x: Math.sin(angle) * speed, z: Math.cos(angle) * speed };
    // Kamera menyusul perlahan hanya bila bergerak ke hadapan, supaya A/D berjalan ke sisi tanpa kamera berpusing.
    const susul = Math.max(forward > 0.2 ? forward : 0, running && forward > -0.2 ? VIEW_FOLLOW_SISI : 0);
    if (susul > 0) {
      const d = angleDelta(angle, s.viewYaw);
      s.viewYaw += Math.max(-1, Math.min(1, d)) * VIEW_FOLLOW * susul * dt;
    }
  }
  playerMutable.vel = stepFootVelocity(playerMutable.vel, target, dt);

  const langkah = { x: s.pos.x + s.vel.x * dt, z: s.pos.z + s.vel.z * dt };
  // Semasa dijeda, kedudukan milik gerakan lain (memuat, serah terima). Dinding diperiksa terakhir, jadi kereta tidak
  // boleh menolak pemain menembusinya.
  const solved = resolveCircle(paused ? langkah : elakBadan(s.pos, langkah, dt), PLAYER_RADIUS, COLLIDERS);
  let sprinting = false;
  if (dt > 0) {
    const actualSpeed = Math.hypot(solved.x - s.pos.x, solved.z - s.pos.z) / dt;
    playerMutable.footSpeed = Math.min(actualSpeed, 5.5);
    if (!paused) {
      sprinting = running && Math.hypot(target.x, target.z) >= SPRINT_FROM && actualSpeed >= SPRINT_FROM;
      playerMutable.stamina = stepStamina(playerMutable.stamina, sprinting ? "run" : "rest", dt, kenyang());
    }
  }
  s.pos.set(solved.x, GROUND_Y, solved.z);
  return { angle, sprinting, facing };
}
