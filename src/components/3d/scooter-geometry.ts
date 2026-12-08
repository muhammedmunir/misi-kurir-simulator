import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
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

function colored(geometry: BufferGeometry, hex: string) {
  const color = new Color(hex);
  const count = geometry.getAttribute("position").count;
  const rgb = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(rgb, i * 3);
  geometry.setAttribute("color", new Float32BufferAttribute(rgb, 3));
  return geometry;
}

function block(p: Point, size: Point, hex: string) {
  return colored(new BoxGeometry(...size).translate(...p), hex);
}

function tube(a: Point, b: Point, r: number, hex: string) {
  const from = new Vector3(...a);
  const to = new Vector3(...b);
  const delta = to.clone().sub(from);
  const geometry = new CylinderGeometry(r, r, delta.length(), 10);
  geometry.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), delta.normalize()));
  return colored(geometry.translate(...from.lerp(to, 0.5).toArray()), hex);
}

/** Roda bulat: tayar torus, rim silinder, dan hub — gaya Kenney seperti basikal. */
function wheel(z: number): BufferGeometry[] {
  const tyre = colored(
    new TorusGeometry(radius - 0.05, 0.05, 8, 20).rotateY(Math.PI / 2).translate(0, axleY, z),
    rubber,
  );
  const rim = colored(
    new CylinderGeometry(radius * 0.62, radius * 0.62, 0.11, 16).rotateZ(Math.PI / 2).translate(0, axleY, z),
    steel,
  );
  const hub = colored(new CylinderGeometry(0.05, 0.05, 0.15, 10).rotateZ(Math.PI / 2).translate(0, axleY, z), steel);
  return [tyre, rim, hub];
}

/** Fender melengkung separuh tayar (separuh torus) di atas roda. */
function fender(z: number, hex: string): BufferGeometry {
  return colored(
    new TorusGeometry(radius + 0.03, 0.035, 6, 16, Math.PI).rotateY(Math.PI / 2).translate(0, axleY, z),
    hex,
  );
}

function combine(parts: BufferGeometry[]) {
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

export function buildScooter(paint: string, petrol: boolean) {
  const gripZ = SCOOTER_GRIP.z - RIDER_STEER_PIVOT_Z;
  const chassis: BufferGeometry[] = [
    ...wheel(rear),
    fender(rear, paint),
    // Pelana lembut: silinder mendatar separuh tenggelam dalam tiang pelana.
    colored(
      new CylinderGeometry(0.044, 0.044, 0.29, 12)
        .rotateZ(Math.PI / 2)
        .translate(0, SCOOTER_SEAT.y - 0.044, SCOOTER_SEAT.z),
      rubber,
    ),
    tube([0, 0.5, SCOOTER_SEAT.z], [0, SCOOTER_SEAT.y - 0.088, SCOOTER_SEAT.z], 0.05, steel),
    // Badan casis bertirus (silinder mendatar) menggantikan kotak tajam.
    colored(new CylinderGeometry(0.16, 0.16, 0.5, 12).rotateX(Math.PI / 2).translate(0, 0.46, -0.32), paint),
    block([0, 0.695, -0.24], [0.19, 0.23, 0.33], steel),
    block([0, 0.55, 0.1], [0.38, 0.06, 0.34], steel),
    // Kotak cream di belakang: silinder mendatar + sfera hujung = tepi bulat.
    colored(new CylinderGeometry(0.15, 0.15, 0.43, 12).rotateZ(Math.PI / 2).translate(0, 0.98, -0.61), cream),
    colored(new SphereGeometry(0.15, 12, 8).scale(1, 1, 1.2).translate(0, 0.98, -0.61), cream),
  ];
  for (const side of [-1, 1]) {
    chassis.push(block([side * SCOOTER_PEG.x, SCOOTER_PEG.y - 0.015, SCOOTER_PEG.z], [0.11, 0.03, 0.1], rubber));
  }
  if (petrol) {
    chassis.push(
      colored(new CylinderGeometry(0.11, 0.11, 0.24, 12).rotateX(Math.PI / 2).translate(0, 0.77, 0.13), paint),
      tube([0.21, 0.26, -0.18], [0.21, 0.34, -0.72], 0.046, steel),
    );
  }
  return {
    chassis: combine(chassis),
    steering: combine([
      ...wheel(front),
      fender(front, paint),
      tube([0, axleY, front], [0, SCOOTER_GRIP.y, gripZ], 0.044, steel),
      tube([-SCOOTER_GRIP.x, SCOOTER_GRIP.y, gripZ], [SCOOTER_GRIP.x, SCOOTER_GRIP.y, gripZ], 0.025, rubber),
      // Panel depan bertirus (silinder tegak) menggantikan kotak tajam.
      colored(new CylinderGeometry(0.13, 0.13, 0.31, 12).translate(0, 0.78, 0.05), paint),
    ]),
  };
}
