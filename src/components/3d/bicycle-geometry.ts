import { TorusGeometry } from "three";
import { type BicycleSet, bicyclePedal, bicycleSetFor } from "./bicycle-motion";
import { CERMIN_BASIKAL, METER_BASIKAL, buatCermin, perumahMeter } from "./kelengkapan-ringan";
import { type Point, block, cargo, chrome, colored, lens, merge, shell, tail, trim, tube, tyre } from "./vehicle-parts";

const paint = "#157661";

export function buildBicycle(set: BicycleSet) {
  const mini = set === bicycleSetFor(true);
  const { radius: r, rear, front, seat, grip, scale: s } = set;
  const axleY = r;
  const crank: Point = [0, set.crank.y, set.crank.z];
  const saddle: Point = [0, seat.y - (mini ? 0.045 : 0.117), seat.z];
  const head: Point = [0, grip.y - (mini ? 0.15 : 0.23), front - (mini ? 0.055 : 0.17)];
  const bar: Point = [0, grip.y, grip.z];
  const rack: Point = [0, 2 * r + 0.02, rear - 0.08];
  const width = mini ? 0.28 : 0.365;
  const depth = mini ? 0.24 : 0.35;
  const height = mini ? 0.17 : 0.28;
  const box = cargo([0, rack[1] + 0.015 + height / 2, rack[2]], [width, height, depth]);
  const frame = [
    tube(crank, saddle, mini ? 0.035 : 0.024, paint),
    tube(crank, head, mini ? 0.033 : 0.029, paint),
    tube(saddle, head, 0.019, paint),
    tube([0, seat.y - 0.11, seat.z], saddle, 0.025, chrome),
    shell("#422e29", [
      [0, 0.061, -0.09, 0.09, 0.023],
      [0.026, 0.084, -0.114, 0.117, 0.036],
      [0.049, 0.069, -0.103, 0.107, 0.03],
    ])
      .scale(mini ? s : 0.68, 1, mini ? s : 0.78)
      .translate(...saddle),
    block(rack, [width, 0.03, depth + 0.02], trim),
    block([0, rack[1] - 0.021, rack[2] - depth / 2], [0.105, 0.038, 0.023], tail),
    tube([-0.09, crank[1], crank[2]], [0.09, crank[1], crank[2]], 0.035, trim),
  ];
  const fork = [
    tube(head, bar, 0.021, chrome),
    tube(head, [0, head[1] + 0.065, head[2]], 0.032, paint),
    block([0, grip.y - 0.052, grip.z + 0.034], [0.065, 0.042, 0.055], lens),
  ];
  for (const side of [-1, 1]) {
    const axle: Point = [side * 0.055, axleY, rear];
    frame.push(
      tube(axle, crank, 0.014, paint, 6),
      tube(axle, saddle, 0.013, paint, 6),
      tube(axle, [side * 0.11, rack[1], rack[2]], 0.009, trim, 6),
    );
    const elbow: Point = [side * grip.x * 0.64, bar[1] - 0.03, bar[2] + 0.034];
    fork.push(
      tube(head, [side * 0.057, axleY, front], 0.019, paint),
      tube(bar, elbow, 0.013, chrome, 6),
      tube(elbow, [side * grip.x, bar[1], bar[2]], 0.014, chrome, 6),
      tube([side * (grip.x - 0.05), bar[1], bar[2]], [side * (grip.x + 0.048), bar[1], bar[2]], 0.021, tyre),
      tube([side * (grip.x - 0.055), bar[1], bar[2]], [side * grip.x, bar[1] - 0.026, bar[2] + 0.047], 0.007, trim, 5),
    );
    frame.push(
      tube([0.064, axleY + 0.032 * side, rear], [0.064, crank[1] + 0.084 * s * side, crank[2]], 0.006, trim, 5),
    );
  }
  frame.push(tube([0.047, axleY, rear], [0.071, axleY, rear], 0.034, trim));
  const rim = r - 0.052;
  const wheel = [
    colored(
      new TorusGeometry(r - 0.027, 0.027, 8, mini ? 24 : 36).rotateY(Math.PI / 2).scale(mini ? 1.34 : 1, 1, 1),
      tyre,
    ),
    colored(new TorusGeometry(rim, 0.012, 5, mini ? 24 : 36).rotateY(Math.PI / 2), chrome),
    tube([-0.046, 0, 0], [0.046, 0, 0], 0.026, trim),
  ];
  const spokes = mini ? 3 : 16;
  for (let i = 0; i < spokes; i++) {
    const a = (i * 2 * Math.PI) / spokes;
    wheel.push(
      tube([i % 2 ? 0.023 : -0.023, 0, 0], [0, rim * Math.sin(a), rim * Math.cos(a)], mini ? 0.015 : 0.0035, chrome, 5),
    );
  }
  const pedals = [
    colored(new TorusGeometry(0.077 * s, 0.01 * s, 4, 16).rotateY(Math.PI / 2).translate(0.064, 0, 0), trim),
  ];
  for (const side of [-1, 1]) {
    const { x } = bicyclePedal(side, 0, set);
    const z = side * set.crankArm;
    const end: Point = [side * 0.084 * s, 0, z];
    pedals.push(
      tube([end[0], 0, 0], end, 0.013, chrome, 6),
      tube(end, [x, 0, z], 0.009, trim, 6),
      block([x, 0, z], [0.105 * s, 0.022, 0.066], tyre),
      block([x, 0, z + 0.033], [0.067 * s, 0.013, 0.004], "#ed9f2c"),
    );
  }
  if (!mini) {
    fork.push(
      perumahMeter(METER_BASIKAL),
      ...[-1, 1].flatMap((side) => buatCermin(CERMIN_BASIKAL, side, 0, trim, 0.0045)),
    );
    // Chain runs from the chainring to the rear sprocket.
    frame.push(tube([0.046, axleY, rear], [0.078, axleY, rear], 0.043, trim, 12));
    for (const side of [-1, 1]) {
      frame.push(
        tube([0.064, axleY + side * 0.042, rear], [0.064, set.crank.y + side * 0.078, set.crank.z], 0.006, trim, 5),
      );
      fork.push(tube([side * 0.115, grip.y, grip.z], [side * 0.057, 0.526, front - 0.087], 0.005, tyre, 5));
      wheel.push(block([side * 0.009, rim * 0.68, 0], [0.013, 0.068, 0.031], "#df9034"));
    }
  }
  const model = {
    frame: merge(mini ? frame : [...frame, ...box]),
    fork: merge(fork).translate(0, 0, -front),
    wheel: merge(wheel),
    pedals: merge(pedals),
  };
  return mini ? { ...model, crate: merge(box) } : model;
}
