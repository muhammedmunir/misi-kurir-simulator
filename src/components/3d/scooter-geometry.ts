import { Matrix4, TorusGeometry } from "three";
import { bakeShade } from "./finishes";
import { BOX_Y, BOX_Z } from "./player/constants";
import { RIDER_STEER_PIVOT_Z } from "./rider-ik";
import { RIDER_PEG, SCOOTER_GRIP, SCOOTER_PEG, SCOOTER_SEAT, VEHICLE_ROOT_Y } from "./scooter-layout";
import {
  type Point,
  articulated,
  bevel,
  block,
  cargo,
  chrome,
  colored,
  glass,
  lens,
  loft,
  merge,
  oval,
  tail,
  trim,
  tube,
  tyre,
} from "./vehicle-parts";

const radius = 0.3;
const rear = -0.59;
const front = 0.22;

function wheel() {
  const parts = [
    colored(new TorusGeometry(0.249, 0.047, 8, 32).rotateY(Math.PI / 2), tyre),
    colored(new TorusGeometry(0.196, 0.016, 6, 24).rotateY(Math.PI / 2), chrome),
    tube([-0.08, 0, 0], [0.08, 0, 0], 0.05, trim, 12),
    tube([0.042, 0, 0], [0.049, 0, 0], 0.112, chrome, 16),
    tube([0.049, 0, 0], [0.057, 0, 0], 0.066, trim),
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    parts.push(tube([0, 0, 0], [0, 0.19 * Math.sin(a), 0.19 * Math.cos(a)], 0.015, trim, 6));
  }
  for (let i = 0; i < 32; i++) {
    const angle = (i * Math.PI) / 16;
    parts.push(
      block([0, 0, 0], [0.055, 0.024, 0.01], "#303133")
        .rotateZ(i % 2 ? 0.32 : -0.32)
        .translate(0, 0, 0.295)
        .rotateX(angle),
    );
  }
  return merge(parts);
}
function mudguard(z: number, paint: string, axleY: number) {
  return colored(
    new TorusGeometry(0.33, 0.018, 6, 16, Math.PI)
      .rotateY(Math.PI / 2)
      .scale(4.2, 1, 1)
      .translate(0, axleY, z),
    paint,
  );
}

// Plat hitam dengan nombor tujuh segmen.
function plate() {
  const parts = [block([0, 0.57, -0.907], [0.21, 0.094, 0.012], tyre)];
  for (const [i, segments] of ["abcdef", "bc", "abc", "abdeg"].entries()) {
    const x = (i - 1.5) * 0.045;
    for (const s of segments) {
      const horizontal = "adg".includes(s);
      parts.push(
        block(
          [
            x + (horizontal ? 0 : "bc".includes(s) ? 0.014 : -0.014),
            0.57 + (s === "g" ? 0 : s === "a" ? 0.03 : s === "d" ? -0.03 : "bf".includes(s) ? 0.015 : -0.015),
            -0.914,
          ],
          horizontal ? [0.028, 0.005, 0.003] : [0.005, 0.029, 0.003],
          chrome,
        ),
      );
    }
  }
  return parts;
}

export function buildScooter(paint: string, petrol: boolean, groundY = 0, mini = false, model = "") {
  const axleY = radius - VEHICLE_ROOT_Y + groundY;
  const peg = mini ? SCOOTER_PEG : RIDER_PEG;
  const grip = SCOOTER_GRIP;
  const gz = grip.z - RIDER_STEER_PIVOT_Z;
  const seat = SCOOTER_SEAT;
  const stepThrough = model === "gen-2-matic";
  const chassis = [
    mudguard(rear, trim, axleY),
    loft(trim, [
      [0.22, 0.1, -0.31, 0.11],
      [0.31, 0.151, -0.33, 0.15],
      [0.49, 0.142, -0.28, stepThrough ? -0.025 : 0.1],
    ]),
    loft(paint, [
      [0.38, 0.111, -0.26, 0.06],
      [0.54, 0.155, -0.36, stepThrough ? -0.026 : 0.14],
      [0.69, 0.154, -0.68, stepThrough ? -0.026 : 0.055],
      [0.775, 0.139, -0.79, 0.062],
      [0.82, 0.119, -0.73, 0.035],
    ]),
    loft(tyre, [
      [seat.y - 0.098, 0.123, -0.66, -0.061],
      [seat.y - 0.08, 0.121, -0.65, -0.077],
      [seat.y - (mini ? 0 : 0.059), 0.108, -0.614, -0.088],
    ]),
    loft(paint, [
      [0.31, 0.106, -0.04, 0.24],
      [0.45, 0.142, stepThrough ? 0.315 : 0.04, 0.36],
      [0.68, stepThrough ? 0.112 : 0.194, stepThrough ? 0.355 : 0.23, 0.47],
      [0.805, 0.184, 0.31, 0.48],
      [0.87, 0.116, 0.33, 0.44],
    ]),
    bevel([0, 0.886, BOX_Z], [0.421, 0.048, 0.396], trim, 0.009),
    ...cargo([0, BOX_Y, BOX_Z], [0.5, 0.44, 0.46]),
    bevel([0, 0.704, -0.787], [0.226, 0.081, 0.095], tail, 0.017),
    tube([0, 0.73, -0.712], [0, 0.578, -0.905], 0.019, trim),
    ...plate(),
  ];
  if (stepThrough) chassis.push(block([0, 0.32, 0.12], [0.39, 0.037, 0.31], tyre));
  const steering = [
    mudguard(front, paint, axleY),
    tube([0, 0.624, 0.052], [0, grip.y, 0], 0.034, trim),
    loft(paint, [
      [0.91, 0.082, -0.084, 0.085],
      [0.962, 0.171, -0.112, 0.145],
      [1.047, 0.176, -0.108, 0.117],
      [1.083, 0.124, -0.08, 0.064],
    ]),
    oval(lens, 0.134, 0.062, 0.058, 0.34).rotateX(-0.23).translate(0, 0.997, 0.128),
  ];
  for (const side of [-1, 1]) {
    const axle: Point = [side * 0.083, axleY, rear];
    chassis.push(
      tube(axle, [side * 0.086, 0.32, -0.061], 0.025, trim),
      tube(axle, [side * 0.125, 0.715, -0.416], 0.018, chrome),
      tube([side * 0.13, 0.74, -0.58], [side * 0.13, 0.88, -0.66], 0.017, trim),
      tube([side * 0.091, peg.y, peg.z], [side * (peg.x + 0.046), peg.y, peg.z], 0.021, tyre),
      tube([side * 0.157, 0.647, -0.34], [side * 0.157, 0.741, -0.577], 0.01, chrome),
      block([side * 0.132, 0.701, -0.753], [0.032, 0.044, 0.056], "#f6a236"),
    );
    steering.push(
      tube([side * 0.077, axleY, front], [side * 0.067, 0.745, 0.012], 0.024, chrome),
      tube([side * 0.077, axleY, front], [side * 0.074, 0.49, 0.12], 0.032, trim),
      tube([0, 1, 0], [side * grip.x, grip.y, gz], 0.021, trim),
      tube([side * 0.225, grip.y, gz], [side * 0.334, grip.y, gz], 0.025, tyre),
      tube([side * 0.17, 1.03, -0.112], [side * 0.293, 1.224, -0.083], 0.009, trim, 6),
      oval(trim, 0.079, 0.05, 0.027)
        .rotateZ(side * 0.28)
        .translate(side * 0.317, 1.244, -0.083),
      oval("#92adbc", 0.069, 0.042, 0.01)
        .rotateZ(side * 0.28)
        .translate(side * 0.317, 1.244, -0.103),
    );
  }
  const sport = model === "sport-250" || model === "motor-150";
  if (sport) {
    chassis.push(
      loft(
        paint,
        [
          [0.51, 0.141, 0.015, 0.285],
          [0.68, 0.156, 0.084, 0.342],
          [0.76, 0.123, 0.123, 0.36],
        ],
        0.45,
        12,
      ),
    );
    steering.push(
      loft(
        glass,
        [
          [1.054, 0.132, -0.014, 0.099],
          [1.192, 0.091, -0.073, -0.037],
        ],
        0.48,
        10,
      ),
    );
  }
  for (const side of [-1, 1]) {
    steering.push(tube([side * 0.203, grip.y, gz], [side * 0.327, grip.y - 0.03, gz + 0.059], 0.008, chrome, 5));
    if (!petrol) {
      chassis.push(bevel([side * 0.128, 0.409, -0.117], [0.045, 0.205, 0.335], trim, 0.012));
      for (let j = 0; j < 3; j++)
        chassis.push(block([side * 0.153, 0.37 + j * 0.04, -0.125], [0.009, 0.012, 0.2], chrome));
    }
  }
  if (petrol)
    chassis.push(
      tube([0.13, 0.291, 0.042], [0.178, 0.218, -0.349], 0.019, chrome),
      tube([0.178, 0.218, -0.349], [0.18, 0.344, -0.856], 0.056, trim, 12),
      tube([0.18, 0.243, -0.441], [0.18, 0.336, -0.831], 0.058, chrome, 12),
      tube([0.18, 0.341, -0.834], [0.18, 0.351, -0.883], 0.029, tyre),
    );
  const back = articulated(chassis, [wheel()]);
  const fork = articulated(steering, [wheel()]);
  const m = new Matrix4();
  function spin(angle: number) {
    m.makeRotationX(angle);
    back.pose(0, m.setPosition(0, axleY, rear));
    fork.pose(0, m.setPosition(0, axleY, front));
  }
  spin(0);
  return { chassis: bakeShade(back.geometry, true), steering: bakeShade(fork.geometry, true), spin, radius };
}
