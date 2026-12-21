// Lot di antara jalan lingkar dan grid lama. Lorong masuk stesen dibiarkan kosong.
import { BoxGeometry, type BufferGeometry, CylinderGeometry, SphereGeometry } from "three";

export const neighbourhoods = [
  [-140, -140, "padang"],
  [-140, -100, "parkir"],
  [-140, -60, "taman"],
  [-140, -20, "surau"],
  [-140, 20, "gerai"],
  [-140, 60, "padang"],
  [-140, 140, "taman"],
  [-100, -140, "kedai"],
  [-60, -140, "taman"],
  [20, -140, "parkir"],
  [60, -140, "gerai"],
  [140, -140, "padang"],
] as const;

// Pagar dua sayap dengan bukaan tengah. Dimensi juga dipakai oleh mesh.
const wings = [-6.5, 6.5];

export function lotObstacles() {
  const buildings = [];
  const props = [];
  for (const [x, z, kind] of neighbourhoods) {
    function footprint(dx: number, dz: number, w: number, d: number) {
      return { minX: x + dx - w / 2, maxX: x + dx + w / 2, minZ: z + dz - d / 2, maxZ: z + dz + d / 2 };
    }
    for (const dx of wings) props.push(footprint(dx, -11, 11.14, 0.14));
    if (kind === "padang") {
      for (const dx of [-10, 10]) for (const dz of [-1.6, 1.6]) props.push(footprint(dx, dz, 0.09, 0.09));
    } else if (kind === "taman") {
      props.push(footprint(-3.5, 0, 3.12, 1.49), footprint(3.15, 0, 4.82, 1.05));
    } else if (kind !== "parkir") {
      const stall = kind === "gerai";
      const w = stall ? 5 : 10;
      // Muka luar dinding belakang z=-3 hingga pintu atau tepi kaunter.
      const front = kind === "surau" ? 1.81 : 2.125;
      buildings.push({ ...footprint(0, (front - 3) / 2, w, front + 3), minY: 0, maxY: stall ? 2.54 : 3.34 });
      for (const side of [-1, 1]) props.push(footprint(side * (w / 2 - 0.14), 2.93, 0.19, 0.19));
    }
  }
  return { buildings, props };
}

export function furnishLot(kind: (typeof neighbourhoods)[number][2], paint: (g: BufferGeometry, c: string) => void) {
  const cream = "#e5ddc5";
  const iron = "#475853";
  const green = "#226259";
  const wood = "#a4643b";
  const white = "#edece2";
  function box(x: number, y: number, z: number, w: number, h: number, d: number, c: string, angle = 0) {
    paint(new BoxGeometry(w, h, d).rotateZ(angle).translate(x, y, z), c);
  }
  for (const x of [-12, -8, -4, -1, 1, 4, 8, 12]) box(x, 0.57, -11, 0.14, 1.14, 0.14, iron);
  for (const dx of wings) for (const y of [0.35, 0.92]) box(dx, y, -11, 11, 0.09, 0.08, wood);
  if (kind === "padang") {
    box(0, 0.018, 0, 21, 0.036, 15, "#73984f");
    for (const z of [-7, 7]) box(0, 0.043, z, 20, 0.012, 0.09, white);
    for (const x of [-10, 0, 10]) box(x, 0.043, 0, 0.09, 0.012, 14, white);
    for (const x of [-10, 10]) {
      for (const z of [-1.6, 1.6]) box(x, 1, z, 0.09, 2, 0.09, white);
      box(x, 2, 0, 0.09, 0.09, 3.29, white);
      for (let j = 1; j < 7; j++) box(x + Math.sign(x) * (0.8 - j * 0.114), j * 0.28, 0, 0.021, 0.021, 3.2, cream);
      for (let i = -5; i <= 5; i++)
        box(x + Math.sign(x) * 0.4, 0.96, i * 0.29, 0.025, 2.13, 0.025, cream, Math.sign(x) * 0.4);
    }
  } else if (kind === "parkir") {
    box(0, 0.018, 2, 18, 0.036, 23, "#727978");
    for (const x of [-7.5, -5, -2.5, 0, 2.5, 5, 7.5]) {
      box(x, 0.042, -5, 0.085, 0.012, 5.6, white);
      if (x < 7) box(x + 1.25, 0.11, -7, 1.45, 0.15, 0.19, cream);
    }
    for (const x of [-8, 8]) box(x, 0.092, 1, 0.19, 0.18, 20, cream);
  } else if (kind === "taman") {
    box(0, 0.04, 0, 15, 0.08, 10, "#c89a67");
    for (const x of [-5, -2]) {
      for (const i of [-1, 1])
        paint(new CylinderGeometry(0.054, 0.06, 3.14, 8).rotateX(-i * 0.36).translate(x, 1.41, i * 0.69), green);
      box(x, 2.86, 0, 0.14, 0.14, 1.5, green);
    }
    box(-3.5, 2.86, 0, 3.2, 0.13, 0.13, green);
    for (const x of [-4.22, -2.78]) {
      for (const i of [-1, 1]) box(x + i * 0.31, 1.78, 0, 0.024, 2.12, 0.024, iron);
      box(x, 0.71, 0, 0.72, 0.09, 0.36, wood);
    }
    for (const z of [-0.48, 0.48]) {
      box(1, 1.24, z, 0.08, 2.38, 0.08, iron);
      box(3.48, 1.09, z, 4.4, 0.21, 0.09, green, -0.38);
    }
    for (let i = 1; i <= 5; i++) box(1, i * 0.33, 0, 0.51, 0.08, 1, wood);
    box(3.48, 0.985, 0, 4.35, 0.08, 0.92, "#c95a34", -0.38);
    for (const z of [-0.41, 0.41]) {
      box(5.42, 0.215, z, 0.084, 0.37, 0.084, iron);
      box(1.39, 1.98, z, 0.067, 0.62, 0.067, green);
      box(1.19, 2.25, z, 0.52, 0.072, 0.072, green);
    }
    box(5.72, 0.183, 0, 0.62, 0.091, 0.94, "#c95a34", -0.083);
    box(1.3, 1.75, 0, 0.55, 0.12, 1, green);
  } else {
    const stall = kind === "gerai";
    const prayer = kind === "surau";
    const w = stall ? 5 : 10;
    const h = stall ? 2.45 : 3.25;
    box(0, 0.08, 0, w + 2, 0.16, 8, cream);
    for (const s of [-1, 1]) {
      box(s * (w / 2 - 0.14), h / 2, 2.93, 0.19, h, 0.19, iron);
      box(s * (w / 4 + 0.13), h + 0.51, 0, w * 0.52 + 0.48, 0.16, 7.4, prayer ? green : wood, -s * Math.atan(2 / w));
      box(s * w * 0.49, h / 2, -0.62, 0.16, h, stall ? 1 : 4.6, cream);
      box(s * w * 0.49, h / 2 + 0.05, 1.83, 0.18, h, 0.21, green);
    }
    box(0, h / 2, -2.91, w, h, 0.18, cream);
    box(-w * 0.26, 1.21, -3.01, 1.03, 2.1, 0.06, wood);
    box(-w * 0.26 + 0.37, 1.16, -3.07, 0.15, 0.04, 0.08, iron);
    for (let i = 0; i < 5; i++) box(w * 0.22, 1.43 + 0.118 * i, -3.04, w * 0.32, 0.083, 0.13, iron);
    box(0, h, 0, w + 0.8, 0.18, 7.26, iron);
    for (const z of [-3.46, 3.46]) {
      paint(
        new CylinderGeometry(1, 1, 0.13, 3)
          .rotateX(-Math.PI / 2)
          .scale(w / 1.732, 0.66, 1)
          .translate(0, h + 0.36, z),
        cream,
      );
      for (const offset of [-0.16, 0, 0.16])
        box(0, h + 0.44 + offset, z + Math.sign(z) * 0.075, 1.15, 0.069, 0.044, iron);
    }
    if (prayer) {
      paint(new SphereGeometry(1.56, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, h + 0.86, 0), green);
      paint(new CylinderGeometry(0.02, 0.09, 0.71, 8).translate(0, h + 2.68, 0), wood);
      box(0, h / 2, 1.73, w, h, 0.16, cream);
      box(0, 1.22, 1.83, 1.95, 2.22, 0.09, wood);
      box(0, 1.22, 1.88, 0.021, 2.22, 0.018, iron);
      box(0, 0.098, 4.17, 3.06, 0.098, 0.34, cream);
      for (const s of [-1, 1]) {
        box(s * 2.89, 0.89, 1.95, 2.57, 0.108, 0.31, cream);
        box(s * 2.89, 2.63, 1.95, 2.57, 0.115, 0.33, green);
        box(s * 2.89, 1.79, 1.94, 2.33, 0.05, 0.05, cream);
        for (const y of [0.36, 2.98]) box(s * 4.86, y, 2.93, 0.39, 0.41, 0.39, cream);
        for (const y of [0.65, 1.68]) box(s * 0.51, y, 1.89, 0.72, 0.77, 0.031, "#865033");
        box(s * 2.84, 0.35, 2.21, 2.45, 0.09, 0.48, wood);
        for (const dx of [-1, 1]) box(s * 2.84 + dx, 0.25, 2.21, 0.08, 0.19, 0.45, wood);
      }
      for (const s of [-1, 1]) {
        box(s * 0.1, 1.19, 1.905, 0.044, 0.36, 0.06, cream);
        box(s * 0.49, 2.36, 1.9, 1.09, 0.1, 0.11, iron);
        box(s * 1.01, 1.21, 1.9, 0.09, 2.26, 0.1, iron);
        box(s * 2.89, 1.76, 1.83, 2.32, 1.64, 0.1, iron);
        for (let j = -3; j <= 3; j++) box(s * 2.89 + j * 0.31, 1.76, 1.9, 0.064, 1.64, 0.05, cream);
      }
    } else {
      box(0, h - 0.32, 2.98, w, 0.56, 0.16, green);
      box(-0.66, 0.59, 1.74, w - 1.6, 0.86, 0.64, wood);
      box(-0.66, 1.05, 1.74, w - 1.42, 0.08, 0.77, cream);
      box(-0.66, 0.24, 2.075, w - 1.6, 0.14, 0.044, iron);
      for (let i = 0; i < 5; i++)
        box(-0.66 + ((i - 2) * (w - 1.6)) / 5, 0.65, 2.068, (w - 1.6) / 5 - 0.055, 0.59, 0.025, "#b8784a");
      box(0.81, 1.16, 1.69, 0.44, 0.16, 0.34, iron);
      box(0.81, 1.32, 1.69, 0.36, 0.22, 0.084, green);
      for (const side of [-1, 1]) box(side * (w / 2 - 0.34), 0.99, -2.36, 0.07, 1.8, 0.76, iron);
      for (let j = 0; j < 3; j++) {
        box(0, 0.59 + j * 0.63, -2.36, w - 0.6, 0.08, 0.8, iron);
        for (let i = 0; i < 9; i++) {
          if ((i + j) % 3 === 1) {
            const x = ((i - 4) * (w - 0.9)) / 9;
            const y = 0.8 + j * 0.63;
            paint(new CylinderGeometry(0.1, 0.146, 0.34, 9).translate(x, y, -2.2), green);
            paint(new CylinderGeometry(0.05, 0.05, 0.093, 8).translate(x, y + 0.213, -2.2), wood);
            paint(new CylinderGeometry(0.128, 0.14, 0.105, 9).translate(x, y - 0.035, -2.2), cream);
            continue;
          }
          box(
            ((i - 4) * (w - 0.9)) / 9,
            0.83 + j * 0.63,
            -2.36,
            (w - 0.9) / 11,
            0.4,
            0.51,
            [wood, cream, green][(i + j) % 3],
          );
        }
      }
      for (let i = 0; i < 8; i++)
        paint(new SphereGeometry(0.14, 6, 4).translate(-1.9 + i * 0.32, 1.22, 1.74), i % 2 ? "#ba5b30" : "#829744");
    }
  }
}
