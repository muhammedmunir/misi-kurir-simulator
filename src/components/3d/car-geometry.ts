import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  LatheGeometry,
  Matrix4,
  MeshStandardMaterial,
  type Texture,
  TorusGeometry,
  Vector2,
} from "three";
import { trafficCarSize } from "./car-models";
import { cabin, drivingTargets } from "./driving";
import { bakeShade, vehicleFinish } from "./finishes";
import { buatCermin, kelengkapanKereta } from "./kelengkapan-ringan";
import {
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
  shell,
  tail,
  trim,
  tube,
  tyre,
} from "./vehicle-parts";

const paints: Record<string, string> = {
  "car-kit/sedan": "#873849",
  "car-kit/taxi": "#cf8733",
  "car-kit/van": "#6e827d",
  "car-kit/suv": "#414e64",
  "car-kit/hatchback-sports": "#27628b",
  "car-kit/delivery": "#e1e1d9",
  "car-kit/delivery-flat": "#306e70",
};

function roadWheel(r: number, detail: boolean) {
  const n = detail ? 20 : 14;
  const parts = [
    detail
      ? colored(
          new LatheGeometry(
            [
              [0.63, -0.102],
              [0.79, -0.113],
              [0.93, -0.104],
              [0.995, -0.074],
              [1, 0],
              [0.995, 0.074],
              [0.93, 0.104],
              [0.79, 0.113],
              [0.63, 0.102],
            ].map(([radius, offset]) => new Vector2(radius * r, offset)),
            n,
          ).rotateZ(Math.PI / 2),
          tyre,
        )
      : tube([-0.094, 0, 0], [0.094, 0, 0], r, tyre, n),
    tube([-0.105, 0, 0], [0.105, 0, 0], r * 0.66, chrome, detail ? 16 : 8),
  ];
  if (!detail) {
    // Lima liang rim pada setiap muka, tanpa hab tersembunyi.
    for (let i = 0; i < 5; i++)
      for (const side of [-1, 1]) {
        const g = new BufferGeometry();
        g.setAttribute(
          "position",
          new Float32BufferAttribute([0, r * 0.19, 0, 0, r * 0.54, r * 0.16, 0, r * 0.54, -r * 0.16], 3),
        );
        g.setIndex(side === 1 ? [0, 2, 1] : [0, 1, 2]);
        g.computeVertexNormals();
        parts.push(colored(g.rotateX(i * Math.PI * 0.4).translate(side * 0.107, 0, 0), trim));
      }
    return merge(parts);
  }
  parts.push(
    tube([-0.109, 0, 0], [0.109, 0, 0], r * 0.54, trim, detail ? 16 : 8),
    tube([-0.121, 0, 0], [0.121, 0, 0], r * 0.2, chrome, detail ? 8 : 5),
  );
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4;
    parts.push(block([0, r * 0.38, 0], [0.225, r * 0.56, r * 0.122], chrome).rotateX(a));
  }
  return bakeShade(merge(parts), true);
}

// Tepi bawah panel mengikut lengkung ruang tayar. Satu jalur menyambungkan
// ambang pintu, bahu dan bonet supaya cahaya mengikut kontur yang sama.
function fender(
  x: number,
  end: number,
  y: number,
  r: number,
  axles: number[],
  paint: string,
  side = 1,
  opening?: [number, number],
) {
  const stations = [
    [-end, 0.25],
    [-end + 0.12, 0.21],
  ];
  for (const z of axles) {
    const arch = r + 0.049;
    stations.push([z - arch - 0.026, 0.19]);
    for (let i = 0; i <= 8; i++) {
      const a = (i * Math.PI) / 8;
      stations.push([z - arch * Math.cos(a), r + arch * Math.sin(a)]);
    }
    stations.push([z + arch + 0.026, 0.19]);
  }
  stations.push([end - 0.12, 0.21], [end, 0.25]);
  if (opening) {
    for (const z of opening) stations.push([z, 0.19]);
    stations.sort((a, b) => a[0] - b[0]);
  }
  const vertices: number[] = [];
  const indices: number[] = [];
  for (const [z, low] of stations) {
    const t = Math.max(0, (Math.abs(z) - end + 0.35) / 0.35);
    const w = x - 0.182 * t * t;
    const top = y - (z > 0 ? 0.18 : 0.076) * t * t - 0.034 + 0.05 * (z / end) ** 2;
    const k = vertices.length / 3;
    vertices.push(
      w - 0.235,
      low,
      z,
      w - 0.012,
      low,
      z,
      w + 0.022,
      low + (top - low) * 0.38,
      z,
      w - 0.012,
      top - 0.075,
      z,
      w - 0.127,
      top,
      z,
      0,
      top + 0.028,
      z,
    );
    const panels = opening && z > opening[0] && z <= opening[1] ? 4 : 5;
    if (k) for (let i = k; i < k + panels; i++) indices.push(i - 6, i - 5, i, i, i - 5, i + 1);
  }
  // Tutup muka depan dan belakang hingga garis tengah bonet.
  for (const front of [false, true]) {
    const start = front ? vertices.length / 3 - 6 : 0;
    const k = vertices.length / 3;
    vertices.push(0, 0.25, front ? end : -end, ...vertices.slice(start * 3 + 3, start * 3 + 18));
    for (let i = 1; i < 5; i++) indices.push(k, k + i + Number(!front), k + i + Number(front));
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  g.setIndex(side === 1 ? indices : indices.reverse());
  g.scale(side, 1, 1);
  g.computeVertexNormals();
  return colored(g, paint);
}

function steeringWheel() {
  const parts = [
    colored(new TorusGeometry(0.167, 0.016, 6, 24), tyre),
    tube([0, 0, -0.029], [0, 0, 0.026], 0.055, trim),
  ];
  for (const a of [0, Math.PI, Math.PI * 1.5]) parts.push(block([0.092, 0, 0], [0.155, 0.032, 0.026], trim).rotateZ(a));
  parts.push(block([0, 0.167, 0], [0.022, 0.034, 0.034], chrome));
  return merge(parts);
}

export function buildCar(model: string, player: boolean, pallets = 0) {
  const { w, h: height, d } = trafficCarSize(model);
  const truck = model === "car-kit/delivery-flat";
  const h = height - (truck ? 0 : height > 1.6 ? 0.09 : 0.042);
  const van = model === "car-kit/delivery";
  const saloon = model === "car-kit/sedan" || model === "car-kit/taxi";
  const x = w / 2;
  const z = d / 2;
  const r = truck ? 0.42 : h > 1.6 ? 0.35 : 0.315;
  const y = truck ? 1.29 : h > 1.6 ? 0.95 : 0.834;
  const paint = paints[model];
  const axles = [-z + (truck ? 1.28 : 0.81), z - (truck ? 0.89 : 0.79)];
  const track = x - 0.109;
  const back = truck ? z - 2.06 : saloon ? -z + 0.86 : -z + 0.154;
  const { front, hip, seatZ, wheelY, wheelZ } = cabin(model);
  const roofBack = back + (saloon ? 0.65 : truck ? 0.127 : 0.31);
  const roofFront = front - (truck ? 0.43 : van ? 0.575 : 0.74);
  const roofWidth = x - (truck ? 0.108 : 0.174);
  const roofY = h - 0.116;
  const parts: BufferGeometry[] = [];
  const alat = kelengkapanKereta(model);
  const windows = shell(glass, [
    [y, x - 0.085, back, front, 0.112],
    [
      y + (roofY - y) * 0.56,
      (x - 0.085 + roofWidth) / 2 + 0.012,
      back * 0.44 + roofBack * 0.56 - 0.032,
      front * 0.44 + roofFront * 0.56 + 0.032,
      0.137,
    ],
    [roofY, roofWidth, roofBack, roofFront, 0.092],
  ]);
  // Kaca hanya pada sisi, tanpa penutup melintasi dada pemandu.
  if (player && windows.index) windows.setIndex(Array.from(windows.index.array.slice(0, -36)));
  if (truck) {
    parts.push(
      bevel([0, 0.576, z - 0.252], [w - 0.166, 0.504, 0.5], paint, 0.047),
      bevel([0, 0.56, -z + 0.115], [w - 0.192, 0.28, 0.224], trim, 0.022),
      bevel([0, 0.527, 0], [1.44, 0.442, d - 0.22], trim, 0.055),
      bevel([0, 0.814, -1.042], [w, 0.15, d - 2.084], chrome, 0.027),
      loft(
        paint,
        [
          [0.79, x - 0.11, back + 0.05, z - 0.09],
          [0.91, x - 0.025, back, z - 0.012],
          [1.16, x - 0.035, back, z - 0.039],
          [1.295, x - 0.094, back + 0.01, z - 0.18],
        ],
        0.29,
        20,
      ),
    );
    const nose = parts[parts.length - 1];
    if (nose.index) nose.setIndex(Array.from(nose.index.array.slice(0, -54)));
    for (const axle of axles) parts.push(block([0, r, axle], [w - 0.3, 0.21, 0.21], trim));
  } else {
    const opening: [number, number] | undefined = player
      ? [axles[0] + r + 0.1, Math.min(front - 0.04, axles[1] - r - 0.09)]
      : undefined;
    const panel = fender(x, z, y, r, axles, paint, 1, opening);
    parts.push(
      panel,
      fender(x, z, y, r, axles, paint, -1, opening),
      block([0, 0.21, 0], [w - 0.48, 0.05, d - 0.26], trim),
    );
  }
  parts.push(
    loft(
      paint,
      [
        [roofY - 0.016, roofWidth + 0.066, roofBack - 0.098, roofFront + 0.105],
        [h - 0.062, roofWidth + 0.013, roofBack - 0.04, roofFront + 0.05],
        [h - 0.022, roofWidth - 0.083, roofBack + 0.08, roofFront - 0.08],
        [h, roofWidth * 0.61, roofBack + 0.235, roofFront - 0.23],
      ],
      0.32,
      16,
    ),
  );
  for (const axle of axles)
    for (const side of [-1, 1]) {
      const lip = new TorusGeometry(r + 0.045, truck ? 0.034 : 0.023, 3, 10, Math.PI);
      lip
        .rotateY(Math.PI / 2)
        .scale(truck ? 3 : 1.26, truck && axle < 0 ? 0.927 : 1, 1)
        .translate(side * (x - (truck ? 0.095 : 0.012)), r, axle);
      parts.push(colored(lip, truck ? trim : paint));
    }
  for (const side of [-1, 1]) {
    const sx = side * (x - 0.085);
    const rx = side * roofWidth;
    for (const [lo, hi] of [
      [back, roofBack],
      [front, roofFront],
    ]) {
      const shift = lo === front ? -0.064 : 0.064;
      parts.push(tube([sx, y - 0.023, lo + shift], [rx, roofY + 0.006, hi + shift], 0.047, paint, 6));
    }
    if (!truck) {
      const mid = van ? front - 1.28 : (back + front) / 2;
      // Jalur pinggang di bawah kaca dan celah pintu di sepanjang panel sisi.
      parts.push(block([sx, y - 0.006, (front + back) / 2], [0.052, 0.033, front - back - 0.074], trim));
      if (van) {
        parts.push(
          shell(paint, [
            [y - 0.02, 0.043, back + 0.043, mid, 0.022],
            [roofY, 0.039, roofBack + 0.041, mid, 0.019],
          ])
            .translate(0, -y, 0)
            .rotateZ(side * Math.atan((x - 0.085 - roofWidth) / (roofY - y)))
            .translate(sx, y, 0),
        );
      }
      if (player) {
        const rearDoor = Math.max(back + 0.08, axles[0] + r + 0.12);
        const frontDoor = Math.min(front - 0.07, axles[1] - r - 0.12);
        for (const pos of [rearDoor, mid, frontDoor]) {
          parts.push(block([side * (x - 0.022), (y + 0.184) / 2, pos], [0.047, y - 0.304, 0.01], trim));
        }
        parts.push(block([side * (x - 0.02), 0.302, 0], [0.044, 0.019, d - 2.584], chrome));
      }
      parts.push(tube([sx, y, mid], [rx, roofY, mid - 0.102], 0.046, trim, 6));
      for (const pos of player ? [mid + 0.138, axles[0] + r + 0.262] : [mid + 0.138]) {
        parts.push(block([side * (x - 0.006), y - 0.122, pos], [0.022, 0.031, 0.166], chrome));
      }
      parts.push(block([side * (x - 0.023), 0.234, 0], [0.038, 0.042, d - 2.48], trim));
      if (van && player) parts.push(block([side * (x - 0.013), 0.792, -0.22], [0.039, 0.16, 2.75], "#f59e0b"));
    }
    if (player) parts.push(...buatCermin(alat.cermin, side, 0, paint, 0.02));
    else
      parts.push(
        tube([sx, y + 0.036, front - 0.145], [side * (x + 0.065), y + 0.128, front - 0.208], 0.026, trim, 5),
        oval(paint, 0.068, 0.126, 0.082, 0.37)
          .rotateZ(side * 1.27)
          .translate(side * (x + 0.078), y + 0.132, front - 0.209),
        oval(glass, 0.087, 0.046, 0.012)
          .rotateZ(-side * 0.27)
          .translate(side * (x + 0.085), y + 0.132, front - 0.274),
      );
  }
  for (const side of [-1, 1]) {
    const frontEnd = side === 1;
    const centerY = truck ? 0.58 : y - (frontEnd ? 0.257 : 0.205);
    const depth = side * (z - 0.058);
    parts.push(
      loft(
        paint,
        [
          [0.24, x - 0.154, -0.073, 0.073],
          [0.31, x - 0.066, -0.11, 0.11],
          [0.405, x - 0.082, -0.102, 0.102],
          [0.46, x - 0.19, -0.07, 0.07],
        ],
        0.46,
      ).translate(0, 0, depth),
      block([0, 0.265, depth], [w - 0.29, 0.079, 0.165], trim),
    );
    for (const s of [-1, 1]) {
      // Dua keratan sepusat pada muka panel. Bingkai masuk ke dalam badan.
      const segments = player ? 16 : 8;
      const frame = loft(
        trim,
        [
          [-0.072, 0.21, -0.084, 0.084],
          [0.024, 0.198, -0.077, 0.077],
        ],
        0.56,
        segments,
      );
      const cover = loft(
        frontEnd ? lens : tail,
        [
          [0.023, 0.18, -0.061, 0.061],
          [0.044, 0.164, -0.049, 0.049],
        ],
        0.56,
        segments,
      );
      for (const unit of [frame, cover]) {
        unit
          .rotateX((side * Math.PI) / 2)
          .rotateZ(s * 0.105)
          .translate((x - 0.326) * s, centerY, side * z);
        parts.push(unit);
      }
    }
    parts.push(block([0, 0.404, side * (z + 0.026)], [0.41, 0.108, 0.02], tyre));
    if (player) {
      // Raised plate strokes and the amber outer edge of each lens.
      for (const x of [-0.14, -0.096, -0.051, 0.025, 0.069, 0.114, 0.158])
        parts.push(block([x, 0.404, side * (z + 0.038)], [0.02, 0.061, 0.003], "#e1dfce"));
      for (const s of [-1, 1])
        parts.push(block([s * (w / 2 - 0.177), centerY, side * (z + 0.009)], [0.056, 0.064, 0.023], "#e99837"));
    }
    if (frontEnd) {
      parts.push(
        loft(
          trim,
          [
            [-0.111, x - 0.624, -0.04, 0.04],
            [-0.068, x - 0.54, -0.052, 0.052],
            [0.09, x - 0.494, -0.05, 0.05],
          ],
          0.42,
          8,
        ).translate(0, centerY, z),
      );
      for (let i = -1; i <= 1; i++)
        parts.push(block([0, centerY + i * 0.049, z + 0.054], [w - 1.067, 0.012, 0.012], chrome));
    } else parts.push(block([0, centerY + 0.044, -z - 0.006], [w - 1.005, 0.028, 0.024], chrome));
  }
  if (player) {
    const papan = wheelY + 0.045;
    const cerun = (aras: number) => front - ((front - roofFront) * (aras - y)) / (roofY - y);
    parts.push(block([0, roofY - 0.033, roofBack - 0.021], [0.374, 0.034, 0.083], tail));
    if (!truck) {
      for (const side of [-1, 1]) {
        parts.push(
          tube([side * 0.31, y + 0.036, front - 0.021], [side * 0.31 + 0.44, y + 0.058, front - 0.049], 0.011, tyre, 5),
        );
      }
    }
    if (!truck && !van) parts.push(...cargo([0, h + 0.158, (roofBack + roofFront) / 2], [1.04, 0.316, 1.035]));
    if (truck)
      for (let i = 0; i < pallets; i++) {
        const px = i % 2 === 0 ? -0.52 : 0.52;
        const pz = -2.72 + (Math.floor(i / 2) % 2) * 1.22;
        const py = 0.889 + Math.floor(i / 4) * 0.67;
        parts.push(
          block([px, py + 0.07, pz], [0.96, 0.14, 1.05], "#956537"),
          block([px, py + 0.405, pz], [0.89, 0.53, 0.98], "#c7c9bc"),
          ...[-0.29, 0.29].flatMap((dx) => [
            block([px + dx, py + 0.405, pz], [0.035, 0.538, 0.99], "#426462"),
            block([px + dx, py + 0.07, pz], [0.195, 0.085, 1.056], "#483724"),
          ]),
        );
      }
    for (const s of [-1, 1]) {
      parts.push(
        loft(
          trim,
          [
            [-0.22, 0.236, -0.085, 0.085],
            [0.04, 0.225, -0.084, 0.09],
            [0.198, 0.169, -0.063, 0.055],
          ],
          0.56,
        )
          .rotateX(-0.18)
          .translate(s * 0.399, hip + 0.19, seatZ - 0.15),
        oval(tyre, 0.146, 0.098, 0.084).translate(s * 0.399, hip + 0.48, seatZ - 0.207),
      );
    }
    if (truck)
      for (const side of [-1, 1]) {
        parts.push(
          block([side * (x - 0.14), 0.4725, seatZ + 0.28], [0.33, 0.055, 0.48], tyre),
          tube([side * x, 1.15, seatZ + 0.54], [side * x, 1.82, seatZ + 0.54], 0.024, chrome, 6),
        );
      }
    if (!truck)
      for (const s of [-1, 1]) parts.push(block([s * (x - 0.17), 0.25, seatZ + 0.33], [0.31, 0.028, 0.41], trim));
    for (const side of [-1, 1])
      parts.push(
        block([side * (x - 0.24), Math.max(0.285, hip - 0.35) - 0.11, seatZ + 0.44], [0.22, 0.028, 0.33], trim),
      );
    const pedals = drivingTargets(cabin(model), 0);
    for (const ankle of [pedals.leftFoot, pedals.rightFoot]) {
      parts.push(block([ankle.x, ankle.y - 0.108, ankle.z + 0.115], [0.094, 0.024, 0.146], tyre));
    }
    parts.push(
      block([0, y, front - 0.096], [w - 0.32, 0.105, 0.213], trim),
      // Panel lutut menutup bahagian dalam badan di bawah papan pemuka.
      block([0, y - 0.19, front - 0.19], [w - 0.36, 0.34, 0.1], trim),
      // Papan pemuka hingga ke aras stereng, dengan hujung hadapannya mengikut cerun cermin depan.
      shell(trim, [
        [y - 0.03, x - 0.2, front - 0.255, front - 0.06, 0.02],
        [papan - 0.02, x - 0.215, front - 0.275, cerun(papan - 0.02) - 0.03, 0.02],
        [papan, x - 0.23, front - 0.262, cerun(papan) - 0.04, 0.02],
      ]),
      block([0, papan - 0.05, front - 0.274], [w - 0.5, 0.006, 0.006], chrome),
      ...[-1, 1].map((s) =>
        bevel([s * 0.399, hip - (hip > 0.6 ? 0.166 : 0.131), seatZ + 0.057], [0.46, 0.112, 0.39], trim, 0.045),
      ),
      tube([-0.396, wheelY, wheelZ], [-0.396, y, front - 0.26], 0.039, trim),
    );
  }
  // Engsel di tepi hadapan. Panel berkongsi penimbal badan dan bergerak bersama bingkai.
  const panel = player
    ? merge([
        block([0, (y + 0.26) / 2, -0.61], [0.075, y - 0.26, 1.22], paint),
        block([0, y, -0.61], [0.085, 0.045, 1.22], trim),
        block([0, y - (truck ? 0.01 : 0.085), -0.36], [0.26, 0.04, 0.19], trim),
        block([0, y - 0.117, -1.02], [0.224, 0.034, 0.17], chrome),
        block([0, (roofY + y) / 2, -1.19], [0.048, roofY - y, 0.055], trim),
        block([0, roofY, -0.77], [0.048, 0.05, 0.89], trim),
        tube([0, roofY, -0.34], [0, y, -0.02], 0.029, trim, 6),
        block([0, (roofY + y) / 2, -0.766], [0.018, roofY - y, 0.834], glass),
      ])
    : null;
  // Stereng kekal terakhir supaya setiap belokan hanya memuat naik julat kecil.
  const wheel = panel ? steeringWheel() : null;
  const steering = panel && wheel ? articulated(parts, [panel, wheel]) : null;
  if (steering && panel && wheel) {
    const mask = new Float32Array(steering.geometry.attributes.position.count);
    const end = mask.length - wheel.attributes.position.count;
    mask.fill(1, end - panel.attributes.position.count, end);
    steering.geometry.setAttribute("doorPanel", new Float32BufferAttribute(mask, 1));
  }
  const hinge = new Matrix4();
  function swing(side: number, angle: number) {
    if (!steering) return;
    if (!side || !angle) hinge.makeScale(0, 0, 0);
    else hinge.makeRotationY(-side * angle).setPosition(side * (x - 0.048), 0, seatZ + 0.7);
    steering.pose(0, hinge);
  }
  swing(0, 0);
  const matrix = new Matrix4();
  const tilt = new Matrix4().makeRotationX(0.49);
  function steer(angle: number) {
    matrix.makeRotationZ(angle).premultiply(tilt).setPosition(-0.396, wheelY, wheelZ);
    steering?.pose(1, matrix);
  }
  steer(0);
  return {
    roofY,
    body: steering ? bakeShade(steering.geometry, true) : merge(parts),
    windows,
    wheel: roadWheel(r, player),
    swing,
    steer,
    r,
    track,
    axles,
  };
}

// Semua roda dan lampu satu jenis trafik berada dalam kelompok badan yang sama.
// Atribut instans menyimpan sudut roda dan brek mengikut slot selepas penapisan kamera.
export function trafficModel(model: string, capacity: number, map?: Texture | null) {
  const { body, windows, wheel, r, track, axles } = buildCar(model, false);
  const parts = [body, windows];
  for (const z of axles) for (const side of [-1, 1]) parts.push(wheel.clone().translate(side * track, r, z));
  wheel.dispose();
  const geometry = bakeShade(merge(parts), true);
  const pivot = new Float32Array(geometry.attributes.position.count * 2);
  let offset = body.attributes.position.count + windows.attributes.position.count;
  for (const z of axles)
    for (let i = 0; i < 2 * wheel.attributes.position.count; i++) {
      pivot[offset * 2] = r;
      pivot[offset * 2 + 1] = z;
      offset++;
    }
  geometry.setAttribute("axle", new Float32BufferAttribute(pivot, 2));
  const motion = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
  geometry.setAttribute("motion", motion);
  const material = new MeshStandardMaterial({ map: map ?? null, vertexColors: true, roughness: 0.46, metalness: 0.08 });
  material.onBeforeCompile = (shader) => {
    vehicleFinish(shader);
    shader.vertexShader = `attribute vec2 axle; attribute vec3 motion;
 attribute float lamp;
 varying float stopLight;
 ${shader.vertexShader
   .replace(
     "#include <beginnormal_vertex>",
     `
 #include <beginnormal_vertex>
 float c=cos(motion.x),s=sin(motion.x);
 mat2 spin=mat2(c,s,-s,c);
 mat2 steer=mat2(cos(motion.z),-sin(motion.z),sin(motion.z),cos(motion.z));
 if(axle.x>0.) objectNormal.yz=spin*objectNormal.yz;
 if(axle.y>0.)objectNormal.xz=steer*objectNormal.xz;`,
   )
   .replace(
     "#include <begin_vertex>",
     `
 #include <begin_vertex>
 if(axle.x>0.) transformed.yz=axle+spin*(position.yz-axle);
 if(axle.y>0.){
 vec2 hub=vec2(sign(position.x)*${track.toFixed(5)},axle.y);
 transformed.xz=hub+steer*(transformed.xz-hub);
 }
 stopLight=max(lamp,0.)*motion.y;`,
   )}`;
    shader.fragmentShader = `varying float stopLight;\n${shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `
 #include <emissivemap_fragment>
 totalEmissiveRadiance+=vec3(3.,.075,.036)*stopLight;`,
    )}`;
  };
  geometry.computeBoundingBox();
  if (!geometry.boundingBox) throw new Error("Geometri trafik kosong");
  return { geometry, material, motion, r, box: geometry.boundingBox };
}
