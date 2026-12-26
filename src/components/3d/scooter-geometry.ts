import { Matrix4, TorusGeometry } from "three";
import { bakeShade } from "./finishes";
import { buatCermin, cerminMotor, meterMotor, perumahMeter } from "./kelengkapan-ringan";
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
function mudguard(z: number, paint: string, axleY: number, arc = Math.PI, start = 0) {
  return colored(
    new TorusGeometry(0.33, 0.018, 6, arc < 2 ? 10 : 16, arc)
      .rotateZ(start)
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

/** Motor bertangki: enjin terdedah, tangki di hadapan pelana dan ekor tirus. Sport ditambah fairing penuh. */
function badanMotosikal(paint: string, petrol: boolean, sport: boolean) {
  const parts = [
    loft(trim, [
      [0.2, 0.08, -0.2, 0.15],
      [0.29, 0.118, -0.25, 0.2],
      [0.5, 0.108, -0.22, 0.17],
      [0.57, 0.07, -0.17, 0.12],
    ]),
    // Tangki
    loft(
      paint,
      [
        [0.67, 0.07, -0.1, 0.27],
        [0.77, 0.122, -0.08, 0.33],
        [0.87, 0.128, -0.045, 0.34],
        [0.93, 0.094, 0, 0.3],
        [0.95, 0.05, 0.05, 0.24],
      ],
      0.85,
      14,
    ),
    tube([0, 0.945, 0.15], [0, 0.962, 0.15], 0.034, chrome, 12),
    // Ekor
    loft(paint, [
      [0.64, 0.06, -0.42, -0.06],
      [0.72, 0.104, -0.66, -0.03],
      [0.785, 0.112, -0.8, -0.03],
      [0.815, 0.09, -0.79, -0.05],
    ]),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      tube([side * 0.05, 0.8, 0.36], [side * 0.112, 0.52, -0.02], 0.017, chrome, 6),
      tube([side * 0.112, 0.52, -0.02], [side * 0.1, 0.68, -0.34], 0.017, chrome, 6),
      tube([side * 0.05, 0.72, 0.36], [side * 0.1, 0.32, 0.15], 0.017, chrome, 6),
    );
    if (petrol) {
      for (let i = 0; i < 3; i++) parts.push(block([side * 0.09, 0.41 + i * 0.042, 0.02], [0.07, 0.011, 0.26], chrome));
      parts.push(tube([side * 0.1, 0.3, -0.08], [side * 0.137, 0.3, -0.08], 0.078, "#4b5259", 12));
    }
    if (sport)
      parts.push(
        block([side * 0.172, 0.6, 0.2], [0.006, 0.034, 0.17], lens),
        oval(lens, 0.056, 0.026, 0.03)
          .rotateY(side * 0.35)
          .translate(side * 0.082, 0.845, 0.668),
      );
  }
  if (sport)
    parts.push(
      // Fairing bawah berhenti sebelum tayar depan yang membelok.
      loft(
        paint,
        [
          [0.21, 0.09, -0.16, 0.16],
          [0.33, 0.145, -0.13, 0.25],
          [0.55, 0.168, 0.02, 0.31],
          [0.7, 0.172, 0.13, 0.44],
        ],
        0.7,
      ),
      loft(
        paint,
        [
          [0.69, 0.1, 0.14, 0.52],
          [0.76, 0.172, 0.15, 0.66],
          [0.86, 0.17, 0.22, 0.7],
          [0.95, 0.128, 0.31, 0.63],
        ],
        0.8,
      ),
      loft(
        glass,
        [
          [0.94, 0.12, 0.36, 0.62],
          [1.05, 0.105, 0.33, 0.52],
          [1.14, 0.07, 0.31, 0.4],
        ],
        0.8,
        10,
      ),
    );
  return parts;
}

export function buildScooter(paint: string, petrol: boolean, groundY = 0, mini = false, model = "") {
  const axleY = radius - VEHICLE_ROOT_Y + groundY;
  const peg = mini ? SCOOTER_PEG : RIDER_PEG;
  const grip = SCOOTER_GRIP;
  const gz = grip.z - RIDER_STEER_PIVOT_Z;
  const seat = SCOOTER_SEAT;
  const stepThrough = model === "gen-2-matic";
  const sport = model === "sport-250";
  const besar = !mini && (sport || model === "motor-150" || model === "e-moto-prestasi");
  const skuter = () => [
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
    loft(paint, [
      [0.31, 0.106, -0.04, 0.24],
      [0.45, 0.142, stepThrough ? 0.315 : 0.04, 0.36],
      [0.68, stepThrough ? 0.112 : 0.194, stepThrough ? 0.355 : 0.23, 0.47],
      [0.805, 0.184, 0.31, 0.48],
      [0.87, 0.116, 0.33, 0.44],
    ]),
  ];
  const chassis = [
    besar ? mudguard(rear, trim, axleY, 1.9, 1) : mudguard(rear, trim, axleY),
    ...(besar ? badanMotosikal(paint, petrol, sport) : skuter()),
    // Pelana mesti lebih tinggi daripada cat di bawahnya.
    loft(tyre, [
      [seat.y - 0.075, 0.128, -0.67, besar ? -0.05 : -0.03],
      [seat.y - 0.035, 0.134, -0.68, besar ? -0.045 : -0.02],
      [seat.y - (mini ? 0 : 0.012), 0.112, -0.65, -0.06],
    ]),
    bevel([0, 0.886, BOX_Z], [0.421, 0.048, 0.396], trim, 0.009),
    ...cargo([0, BOX_Y, BOX_Z], [0.5, 0.44, 0.46]),
    bevel([0, 0.704, -0.787], [0.226, 0.081, 0.095], tail, 0.017),
    tube([0, 0.73, -0.712], [0, 0.578, -0.905], 0.019, trim),
    ...plate(),
  ];
  if (stepThrough) chassis.push(block([0, 0.32, 0.12], [0.39, 0.037, 0.31], tyre));
  const steering = [
    besar ? mudguard(front, paint, axleY, 1.9, 0.5) : mudguard(front, paint, axleY),
    tube([0, 0.624, 0.052], [0, grip.y, 0], 0.034, trim),
  ];
  // Lampu Sport berada pada fairing; motor lain membawanya pada hendal.
  if (besar && !sport)
    steering.push(
      loft(paint, [
        [0.8, 0.066, 0.03, 0.12],
        [0.87, 0.112, 0, 0.165],
        [0.97, 0.116, -0.02, 0.15],
        [1.06, 0.07, -0.03, 0.05],
      ]),
      petrol
        ? tube([0, 0.905, 0.1], [0, 0.9, 0.178], 0.074, lens, 18)
        : block([0, 0.9, 0.152], [0.17, 0.036, 0.04], lens),
      bevel([0, 1.06, -0.04], [0.13, 0.03, 0.08], trim, 0.008),
    );
  else if (!besar)
    steering.push(
      loft(paint, [
        [0.91, 0.082, -0.084, 0.085],
        [0.962, 0.171, -0.112, 0.145],
        [1.047, 0.176, -0.108, 0.117],
        [1.083, 0.124, -0.08, 0.064],
      ]),
      oval(lens, 0.134, 0.062, 0.058, 0.34).rotateX(-0.23).translate(0, 0.997, 0.128),
      // Papan hitam di hadapan penunggang; meter duduk di atasnya.
      loft(
        trim,
        [
          [1.0, 0.15, -0.118, -0.02],
          [1.052, 0.158, -0.114, 0.012],
          [1.088, 0.1, -0.082, 0.02],
        ],
        0.65,
        8,
      ),
    );
  if (!mini) steering.push(perumahMeter(meterMotor(model), RIDER_STEER_PIVOT_Z));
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
      ...buatCermin(cerminMotor(model), side, RIDER_STEER_PIVOT_Z),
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
