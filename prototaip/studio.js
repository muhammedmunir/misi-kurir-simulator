import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const scene = new T.Scene();
const renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
renderer.setClearColor(0xe2e5e3);
const camera = new T.OrthographicCamera();
scene.add(new T.HemisphereLight(0xfffaff, 0xb3a394, 1.85));
for (const [x, y, z, i] of [
  [4, 5, 4, 2.15],
  [-4, 2, -3, 2.4],
]) {
  const light = new T.DirectionalLight(0xfff5e7, i);
  light.position.set(x, y, z);
  scene.add(light);
}
const v = (...p) => new T.Vector3(...p);
const batches = [[], [], [], []];
const bones = [];
let batch = 0;
let joint = 0;
let parent = -1;
let hinge = 0;
function bone(name, p, base) {
  const b = new T.Bone();
  b.name = name;
  b.position.copy(v(...p));
  if (base) {
    base.add(b);
    b.position.sub(base.userData.rest);
  }
  b.userData.rest = v(...p);
  joint = bones.push(b) - 1;
  parent = bones.indexOf(base);
  hinge = p[1];
  return b;
}
function paint(g, c, blend = 0) {
  g.deleteAttribute("uv");
  const pos = g.attributes.position;
  const colors = [];
  const idx = [];
  const wt = [];
  const color = new T.Color(c);
  for (let i = 0; i < pos.count; i++) {
    colors.push(...color.toArray());
    if (batch === 0) {
      // Positive widths favour the parent above the pivot, negative below.
      const f = blend ? T.MathUtils.clamp(0.5 + (pos.getY(i) - hinge) / blend, 0, 1) : 0;
      idx.push(joint, Math.max(0, parent), 0, 0);
      wt.push(1 - f, f, 0, 0);
    }
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  if (!batch) {
    g.setAttribute("skinIndex", new T.Uint16BufferAttribute(idx, 4));
    g.setAttribute("skinWeight", new T.Float32BufferAttribute(wt, 4));
  }
  batches[batch].push(g);
}
function oval(c, x, y, z, a, b, d, n = 8, m = 5) {
  paint(new T.SphereGeometry(1, n, m).scale(a, b, d).translate(x, y, z), c);
}
function bar(c, p, q, r, n = 8, r2 = r) {
  const start = v(...p);
  const end = v(...q);
  const mid = start.clone().lerp(end, 0.5);
  const g = new T.CylinderGeometry(r2, r, start.distanceTo(end), n);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0, 1, 0), end.sub(start).normalize()));
  paint(g.translate(...mid.toArray()), c);
}
// Horizontal elliptical cross sections, bottom to top
function form(c, rings, n = 12, blend = 0, shape = null) {
  const pts = [];
  const faces = [];
  rings.forEach(([y, a, b, z = 0, x = 0], j) => {
    for (let i = 0; i < n; i++) {
      const t = (i * 2 * Math.PI) / n;
      const k = j * n + i;
      const l = j * n + ((i + 1) % n);
      const point = v(x + a * Math.sin(t), y, z + b * Math.cos(t));
      shape?.(point, j, t);
      pts.push(...point.toArray());
      if (j) faces.push(k - n, l - n, k, k, l - n, l);
    }
  });
  const top = pts.length / 3 - n;
  for (let i = 1; i < n - 1; i++) faces.push(0, i + 1, i, top, top + i, top + i + 1);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  // Keep fan triangulation from pulling a single rim normal towards the cap.
  for (const i of [0, top]) {
    const normal = g.attributes.normal;
    const left = v().fromBufferAttribute(normal, i + n - 1);
    const right = v().fromBufferAttribute(normal, i + 1);
    normal.setXYZ(i, ...left.add(right).normalize().toArray());
  }
  paint(g, c, blend);
  return g;
}
const q = new URLSearchParams(location.search);
const tones = [0xf1c29c, 0xd89568, 0xb9754f, 0x925539, 0x663c30];
const styles = [
  // Name, build, hair, complexion, shirt, contrast, trim, trousers
  ["Amir", "sederhana", "sikat", 2, 0x116356, 0x103d38, 0xffb642, 0x263344],
  ["Mei", "kurus", "sanggul", 0, 0x92415c, 0x5f233f, 0xf6d9b7, 0x38405a],
  ["Ravi", "berisi", "ikal", 4, 0x295784, 0x172e49, 0x9fc6d8, 0x645044],
  ["Aina", "sederhana", "tudung", 3, 0x397578, 0x163847, 0xf5c781, 0x202f40],
  ["Zul", "kurus", "ikal", 1, 0xc76432, 0x753428, 0xffddae, 0x313940],
  ["Sara", "berisi", "sanggul", 2, 0x544778, 0x302749, 0xd6b4ce, 0x353242],
];
const select = document.querySelector("select");
for (const [i, [name, build, haircut]] of styles.entries())
  select.add(new Option(`${name} · ${build} · ${haircut}`, i));
select.value = styles[Number(q.get("watak"))] ? String(Number(q.get("watak"))) : "0";
const id = select.selectedIndex;
const [, build, cut, tone, shirt, dark, trim, denim] = styles[id];
const female = id % 2 === 1;
const covered = cut === "tudung";
const size = { kurus: -1, sederhana: 0, berisi: 1 }[build];
const waist = 0.159 + size * 0.024 - (female ? 0.012 : 0);
const width = 0.17 + size * 0.012 + (female ? 0.009 : 0);
const depth = 0.116 + size * 0.016;
const skin = tones[tone];
const hair = 0x271c1d;
const gold = 0xf7ae32;
const shoe = 0x242932;
const white = 0xe4e1d5;
const hip = bone("pelvis", [0, 0.93, 0]);
const chest = bone("spine", [0, 1, 0], hip);
// Knit bands share the underlying shirt surface through vertex colour.
function bands(g, n, rows, c) {
  const color = new T.Color(c);
  for (const row of rows) for (let i = 0; i < n; i++) g.attributes.color.setXYZ(row * n + i, color.r, color.g, color.b);
}
const hem = Math.max(width, waist) + 0.006;
const bust = 0.18 + size * 0.013 - (female ? 0.011 : 0);
const body = form(
  shirt,
  [
    [0.972, hem, depth + 0.012, -0.004],
    [0.986, hem + 0.001, depth + 0.014, -0.004],
    [1.017, hem - 0.005, depth + 0.01],
    [1.042, hem - 0.004, depth + 0.009],
    [1.09, waist, depth - 0.006, 0.005],
    [1.16, waist, depth - 0.008, 0.004],
    [1.245, bust - 0.005, depth + 0.005, female ? 0.022 : 0.009],
    [1.293, bust, depth + 0.009, female ? 0.023 : 0.011],
    [1.348, bust + 0.009, depth + 0.002, 0.007],
    [1.36, bust + 0.011, depth, 0.006],
    [1.376, bust + 0.014, depth - 0.005, 0.005],
    [1.381, bust + 0.015, depth - 0.008, 0.005],
    [1.404, 0.197, 0.088],
    [1.423, 0.156, 0.078],
    [1442 / 1000, 0.09, 0.074],
    [1.444, 0.078, 0.072],
    [1.46, 0.072, 0.068],
    [1.462, 0.06, 0.058],
  ],
  24,
  -0.14,
  (point, j, t) => {
    if (covered && j < 4) {
      point.y -= (4 - j) * 0.021;
      point.x *= 1 + (4 - j) * 0.022;
      point.z *= 1 + (4 - j) * 0.038;
    }
    if (j >= 13) point.y -= Math.max(0, Math.cos(t)) ** 3 * (j === 13 ? 0.01 : id === 1 ? 0.031 : 0.014);
  },
);
bands(body, 24, [0, 1, 15, 16, 17], dark);
if (id === 0 || id === 2) {
  bands(body, 24, [11, 12, 13, 14], dark);
  bands(body, 24, [9, 10], trim);
}
if (id === 4) bands(body, 24, [4, 5], dark);
if (id === 5) bands(body, 24, [2, 3, 15, 16], trim);
form(
  skin,
  [
    [1.377, 0.079, 0.081],
    [1.446, 0.063, 0.064],
    [1.504, 0.051, 0.056, 0.006],
    [1.56, 0.056, 0.063, 0.008],
  ],
  16,
);
// A narrow zip follows the centre vertices, with the same spine weights.
if (id === 2 || id === 5) {
  const { position } = body.attributes;
  const pts = [];
  const faces = [];
  for (let j = 0; j < 17; j++) {
    const i = j * 24;
    const k = 2 * j;
    for (const x of [-0.003, 0.003]) pts.push(x, position.getY(i), position.getZ(i) + 0.001);
    if (j) faces.push(k - 2, k - 1, k, k, k - 1, k + 1);
  }
  const zip = new T.BufferGeometry();
  zip.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  zip.setIndex(faces);
  zip.computeVertexNormals();
  paint(zip, dark, -0.14);
}
const head = bone("head", [0, 1.52, 0.01], chest);
form(
  skin,
  [
    [1.509, 0.029, 0.043, 0.058],
    [1.535, female ? 0.055 : 0.064, 0.077, 0.032],
    [1.574, 0.077, 0.093, 0.019],
    [1.609, 0.084, 0.099, 0.014],
    [1.638, 0.082, 0.096, 0.012],
    [1.671, 0.082, 0.102, 0.01],
    [1.716, 0.07, 0.079],
    [1.74, 0.044, 0.054],
  ],
  20,
);
if (covered) {
  // Folded fabric wraps behind the jaw and falls onto both shoulders.
  const scarf = 0xb97558;
  form(
    scarf,
    [
      [1.32, 0.156, 0.119, 0.002],
      [1.397, 0.155, 0.128],
      [1.46, 0.11, 0.104],
      [1.505, 0.092, 0.112],
      [1.53, 0.085, 0.104],
    ],
    24,
    0.21,
    (p, j, t) => {
      const fold = Math.cos(6 * t + j * 0.45);
      p.y += (j === 0 ? 0.095 : 0.015) * Math.abs(Math.sin(t)) + 0.006 * fold;
      p.z += Math.cos(t) * (0.011 * fold + 0.029) * (1 - j / 5);
    },
  );
  form(
    scarf,
    [
      [1.446, 0.097, 0.082, -0.024],
      [1.521, 0.092, 0.082, -0.022],
      [1.613, 0.101, 0.093, -0.012],
      [1.698, 0.099, 0.122],
      [1.746, 0.078, 0.099],
      [1.765, 0.047, 0.063],
      [1.772, 0.014, 0.022],
    ],
    24,
    0,
    (p, j, t) => {
      if (j === 1 || j === 2) p.z += 0.048 * Math.sin(t) ** 2;
      if (j === 3) p.y -= 0.036 * Math.sin(t) ** 2;
    },
  );
} else {
  const curly = cut === "ikal";
  const bun = cut === "sanggul";
  form(
    hair,
    [
      [1.544, 0.057, 0.044, -0.054],
      [1.605, 0.085, 0.071, -0.032],
      [1.667, 0.089, 0.101, -0.009],
      [1.69, 0.091, 0.114, 0.003],
      [1.726, 0.083, 0.107, 0.003],
      [1.753, 0.055, 0.078, 0.003],
      [1.763, 0.019, 0.031],
    ],
    24,
    0,
    (p, j, t) => {
      if (j === 3) p.y -= 0.026 * Math.sin(t) ** 2 + (bun ? 0.009 * Math.sin(2 * t) : 0);
      if (!bun && !curly && j > 3) p.x -= 0.009 * (j - 3);
    },
  );
  if (bun) {
    oval(hair, 0, 1.705, -0.111, 0.071, 0.062, 0.063, 14, 8);
    for (const side of [-1, 1]) bar(hair, [side * 0.076, 1.665, 0.046], [side * 0.081, 1.594, 0.035], 0.012, 7, 0.003);
  } else if (curly) {
    for (let i = 0; i < 13; i++) {
      const t = (i * 2 * Math.PI) / 13;
      oval(hair, 0.068 * Math.sin(t), 1.703 + 0.009 * Math.cos(5 * t), 0.089 * Math.cos(t), 0.035, 0.04, 0.036, 7, 5);
    }
    oval(hair, 0, 1.741, 0, 0.082, 0.037, 0.092, 12);
  } else {
    for (let i = 0; i < 5; i++)
      paint(
        new T.SphereGeometry(1, 10, 5)
          .scale(0.066 - i * 0.006, 0.025, 0.028)
          .rotateZ(0.32)
          .translate(-0.024 + i * 0.013, 1.707 + i * 0.007, 0.084 - i * 0.006),
        hair,
      );
  }
}
form(
  skin,
  [
    [1.591, 0.017, 0.012, 0.115],
    [1.6, 0.016, 0.016, 0.118],
    [1.636, 0.008, 0.008, 0.106],
  ],
  8,
);
oval(female ? 0xa14d49 : 0x87493f, 0, 1.562, 0.111, 0.018, 0.003, 0.003);
const limbs = [];
for (const s of [-1, 1]) {
  if (!covered) oval(skin, s * 0.084, 1.609, 0.004, 0.014, 0.026, 0.016);
  paint(
    new T.SphereGeometry(1, 12, 6)
      .scale(0.016, 0.006, 0.0045)
      .rotateY(s * 0.43)
      .translate(s * 0.034, 1.624, 0.102),
    0xdac5af,
  );
  bar(hair, [s * 0.02, 1.627, 0.108], [s * 0.05, 1.628, 0.095], 0.0015, 5);
  oval(hair, s * 0.034, 1.624, 0.106, 0.0054, 0.0054, 0.003);
  oval(white, s * 0.034 - 0.001, 1.626, 0.109, 0.0013, 0.0013, 0.001, 5, 3);
  bar(hair, [s * 0.015, 1.644, 0.109], [s * 0.041, 1.648, 0.101], female ? 0.0026 : 0.0035);
  bar(hair, [s * 0.041, 1.648, 0.101], [s * 0.056, 1.644, 0.091], 0.003, 6, 0.001);
  bar(0x703933, [0, 1.565, 0.113], [s * 0.024, 1.568, 0.107], 0.002, 6, 0.001);
}
for (const s of [-1, 1]) {
  const x = s * 0.236;
  const arm = bone(`shoulder${s}`, [s * 0.194, 1.368, 0], chest);
  const radius = 0.061 + size * 0.006;
  const sleeve = form(
    shirt,
    [
      [1.151, radius, 0.067, 0, x],
      [1.156, radius + 0.002, 0.068, 0, x],
      [1.173, radius + 0.003, 0.069, 0, x],
      [1.179, radius + 0.003, 0.069, 0, x],
      [1.31, radius + 0.007, 0.078, 0, s * 0.216],
      [1.367, radius + 0.006, 0.074, 0, s * 0.196],
      [1.399, 0.054, 0.059, 0, s * 0.184],
      [1.42, 0.031, 0.036, 0, s * 0.17],
      [1.423, 0.014, 0.016, 0, s * 0.16],
    ],
    16,
  );
  bands(sleeve, 16, [0, 1, 2], trim);
  const cloth = covered || id === 5;
  const elbow = bone(`elbow${s}`, [x, 1.064, 0], arm);
  const forearm = form(
    cloth ? dark : skin,
    [
      [0.795, 0.028, 0.034, 0.048, x],
      [0.818, 0.027, 0.032, 0.044, x],
      [0.895, 0.034, 0.04, 0.029, x],
      [0.996, 0.046, 0.051, 0.01, x],
      [1.048, 0.041, 0.045, 0, x],
      [1.066, 0.04, 0.045, 0, x],
      [1.1, 0.047, 0.052, 0, x],
      [1.18, 0.051, 0.054, 0, x],
    ],
    12,
    0.09,
  );
  if (cloth) bands(forearm, 12, [0, 1], shirt);
  if (s < 0) bar(shoe, [x, 0.814, 0.046], [x, 0.842, 0.04], 0.036, 10);
  const wrist = bone(`wrist${s}`, [x, 0.801, 0.048], elbow);
  form(
    skin,
    [
      [0.701, 0.014, 0.034, 0.05, x - s * 0.002],
      [0.717, 0.021, 0.042, 0.051, x],
      [0.754, 0.026, 0.044, 0.05, x],
      [0.778, 0.025, 0.037, 0.049, x],
      [0.813, 0.02, 0.026, 0.046, x],
    ],
    12,
    0.042,
  );
  const thumb = bone(`thumb${s}`, [x, 0.769, 0.073], wrist);
  form(
    skin,
    [
      [0.698, 0.007, 0.008, 0.099, x - s * 0.036],
      [0.706, 0.011, 0.012, 0.1, x - s * 0.035],
      [0.732, 0.013, 0.014, 0.096, x - s * 0.028],
      [0.754, 0.018, 0.02, 0.081, x - s * 0.018],
      [0.775, 0.01, 0.013, 0.069, x - s * 0.012],
    ],
    8,
  );
  const fingers = bone(`fingers${s}`, [x, 0.712, 0.05], wrist);
  const tips = bone(`tips${s}`, [x, 0.679, 0.05], fingers);
  for (let i = 0; i < 4; i++) {
    const z = 0.02 + i * 0.02;
    const end = [0.652, 0.636, 0.63, 0.638][i];
    form(
      skin,
      [
        [end, 0.005, 0.005, z, x],
        [end + 0.006, 0.009, 0.009, z, x],
        [0.677, 0.01, 0.009, z, x],
        [0.694, 0.01, 0.0095, z, x],
        [0.716, 0.012, 0.011, z, x],
      ],
      8,
      0.025,
    );
  }
  const a = s * 0.087;
  const thigh = bone(`hip${s}`, [a, 0.921, 0], hip);
  const knee = bone(`knee${s}`, [a, 0.512, 0.014], thigh);
  // Both halves of the waistband meet on the same seam, bound to the pelvis.
  const n = 16;
  const pants = form(
    denim,
    [
      [0.115, 0.052, 0.054, 0, a],
      [0.143, 0.055, 0.057, 0, a],
      [0.18, 0.046, 0.051, 0, a],
      [0.332, 0.064, 0.071, -0.014, a],
      [0.413, 0.065, 0.071, -0.008, a],
      [0.472, 0.056, 0.061, 0.008, a],
      [0.51, 0.058, 0.063, 0.014, a],
      [0.55, 0.061, 0.066, 0.013, a],
      [0.7, 0.073 + size * 0.005, 0.09, 0.01, a],
      [0.804, width * 0.475, depth * 0.89, -0.004, (s * width) / 2],
      [0.85, width * 0.5, depth * 0.94, -0.008, (s * width) / 2],
      [0.894, width, depth, -0.009],
      [0.947, width, depth, -0.009],
      [1.016, width - 0.018, depth - 0.008],
    ],
    n,
    0.12,
    (p, j, t) => {
      if (j < 11) return;
      const u = ((s === 1 ? t : -t) + Math.PI * 2) % (2 * Math.PI);
      const theta = T.MathUtils.clamp((((u > Math.PI * 1.75 ? u - 2 * Math.PI : u) + Math.PI / 4) * 2) / 3, 0, Math.PI);
      const w = j === 13 ? width - 0.018 : width;
      p.x = s * w * Math.sin(theta);
      p.z = (j === 13 ? 0 : -0.009) + (j === 13 ? depth - 0.008 : depth) * Math.cos(theta);
      if (u > Math.PI * 1.25 && u <= Math.PI * 1.75) {
        p.z = (j === 13 ? 0 : -0.009) + (j === 13 ? depth - 0.008 : depth) * (u / Math.PI - 1.5) * 4;
        if (j === 11) p.y -= 0.019 * Math.sin((u / Math.PI - 1.25) * 2);
      }
    },
  );
  const { skinIndex, skinWeight, normal, position } = pants.attributes;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    if (y < 0.7) continue;
    const seam = i >= 11 * n && Math.abs(position.getX(i)) < 0.0001;
    const w = seam ? 1 : T.MathUtils.smoothstep(y, 0.78, 0.911);
    skinIndex.setXY(i, bones.indexOf(thigh), 0);
    skinWeight.setXY(i, 1 - w, w);
    if (seam) normal.setX(i, 0);
  }
  const ankle = bone(`ankle${s}`, [a, 0.104, 0], knee);
  form(
    shoe,
    [
      [0.03, 0.065, 0.14, 0.061, a],
      [0.07, 0.067, 0.142, 0.062, a],
      [0.087, 0.061, 0.132, 0.053, a],
      [0.129, 0.057, 0.085, 0.006, a],
      [0.157, 0.051, 0.065, -0.008, a],
    ],
    14,
  );
  form(
    white,
    [
      [0.008, 0.062, 0.137, 0.061, a],
      [0.023, 0.068, 0.144, 0.061, a],
      [0.039, 0.067, 0.143, 0.061, a],
    ],
    14,
  );
  for (let j = 0; j < 3; j++)
    bar(
      0x84909a,
      [a - 0.031, 0.133 - j * 0.008, 0.088 + j * 0.019],
      [a + 0.031, 0.133 - j * 0.008, 0.088 + j * 0.019],
      0.003,
      5,
    );
  limbs.push({ s, arm, elbow, wrist, thumb, fingers, tips, thigh, knee, ankle });
}
const tire = 0x202126;
const steel = 0x939da3;
const painted = 0x185789;
const blue = 0x2876a4;
const black = 0x282e36;
// Wheelbase 1.24 m, front towards +Z
for (const z of [-0.62, 0.62]) {
  batch = 1;
  paint(new T.TorusGeometry(0.258, 0.044, 8, 32).rotateY(Math.PI / 2).translate(0, 0.302, z), tire);
  batch = 2;
  paint(new T.TorusGeometry(0.212, 0.017, 5, 24).rotateY(Math.PI / 2).translate(0, 0.302, z), steel);
  bar(steel, [-0.065, 0.302, z], [0.065, 0.302, z], z > 0 ? 0.039 : 0.078, 12);
  for (let j = 0; j < 6; j++) {
    const t = (j * Math.PI) / 3;
    bar(
      steel,
      [0, 0.302 + 0.034 * Math.sin(t + 0.7), z + 0.034 * Math.cos(t + 0.7)],
      [0, 0.302 + 0.21 * Math.sin(t), z + 0.21 * Math.cos(t)],
      0.015,
      5,
      0.01,
    );
  }
}
bar(steel, [-0.043, 0.302, 0.62], [-0.036, 0.302, 0.62], 0.128, 18);
bar(black, [-0.048, 0.302, 0.62], [-0.043, 0.302, 0.62], 0.063);
bar(black, [-0.068, 0.25, 0.521], [-0.068, 0.36, 0.521], 0.03);
for (const s of [-1, 1]) {
  const x = s * 0.08;
  bar(steel, [x, 0.299, 0.62], [x, 0.632, 0.512], 0.026);
  bar(black, [x, 0.622, 0.516], [x, 0.995, 0.393], 0.022);
  bar(black, [x, 0.31, -0.65], [x, 0.338, -0.04], 0.028);
  bar(steel, [x, 0.316, -0.59], [x, 0.681, -0.418], 0.023);
  for (let i = 0; i < 7; i++)
    bar(black, [x, 0.36 + i * 0.031, -0.57 + i * 0.015], [x, 0.375 + i * 0.031, -0.563 + i * 0.015], 0.036, 6);
  bar(black, [0, 0.98, 0.39], [s * 0.24, 1, 0.305], 0.017);
  batch = 1;
  bar(tire, [s * 0.233, 1, 0.305], [s * 0.352, 1, 0.305], 0.016);
  batch = 2;
  bar(steel, [s * 0.208, 1, 0.4], [s * 0.324, 1.2, 0.37], 0.007, 5);
  oval(black, s * 0.326, 1.202, 0.37, 0.075, 0.044, 0.024);
  oval(steel, s * 0.326, 1.202, 0.35, 0.067, 0.037, 0.009);
}
bar(black, [-0.22, 0.288, -0.035], [0.22, 0.288, -0.035], 0.019);
bar(steel, [-0.1, 0.368, -0.072], [0.1, 0.368, -0.072], 0.132, 12);
bar(black, [-0.104, 0.363, -0.072], [0.104, 0.363, -0.072], 0.086, 12);
for (let i = 0; i < 5; i++) bar(steel, [0, 0.398, 0.026 + i * 0.025], [0, 0.399, 0.041 + i * 0.025], 0.104);
bar(black, [0.056, 0.353, 0.16], [0.105, 0.188, 0.131], 0.023);
bar(steel, [0.105, 0.188, 0.131], [0.139, 0.265, -0.365], 0.02);
bar(black, [0.139, 0.252, -0.28], [0.145, 0.384, -0.823], 0.064, 10, 0.052);
bar(steel, [0.15, 0.26, -0.31], [0.155, 0.373, -0.79], 0.061, 10, 0.05);
bar(black, [0.145, 0.382, -0.82], [0.145, 0.39, -0.847], 0.029);
batch = 1;
form(
  tire,
  [
    [0.695, 0.112, 0.383, -0.403],
    [0.738, 0.151, 0.418, -0.392],
    [0.78, 0.143, 0.383, -0.422],
    [0.807, 0.128, 0.266, -0.52],
    [0.817, 0.092, 0.195, -0.545],
  ],
  16,
);
bar(black, [0, 0.671, -0.748], [0, 0.374, -0.922], 0.045);
batch = 3;
form(
  painted,
  [
    [0.411, 0.099, 0.147, -0.025],
    [0.552, 0.135, 0.292, -0.185],
    [0.657, 0.16, 0.493, -0.343],
    [0.709, 0.145, 0.461, -0.38],
  ],
  16,
);
form(
  blue,
  [
    [0.385, 0.107, 0.181, 0.166],
    [0.523, 0.161, 0.144, 0.233],
    [0.708, 0.18, 0.128, 0.345],
    [0.862, 0.119, 0.092, 0.397],
    [0.918, 0.083, 0.054, 0.396],
  ],
  14,
);
form(
  black,
  [
    [0.494, 0.086, 0.227, 0.055],
    [0.544, 0.113, 0.201, 0.069],
    [0.61, 0.099, 0.094, 0.192],
    [0.814, 0.076, 0.083, 0.314],
  ],
  12,
);
form(
  painted,
  [
    [0.899, 0.105, 0.101, 0.411],
    [0.975, 0.194, 0.149, 0.412],
    [1.053, 0.168, 0.108, 0.421],
    [1.085, 0.126, 0.067, 0.404],
  ],
  12,
);
oval(black, 0, 0.995, 0.535, 0.142, 0.052, 0.035, 16);
oval(white, 0, 0.995, 0.548, 0.126, 0.043, 0.03, 16);
oval(0xc02d23, 0, 0.684, -0.832, 0.105, 0.035, 0.026);
for (const s of [-1, 1]) {
  oval(gold, s * 0.134, 0.955, 0.499, 0.036, 0.019, 0.031);
  oval(gold, s * 0.112, 0.65, -0.797, 0.035, 0.023, 0.027);
  bar(white, [s * 0.145, 0.644, -0.47], [s * 0.143, 0.593, -0.178], 0.011, 5);
}
paint(
  new T.TorusGeometry(0.345, 0.037, 8, 20, 2.05)
    .rotateZ(0.55)
    .rotateY(Math.PI / 2)
    .translate(0, 0.302, 0.62),
  painted,
);
const bike = new T.Group();
scene.add(bike);
const objects = batches.map((pieces, i) => {
  const geometry = mergeGeometries(pieces);
  for (const g of pieces) g.dispose();
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: [0.84, 0.9, 0.39, 0.37][i],
    metalness: i === 2 ? 0.68 : 0.04,
  });
  const obj = i ? new T.Mesh(geometry, material) : new T.SkinnedMesh(geometry, material);
  if (i) bike.add(obj);
  else {
    obj.add(hip);
    obj.bind(new T.Skeleton(bones));
    obj.frustumCulled = false;
    scene.add(obj);
  }
  return obj;
});
const actor = objects[0];
const count = (o) => o.geometry.index.count / 3;
const triangles = count(actor);

let mode = q.get("mode") || "rehat";
let angle = Number(q.get("angle") || 25);
select.onchange = () => {
  q.set("watak", select.value);
  q.set("angle", angle);
  q.set("mode", mode);
  location.search = q;
};
function layout() {
  const ratio = innerWidth / innerHeight;
  const riding = mode === "tunggang";
  const half = Math.max(innerHeight < 500 ? 1.48 : 1.15, (riding ? 1.04 : mode === "lari" ? 0.8 : 0.49) / ratio);
  Object.assign(camera, { left: -half * ratio, right: half * ratio, top: half, bottom: -half, near: 0.1, far: 30 });
  camera.position.set(0, 0.69, 8);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  actor.position.set(0, riding ? -0.84 : -0.91, 0);
  bike.position.copy(actor.position);
  bike.visible = riding;
  renderer.setSize(innerWidth, innerHeight);
}
layout();
window.onresize = () => {
  layout();
  restart();
};
for (const b of document.querySelectorAll("button")) {
  b.onclick = () => {
    if (b.dataset.angle) angle = Number(b.dataset.angle);
    else mode = b.textContent.toLowerCase();
    layout();
    restart();
  };
}
// Solve two links in actor space. The pole selects which way the joint bends.
function reach(root, middle, end, target, pole, orientation) {
  actor.updateMatrixWorld(true);
  const origin = actor.worldToLocal(root.getWorldPosition(v()));
  const delta = target.clone().sub(origin);
  const d = delta.length();
  const a = middle.position.length();
  const b = end.position.length();
  const along = (a * a - b * b + d * d) / (2 * d);
  const axis = delta.normalize();
  const pivot = axis
    .clone()
    .multiplyScalar(along)
    .addScaledVector(
      pole.addScaledVector(axis, -pole.dot(axis)).normalize(),
      Math.sqrt(Math.max(0, a * a - along * along)),
    );
  const parentQ = root.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(actor.quaternion);
  const first = new T.Quaternion().setFromUnitVectors(middle.position.clone().normalize(), pivot.clone().normalize());
  const second = new T.Quaternion().setFromUnitVectors(
    end.position.clone().normalize(),
    target.clone().sub(origin).sub(pivot).normalize(),
  );
  root.quaternion.copy(parentQ).multiply(first);
  middle.quaternion.copy(first.invert()).multiply(second);
  end.quaternion.copy(second.invert()).multiply(orientation);
}
function mount() {
  hip.position.set(0, 0.931 + size * 0.009 + (female ? 0 : 0.004), -0.22);
  hip.rotation.set(0, 0, 0);
  chest.rotation.set(0.196, 0, 0);
  head.rotation.set(-0.16, 0, 0);
  for (const { s, arm, elbow, wrist, thumb, fingers, tips, thigh, knee, ankle } of limbs) {
    reach(thigh, knee, ankle, v(s * 0.206, 0.403, -0.068), v(s * 0.32, 0, 1), new T.Quaternion());
    const grip = new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().makeBasis(v(0, s, 0), v(0, 0, -1), v(-s, 0, 0)),
    );
    reach(arm, elbow, wrist, v(s * 0.291, 1.041, 0.244), v(s * 0.35, -1, 0), grip);
    thumb.rotation.z = -s * 0.92;
    fingers.rotation.z = -s * 1.32;
    tips.rotation.z = -s * 0.79;
  }
}
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const sole = v();
const output = document.querySelector("output");
let raf;
function frame(ms) {
  if (mode === "tunggang") {
    actor.rotation.y = bike.rotation.y = (angle * Math.PI) / 180;
    mount();
  } else {
    hip.position.z = 0;
    const time = q.has("t") ? Number(q.get("t")) : ms * 0.001;
    const running = mode === "lari";
    const moving = mode !== "rehat";
    const phase = time * 2 * Math.PI * (running ? 1.46 : 0.94);
    const swing = moving ? Math.sin(phase) : 0;
    const tilt = running ? 0.17 : 0.045;
    actor.rotation.y = bike.rotation.y = (angle * Math.PI) / 180;
    hip.position.y =
      0.93 +
      (moving
        ? (running ? -0.048 : -0.02) - (running ? 0.042 : 0.018) * Math.cos(2 * phase)
        : 0.003 * Math.sin(time * 3));
    hip.rotation.set(0, -0.092 * swing, moving ? 0.045 * Math.cos(phase) : 0.012);
    chest.rotation.set(moving ? tilt : 0.012 * Math.sin(3 * time), 0.19 * swing, -hip.rotation.z * 0.7);
    head.rotation.set(-chest.rotation.x * 0.72, -0.1 * swing, 0);
    for (const { s, arm, elbow, wrist, thumb, fingers, tips, thigh, knee, ankle } of limbs) {
      for (const joint of [arm, elbow, wrist, thumb, thigh, knee, ankle]) joint.rotation.set(0, 0, 0);
      wrist.rotation.y = s * 0.42;
      fingers.rotation.z = -s * (running ? 1.02 : 0.24);
      tips.rotation.z = -s * (running ? 1.1 : 0.32);
      const p = phase + (s < 0 ? Math.PI : 0);
      const lift = Math.max(0, Math.cos(p - 0.15));
      const bend = moving ? (running ? 0.31 : 0.09) + (running ? 1.56 : 0.91) * lift ** 2 : 0.04;
      thigh.rotation.x = -(running ? 0.65 : 0.4) * swing * s - bend * 0.36;
      knee.rotation.x = bend;
      const pitch = moving ? 0.46 * lift - 0.19 * swing * s : 0;
      ankle.rotation.x = pitch - thigh.rotation.x - bend;
      arm.rotation.z = s * ((moving ? 0.063 : 0.014) + size * 0.023);
      arm.rotation.x =
        (running ? 0.68 : 0.42) * swing * s + (moving ? (running ? 0.56 : 0.18) : 0.07) - chest.rotation.x;
      elbow.rotation.x = running ? -1.39 + 0.2 * swing * s : moving ? -0.42 + 0.2 * swing * s : -0.16;
    }
    // Anchor the lower heel or toe during stance. Running has a short flight phase.
    actor.updateMatrixWorld(true);
    let floor = Number.POSITIVE_INFINITY;
    for (const { ankle } of limbs) {
      for (const z of [-0.076, 0.198]) {
        sole.set(0, -0.096, z).applyMatrix4(ankle.matrixWorld);
        floor = Math.min(floor, sole.y);
      }
    }
    hip.position.y += actor.position.y - floor + (running ? 0.034 * swing ** 8 : 0);
  }
  renderer.render(scene, camera);
  const info = renderer.info.render;

  const label = `${triangles} △ · ${info.calls} draw call${bike.visible ? " termasuk kapcai" : ""}`;
  if (output.textContent !== label) output.textContent = label;
  if (!q.has("t") && mode !== "tunggang" && (!reduced || mode !== "rehat")) raf = requestAnimationFrame(frame);
}
function restart() {
  cancelAnimationFrame(raf);
  frame(performance.now());
}
restart();
window.addEventListener("pagehide", () => {
  cancelAnimationFrame(raf);
  actor.skeleton.dispose();
  for (const o of objects) {
    o.geometry.dispose();
    o.material.dispose();
  }
  renderer.dispose();
});
