import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Quaternion,
  TorusGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type BicycleSet, bicyclePedal } from "./bicycle-motion";

type Point = [number, number, number];
const steel = "#606b69";
const rubber = "#252729";
const paint = "#17816d";

function colored(geometry: BufferGeometry, hex: string) {
  const color = new Color(hex);
  const count = geometry.getAttribute("position").count;
  const rgb = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(rgb, i * 3);
  geometry.setAttribute("color", new Float32BufferAttribute(rgb, 3));
  return geometry;
}

function tube(from: Point, to: Point, radius: number, color: string) {
  const a = new Vector3(...from);
  const b = new Vector3(...to);
  const direction = b.clone().sub(a);
  const geometry = new CylinderGeometry(radius, radius, direction.length(), 6);
  const rotation = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize());
  geometry.applyQuaternion(rotation);
  return colored(geometry.translate(...a.lerp(b, 0.5).toArray()), color);
}

function block(p: Point, size: Point, color: string) {
  return colored(new BoxGeometry(...size).translate(...p), color);
}

function merge(parts: BufferGeometry[]) {
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return geometry;
}

/**
 * Bina geometri basikal untuk satu set (Pelan 041b §C, geometri Mini semula 041d).
 *
 * Set penuh: semua titik ialah titik reka bentuk penuh × `set.scale` (skala 1).
 * Set Mini (Pelan 041d): titik eksplisit set itu sendiri — roda lebih besar
 * daripada skala seragam lama tetapi pelana/engkol/pemegang lebih rendah — jadi
 * `set.scale` hanya menentukur ketebalan tiub dan blok pedal, bukan kedudukan.
 */
export function buildBicycle(set: BicycleSet) {
  const s = set.scale;
  const crank: Point = [0, set.crank.y, set.crank.z];
  const seat: Point = [0, set.seat.y - 0.045 * s, set.seat.z];
  const rear: Point = [0, set.radius, set.rear];
  const head: Point = [0, 0.79 * s, 0.38 * s];
  const grip: Point = [0, set.grip.y, set.grip.z];
  const frame = [
    tube(crank, seat, 0.024 * s, paint),
    tube(head, crank, 0.026 * s, paint),
    tube(seat, head, 0.019 * s, paint),
    block([0, set.seat.y - 0.022 * s, set.seat.z], [0.16 * s, 0.044 * s, 0.25 * s], rubber),
    block([0, 0.69 * s, -0.57 * s], [0.32 * s, 0.026 * s, 0.38 * s], steel),
  ];
  const fork = [tube(head, grip, 0.019 * s, steel)];
  for (const side of [-1, 1]) {
    frame.push(tube(rear, seat, 0.012 * s, paint), tube(rear, crank, 0.013 * s, paint));
    frame.push(tube([side * 0.13 * s, 0.68 * s, -0.69 * s], rear, 0.012 * s, steel));
    fork.push(tube(head, [side * 0.046 * s, set.radius, set.front], 0.018 * s, paint));
    fork.push(tube(grip, [side * set.grip.x, grip[1], grip[2]], 0.014 * s, steel));
    fork.push(tube([side * 0.19 * s, grip[1], grip[2]], [side * 0.29 * s, grip[1], grip[2]], 0.022 * s, rubber));
  }
  const wheel = [
    colored(new TorusGeometry(set.radius - 0.026 * s, 0.026 * s, 6, 24).rotateY(Math.PI / 2), rubber),
    colored(new TorusGeometry(set.radius - 0.051 * s, 0.009 * s, 5, 24).rotateY(Math.PI / 2), steel),
    tube([-0.046 * s, 0, 0], [0.046 * s, 0, 0], 0.026 * s, steel),
  ];
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6;
    const r = set.radius - 0.051 * s;
    wheel.push(
      tube([i % 2 ? 0.021 * s : -0.021 * s, 0, 0], [0, r * Math.sin(angle), r * Math.cos(angle)], 0.003 * s, steel),
    );
  }
  const pedals = [-1, 1].flatMap((side) => {
    const { x, y, z } = bicyclePedal(side, 0, set);
    const end: Point = [x, y - crank[1], z - crank[2]];
    return [tube([side * 0.09 * s, 0, 0], end, 0.012 * s, steel), block(end, [0.11 * s, 0.022 * s, 0.065 * s], rubber)];
  });
  return {
    frame: merge(frame),
    fork: merge(fork.map((p) => p.translate(0, 0, -set.front))),
    wheel: merge(wheel),
    pedals: merge(pedals),
  };
}
