import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  Matrix4,
  MeshStandardMaterial,
  type Texture,
  TorusGeometry,
} from "three";
import { trafficCarSize } from "./car-models";
import {
  articulated,
  bevel,
  block,
  cargo,
  chrome,
  colored,
  glass,
  lens,
  merge,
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
  const n = detail ? 24 : 16;
  const parts = [
    tube([-0.094, 0, 0], [0.094, 0, 0], r, tyre, n),
    tube([-0.105, 0, 0], [0.105, 0, 0], r * 0.71, chrome, detail ? n : 12),
    tube([-0.109, 0, 0], [0.109, 0, 0], r * 0.6, trim, detail ? n : 12),
    tube([-0.121, 0, 0], [0.121, 0, 0], r * 0.2, chrome, detail ? 8 : 5),
  ];
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4;
    parts.push(block([0, r * 0.38, 0], [0.225, r * 0.56, r * 0.122], chrome).rotateX(a));
  }
  if (detail)
    for (const side of [-1, 1]) {
      parts.push(
        colored(new TorusGeometry(r - 0.033, 0.033, 5, 20).rotateY(Math.PI / 2).translate(side * 0.083, 0, 0), tyre),
      );
    }
  return merge(parts);
}

// Tepi bawah panel mengikut lengkung ruang tayar. Satu jalur menyambungkan
// ambang pintu, bahu dan bonet supaya cahaya mengikut kontur yang sama.
function fender(x: number, end: number, y: number, r: number, axles: number[], paint: string, side = 1) {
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
  const vertices: number[] = [];
  const indices: number[] = [];
  for (const [z, low] of stations) {
    const t = Math.max(0, (Math.abs(z) - end + 0.35) / 0.35);
    const w = x - 0.135 * t * t;
    const top = y - (z > 0 ? 0.115 : 0.047) * t;
    const k = vertices.length / 3;
    vertices.push(
      w - 0.235,
      low,
      z,
      w - 0.032,
      low,
      z,
      w,
      low + (top - low) * 0.38,
      z,
      w - 0.012,
      top - 0.046,
      z,
      w - 0.094,
      top,
      z,
      0,
      top,
      z,
    );
    if (k) for (let i = k; i < k + 5; i++) indices.push(i - 6, i - 5, i, i, i - 5, i + 1);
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
  const { w, h, d } = trafficCarSize(model);
  const truck = model === "car-kit/delivery-flat";
  const van = model === "car-kit/delivery";
  const saloon = model === "car-kit/sedan" || model === "car-kit/taxi";
  const x = w / 2;
  const z = d / 2;
  const r = truck ? 0.42 : h > 1.6 ? 0.35 : 0.315;
  const y = truck ? 1.29 : h > 1.6 ? 1.02 : 0.882;
  const paint = paints[model];
  const axles = [-z + (truck ? 1.28 : 0.81), z - (truck ? 0.89 : 0.79)];
  const track = x - 0.117;
  const back = truck ? z - 2.06 : saloon ? -z + 0.86 : -z + 0.154;
  const front = z - (truck ? 0.27 : van ? 0.565 : 1.03);
  const roofBack = back + (saloon ? 0.65 : truck ? 0.036 : 0.19);
  const roofFront = front - (truck ? 0.31 : van ? 0.465 : 0.625);
  const roofWidth = x - (truck ? 0.108 : 0.174);
  const roofY = h - 0.087;
  const parts: BufferGeometry[] = [];
  const windows = shell(glass, [
    [y, x - 0.085, back, front, 0.112],
    [roofY, roofWidth, roofBack, roofFront, 0.092],
  ]);
  if (truck) {
    parts.push(
      bevel([0, 0.576, z - 0.252], [w - 0.166, 0.504, 0.5], paint, 0.047),
      bevel([0, 0.56, -z + 0.115], [w - 0.192, 0.28, 0.224], trim, 0.022),
      bevel([0, 0.527, 0], [1.44, 0.442, d - 0.22], trim, 0.055),
      bevel([0, 0.814, -1.042], [w, 0.15, d - 2.084], chrome, 0.027),
      bevel([0, 1.045, z - 1.04], [w - 0.05, 0.49, 2.06], paint, 0.095),
    );
    for (const axle of axles) parts.push(block([0, r, axle], [w - 0.3, 0.21, 0.21], trim));
  } else {
    const panel = fender(x, z, y, r, axles, paint);
    parts.push(
      panel,
      fender(x, z, y, r, axles, paint, -1),
      block([0, (y - 0.02) / 2, 0], [w - 0.48, y - 0.39, d - 0.26], trim),
    );
  }
  parts.push(
    shell(paint, [
      [roofY - 0.01, roofWidth + 0.048, roofBack - 0.056, roofFront + 0.056, 0.081],
      [h - 0.031, roofWidth, roofBack, roofFront, 0.13],
      [h, roofWidth - 0.101, roofBack + 0.14, roofFront - 0.14, 0.131],
    ]),
  );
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
      parts.push(tube([sx, y, mid], [rx, roofY, mid], 0.046, trim, 6));
      for (const pos of [mid + 0.138, axles[0] + r + 0.262]) {
        parts.push(block([side * (x - 0.006), y - 0.122, pos], [0.022, 0.031, 0.166], chrome));
      }
      parts.push(block([side * (x - 0.023), 0.231, 0], [0.038, 0.065, d - 2.48], trim));
      if (van && player) parts.push(block([side * (x - 0.013), 0.792, -0.22], [0.039, 0.16, 2.75], "#f59e0b"));
    }
    parts.push(
      tube([sx, y + 0.036, front - 0.145], [side * (x + 0.065), y + 0.128, front - 0.208], 0.026, trim, 5),
      player
        ? bevel([side * (x + 0.068), y + 0.132, front - 0.209], [0.176, 0.094, 0.127], paint, 0.018)
        : block([side * (x + 0.068), y + 0.132, front - 0.209], [0.176, 0.094, 0.127], paint),
      block([side * (x + 0.071), y + 0.132, front - 0.275], [0.14, 0.069, 0.009], glass),
    );
  }
  for (const side of [-1, 1]) {
    const frontEnd = side === 1;
    const centerY = truck ? 0.58 : y - 0.261;
    const depth = side * (z - 0.058);
    parts.push(
      bevel([0, 0.351, depth], [w - 0.184, 0.22, 0.149], paint, 0.029),
      block([0, 0.265, depth], [w - 0.29, 0.079, 0.165], trim),
    );
    for (const s of [-1, 1]) {
      const light = player
        ? bevel([0, 0, 0], [0.392, 0.152, 0.112], frontEnd ? lens : tail, 0.026)
        : block([0, 0, 0], [0.392, 0.152, 0.112], frontEnd ? lens : tail);
      light
        .rotateZ(0.12 * s)
        .rotateY(s * side * 0.093)
        .translate((x - 0.346) * s, centerY, side * (z - 0.021));
      parts.push(
        light,
        block(
          [(x - 0.345) * s, centerY - 0.035, side * (z + 0.036)],
          [0.24, 0.019, 0.018],
          frontEnd ? chrome : "#f06d41",
        ),
      );
    }
    parts.push(block([0, 0.404, side * (z + 0.026)], [0.41, 0.108, 0.02], tyre));
    if (frontEnd) {
      parts.push(block([0, centerY, z + 0.003], [w - 1.044, 0.188, 0.068], trim));
      for (let i = -1; i <= 1; i++)
        parts.push(block([0, centerY + i * 0.049, z + 0.041], [w - 1.067, 0.012, 0.012], chrome));
    } else parts.push(block([0, centerY + 0.044, -z - 0.006], [w - 1.005, 0.028, 0.024], chrome));
  }
  if (player) {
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
        );
      }
    for (const s of [-1, 1]) {
      parts.push(
        bevel([s * 0.399, y + 0.12, front - 0.92], [0.426, 0.373, 0.16], trim, 0.039),
        bevel([s * 0.399, y + 0.323, front - 0.92], [0.243, 0.146, 0.122], tyre, 0.024),
      );
    }
    parts.push(
      block([0, y, front - 0.16], [w - 0.32, 0.105, 0.37], trim),
      block([0, y, (front + back) / 2], [w - 0.195, 0.014, front - back - 0.059], trim),
      tube([-0.396, y + 0.129, front - 0.491], [-0.396, y, front - 0.26], 0.039, trim),
    );
  }
  const steering = player ? articulated(parts, [steeringWheel()]) : null;
  const matrix = new Matrix4();
  const tilt = new Matrix4().makeRotationX(0.49);
  function steer(angle: number) {
    matrix
      .makeRotationZ(angle)
      .premultiply(tilt)
      .setPosition(-0.396, y + 0.129, front - 0.491);
    steering?.pose(0, matrix);
  }
  steer(0);
  return { body: steering?.geometry ?? merge(parts), windows, wheel: roadWheel(r, player), steer, r, track, axles };
}

// Semua roda dan lampu satu jenis trafik berada dalam kelompok badan yang sama.
// Atribut instans menyimpan sudut roda dan brek mengikut slot selepas penapisan kamera.
export function trafficModel(model: string, capacity: number, map?: Texture | null) {
  const { body, windows, wheel, r, track, axles } = buildCar(model, false);
  const parts = [body, windows];
  for (const z of axles) for (const side of [-1, 1]) parts.push(wheel.clone().translate(side * track, r, z));
  wheel.dispose();
  const geometry = merge(parts);
  const pivot = new Float32Array(geometry.attributes.position.count * 2);
  let offset = body.attributes.position.count + windows.attributes.position.count;
  for (const z of axles)
    for (let i = 0; i < 2 * wheel.attributes.position.count; i++) {
      pivot[offset * 2] = r;
      pivot[offset * 2 + 1] = z;
      offset++;
    }
  geometry.setAttribute("axle", new Float32BufferAttribute(pivot, 2));
  const motion = new InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
  geometry.setAttribute("motion", motion);
  const material = new MeshStandardMaterial({ map: map ?? null, vertexColors: true, roughness: 0.46, metalness: 0.08 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute vec2 axle, motion;
 attribute float lamp;
 varying float stopLight;
 ${shader.vertexShader
   .replace(
     "#include <beginnormal_vertex>",
     `
 #include <beginnormal_vertex>
 float c=cos(motion.x),s=sin(motion.x);
 mat2 spin=mat2(c,s,-s,c);
 if(axle.x>0.) objectNormal.yz=spin*objectNormal.yz;`,
   )
   .replace(
     "#include <begin_vertex>",
     `
 #include <begin_vertex>
 if(axle.x>0.) transformed.yz=axle+spin*(position.yz-axle);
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
