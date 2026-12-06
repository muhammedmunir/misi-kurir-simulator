import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Quaternion,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RIDER_STEER_PIVOT_Z } from "./rider-ik";
import { SCOOTER_GRIP, SCOOTER_PEG, SCOOTER_SEAT, VEHICLE_ROOT_Y } from "./scooter-layout";

type Point = [number, number, number];
const rubber = "#252729";
const steel = "#606b69";
const cream = "#cbbd96";
const radius = 0.3;
const axleY = radius - VEHICLE_ROOT_Y;
const rear = -0.59;
const front = 0.22;

function block(p: Point, size: Point) {
  return new BoxGeometry(...size).translate(...p);
}

function tube(a: Point, b: Point, r: number) {
  const from = new Vector3(...a);
  const to = new Vector3(...b);
  const delta = to.clone().sub(from);
  return new CylinderGeometry(r, r, delta.length(), 8)
    .applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), delta.normalize()))
    .translate(...from.lerp(to, 0.5).toArray());
}

function wheel(z: number): [BufferGeometry, string][] {
  return [
    [new CylinderGeometry(radius, radius, 0.13, 16).rotateZ(Math.PI / 2).translate(0, axleY, z), rubber],
    [new CylinderGeometry(radius * 0.62, radius * 0.62, 0.142, 12).rotateZ(Math.PI / 2).translate(0, axleY, z), steel],
  ];
}

function combine(parts: [BufferGeometry, string][]) {
  const sources = parts.map(([geometry, hex]) => {
    const color = new Color(hex);
    const count = geometry.getAttribute("position").count;
    const rgb = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(rgb, i * 3);
    geometry.setAttribute("color", new Float32BufferAttribute(rgb, 3));
    return geometry;
  });
  const merged = mergeGeometries(sources);
  for (const source of sources) source.dispose();
  return merged;
}

export function buildScooter(paint: string, petrol: boolean) {
  const gripZ = SCOOTER_GRIP.z - RIDER_STEER_PIVOT_Z;
  const chassis: [BufferGeometry, string][] = [
    ...wheel(rear),
    [block([0, SCOOTER_SEAT.y - 0.044, SCOOTER_SEAT.z], [0.29, 0.088, 0.32]), rubber],
    [block([0, 0.46, -0.32], [0.25, 0.34, 0.55]), paint],
    [block([0, 0.695, -0.24], [0.19, 0.23, 0.33]), steel],
    [block([0, 0.55, 0.1], [0.38, 0.06, 0.34]), steel],
    [block([0, 0.98, -0.61], [0.43, 0.3, 0.36]), cream],
  ];
  for (const side of [-1, 1]) {
    chassis.push([block([side * SCOOTER_PEG.x, SCOOTER_PEG.y - 0.015, SCOOTER_PEG.z], [0.11, 0.03, 0.1]), rubber]);
  }
  if (petrol) {
    chassis.push(
      [block([0, 0.77, 0.13], [0.22, 0.17, 0.26]), paint],
      [tube([0.21, 0.26, -0.18], [0.21, 0.34, -0.72], 0.046), steel],
    );
  }
  return {
    chassis: combine(chassis),
    steering: combine([
      ...wheel(front),
      [tube([0, axleY, front], [0, SCOOTER_GRIP.y, gripZ], 0.044), steel],
      [tube([-SCOOTER_GRIP.x, SCOOTER_GRIP.y, gripZ], [SCOOTER_GRIP.x, SCOOTER_GRIP.y, gripZ], 0.025), rubber],
      [block([0, 0.78, 0.05], [0.26, 0.31, 0.16]), paint],
    ]),
  };
}
