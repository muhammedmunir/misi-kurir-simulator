import { Vector3 } from "three";
import { trafficCarSize } from "./car-models";

// Paksi +Z menghala ke hadapan, sebelah kanan pemandu ialah -X.
export function cabin(model: string) {
  const { d, h, w } = trafficCarSize(model);
  const truck = model === "car-kit/delivery-flat";
  const front = d / 2 - (truck ? 0.27 : model === "car-kit/delivery" ? 0.565 : 1.03);
  const hip = truck ? 1.12 : h > 1.6 ? 0.78 : 0.448;
  return {
    front,
    hip,
    edge: w / 2,
    belt: truck ? 1.29 : h > 1.6 ? 0.95 : 0.834,
    seatZ: front - 0.88,
    x: -0.396,
    wheelY: hip + 0.445,
    wheelZ: front - 0.43,
  };
}
export type Cabin = ReturnType<typeof cabin>;
export function steeringAngle(steer: number) {
  return -Math.tanh(steer * 2.25) * 0.91;
}

export function drivingTargets(c: Cabin, steer: number) {
  // Tangan menggelongsor di atas rim semasa kunci penuh.
  const angle = steeringAngle(steer);
  const hand = (side: number) => {
    const a = (side === 1 ? 0.24 : Math.PI - 0.24) + angle;
    const rise = 0.167 * Math.sin(a);
    return new Vector3(c.x + 0.167 * Math.cos(a), c.wheelY + rise * Math.cos(0.49), c.wheelZ + rise * Math.sin(0.49));
  };
  const ankle = (side: number) => new Vector3(c.x + side * 0.12, Math.max(0.285, c.hip - 0.35), c.front - 0.315);
  return { leftHand: hand(1), rightHand: hand(-1), leftFoot: ankle(1), rightFoot: ankle(-1) };
}
