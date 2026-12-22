import { useDeliveryStore } from "@/store/delivery";
import { MathUtils, type Object3D, Vector3 } from "three";
import { angleDelta } from "../world-collision";
import { playerMutable as s } from "./state";

export function walkingGesture() {
  let yaw = 0;
  let speed = 0;
  let pitch = 0;
  let roll = 0;
  let gaze = 0;
  let still = 0;
  let pivot = 0;
  let time = 0;
  const look = new Vector3();
  let nodes: ReturnType<typeof joints> | undefined;
  function joints(root: Object3D) {
    const parts = [
      "spine",
      "head",
      "shoulder-1",
      "elbow-1",
      "wrist-1",
      "hip1",
      "knee1",
      "ankle1",
      "hip-1",
      "knee-1",
      "ankle-1",
    ].map((name) => root.getObjectByName(name));
    return { root, parts, base: parts.map((p) => p?.quaternion.clone()) };
  }
  function reset() {
    if (!nodes) return;
    const { parts, base } = nodes;
    for (const [i, p] of parts.entries()) {
      const q = base[i];
      if (q) p?.quaternion.copy(q);
    }
  }
  function watched() {
    const zone = useDeliveryStore.getState().session.nearbyZone;
    return zone ? { x: zone.position.x, z: zone.position.z + (zone.type === "pickup" ? 1 : -1.5) } : s.motor;
  }
  function pose(root: Object3D, heading: number, delta: number) {
    const person = root.userData.watak as { pandang: Vector3 | null } | undefined;
    if (person) {
      // Rupa baharu menggerakkan badannya sendiri; di sini hanya titik yang dipandang.
      const { x, z } = watched();
      const near = Math.hypot(x - s.pos.x, z - s.pos.z);
      person.pandang = near > 0.7 && near < 5 ? look.set(x, 1.35, z) : null;
      return;
    }
    if (root !== nodes?.root) nodes = joints(root);
    const { parts, base } = nodes;
    const [chest, head, arm, elbow, hand] = parts;
    if (!chest || !head || !arm || !elbow || !hand) return;
    for (const [i, p] of parts.entries()) if (p) base[i]?.copy(p.quaternion);
    const dt = MathUtils.clamp(delta, 0.001, 0.15);
    const moving = s.footSpeed > 0.08;
    const session = useDeliveryStore.getState().session;
    still = moving || session.carry?.length || session.handover || s.transition ? 0 : still + dt;
    time += dt;
    const glance = Math.sin(Math.PI * MathUtils.clamp(((still % 7.6) - 5) / 2, 0, 1)) ** 2;
    const turn = angleDelta(heading, yaw) / dt;
    const accel = (s.footSpeed - speed) / dt;
    // Shorten the inside step on a turn and flex the knee when braking.
    pivot = MathUtils.damp(pivot, MathUtils.clamp(turn * 0.19, -1, 1), 12, dt);
    for (const i of [5, 8]) {
      const thigh = parts[i];
      const knee = parts[i + 1];
      const ankle = parts[i + 2];
      if (!thigh || !knee || !ankle) continue;
      const inside = Math.max(0, i === 5 ? pivot : -pivot);
      const flex = inside * (0.12 + 0.08 * Math.sin(time * 14)) + MathUtils.clamp(-accel * 0.004, 0, 0.06);
      thigh.rotation.x -= flex;
      knee.rotation.x += 2 * flex;
      ankle.rotation.x -= flex;
    }
    yaw = heading;
    speed = s.footSpeed;
    pitch = MathUtils.damp(pitch, MathUtils.clamp(accel * 0.01, -0.06, 0.13) + speed * 0.012, 8, dt);
    roll = MathUtils.damp(roll, MathUtils.clamp(-turn * speed * 0.018, -0.14, 0.14), 7, dt);
    const target = watched();
    const dx = target.x - s.pos.x;
    const dz = target.z - s.pos.z;
    const angle = angleDelta(Math.atan2(dx, dz), heading);
    gaze = MathUtils.damp(
      gaze,
      Math.hypot(dx, dz) < 4 && Math.abs(angle) < 1.9 ? MathUtils.clamp(angle, -0.68, 0.68) : 0,
      5,
      dt,
    );
    chest.rotation.x += pitch + 0.018 * Math.sin(time * 2.25) + glance * 0.068;
    chest.rotation.z += roll;
    head.rotation.y += gaze * (1 - glance) - glance * 0.29;
    head.rotation.x += glance * 0.45 - pitch * 0.55;
    arm.rotation.x -= 0.56 * glance;
    arm.rotation.z -= 0.24 * glance;
    elbow.rotation.x -= 1.72 * glance;
    elbow.rotation.y -= 0.74 * glance;
    hand.rotation.z += 1.28 * glance;
  }
  return { reset, pose };
}
