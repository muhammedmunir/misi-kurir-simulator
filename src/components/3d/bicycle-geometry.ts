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
import { type BicycleSet, bicyclePedal, bicycleSetFor } from "./bicycle-motion";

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

function buildMiniBicycle(set: BicycleSet) {
  const crank: Point = [0, set.crank.y, set.crank.z];
  const saddle: Point = [0, set.seat.y - 0.045, set.seat.z];
  const head: Point = [0, set.grip.y - 0.15, set.front - 0.055];
  const bar: Point = [0, set.grip.y, set.grip.z];
  const rack: Point = [0, 2 * set.radius + 0.02, set.rear - 0.08];
  const frame = [
    tube(crank, saddle, 0.039, paint),
    tube(crank, head, 0.039, paint),
    tube(saddle, head, 0.026, paint),
    block([0, set.seat.y - 0.022, set.seat.z], [0.15, 0.044, 0.17], rubber),
    block(rack, [0.29, 0.03, 0.27], steel),
    block([0.046, crank[1], crank[2] - 0.035], [0.036, 0.073, 0.19], rubber),
  ];
  const fork = [tube(head, bar, 0.031, paint)];
  for (const side of [-1, 1]) {
    const rearAxle: Point = [side * 0.055, set.radius, set.rear];
    frame.push(
      tube(rearAxle, crank, 0.023, paint),
      tube(rearAxle, saddle, 0.022, paint),
      tube(rearAxle, [side * 0.105, rack[1], rack[2]], 0.018, steel),
    );
    fork.push(
      tube(head, [side * 0.06, set.radius, set.front], 0.026, paint),
      tube(bar, [side * set.grip.x, bar[1], bar[2]], 0.022, steel),
      block([side * set.grip.x, bar[1], bar[2]], [0.083, 0.048, 0.048], rubber),
    );
  }
  const rim = set.radius - 0.055;
  const alloy = "#bfc8c5";
  const wheel = [
    colored(new TorusGeometry(set.radius - 0.028, 0.028, 8, 24).rotateY(Math.PI / 2).scale(1.28, 1, 1), rubber),
    colored(new TorusGeometry(rim, 0.014, 6, 24).rotateY(Math.PI / 2), alloy),
    tube([-0.053, 0, 0], [0.053, 0, 0], 0.036, steel),
  ];
  for (let i = 0; i < 3; i++) {
    const angle = (i * 2 * Math.PI) / 3;
    wheel.push(tube([0, 0, 0], [0, rim * Math.sin(angle), rim * Math.cos(angle)], 0.019, alloy));
  }
  const pedals = [-1, 1].flatMap((side) => {
    const { x, z } = bicyclePedal(side, 0, set);
    const end: Point = [x, 0, z - crank[2]];
    return [tube([side * 0.05, 0, 0], end, 0.016, steel), block(end, [0.084, 0.025, 0.061], rubber)];
  });
  const crateY = rack[1] + 0.015 + 0.085;
  const crate = [
    block([0, crateY, rack[2]], [0.28, 0.17, 0.24], "#f59e0b"),
    block([0, crateY + 0.086, rack[2]], [0.288, 0.028, 0.248], "#f59e0b"),
    block([0, crateY + 0.005, rack[2] - 0.121], [0.155, 0.061, 0.005], "#1d3a8a"),
    ...[-1, 1].map((side) => block([side * 0.141, crateY + 0.005, rack[2]], [0.005, 0.061, 0.133], "#1d3a8a")),
  ];
  return {
    frame: merge(frame),
    fork: merge(fork.map((part) => part.translate(0, 0, -set.front))),
    wheel: merge(wheel),
    pedals: merge(pedals),
    crate: merge(crate),
  };
}

/**
 * Pilih model Mini tanpa mengubah geometri set penuh (041b §C).
 */
export function buildBicycle(set: BicycleSet) {
  if (set === bicycleSetFor(true)) return buildMiniBicycle(set);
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
