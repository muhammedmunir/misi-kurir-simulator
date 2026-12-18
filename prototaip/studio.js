import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const scene = new T.Scene(),
  renderer = new T.WebGLRenderer({ antialias: true });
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
const batches = [[], [], [], []],
  bones = [];
let batch = 0,
  joint = 0,
  parent = -1,
  hinge = 0;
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
  const pos = g.attributes.position,
    colors = [],
    idx = [],
    wt = [],
    color = new T.Color(c);
  for (let i = 0; i < pos.count; i++) {
    colors.push(...color.toArray());
    if (batch === 0) {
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
  const start = v(...p),
    end = v(...q),
    mid = start.clone().lerp(end, 0.5);
  const g = new T.CylinderGeometry(r2, r, start.distanceTo(end), n);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0, 1, 0), end.sub(start).normalize()));
  paint(g.translate(...mid.toArray()), c);
}
// Horizontal elliptical cross sections, bottom to top
function form(c, rings, n = 12, blend = 0) {
  const pts = [],
    faces = [];
  rings.forEach(([y, a, b, z = 0, x = 0], j) => {
    for (let i = 0; i < n; i++) {
      const t = (i * 2 * Math.PI) / n,
        k = j * n + i,
        l = j * n + ((i + 1) % n);
      pts.push(x + a * Math.sin(t), y, z + b * Math.cos(t));
      if (j) faces.push(k - n, l - n, k, k, l - n, l);
    }
  });
  const top = pts.length / 3 - n;
  for (let i = 1; i < n - 1; i++) faces.push(0, i + 1, i, top, top + i, top + i + 1);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  paint(g, c, blend);
}
const skin = 0xae6947,
  hair = 0x281f20,
  shirt = 0x136051,
  dark = 0x123931,
  gold = 0xf7ae32,
  denim = 0x263344,
  shoe = 0x242932,
  white = 0xe4e1d5;
const hip = bone("pelvis", [0, 0.93, 0]);
form(
  denim,
  [
    [0.84, 0.115, 0.08],
    [0.91, 0.168, 0.117, -0.012],
    [1.035, 0.14, 0.1],
  ],
  16,
);
const chest = bone("spine", [0, 1, 0], hip);
form(
  shirt,
  [
    [0.99, 0.16, 0.114],
    [1.025, 0.166, 0.116],
    [1.06, 0.15, 0.103],
    [1.145, 0.154, 0.104],
    [1.29, 0.18, 0.122, 0.01],
    [1.36, 0.19, 0.115, 0.007],
    [1.405, 0.204, 0.085],
    [1.448, 0.085, 0.072],
  ],
  16,
  0.12,
);
form(
  dark,
  [
    [1.39, 0.202, 0.102],
    [1.408, 0.205, 0.09],
    [1.452, 0.084, 0.074],
  ],
  16,
);
form(
  gold,
  [
    [1.367, 0.193, 0.114, 0.007],
    [1.385, 0.2, 0.108, 0.006],
  ],
  16,
);
form(
  skin,
  [
    [1.415, 0.066, 0.068],
    [1.53, 0.054, 0.06, 0.008],
    [1.57, 0.06, 0.056],
  ],
  12,
);
form(
  dark,
  [
    [1.425, 0.097, 0.088],
    [1.478, 0.073, 0.073],
  ],
  12,
);
for (const s of [-1, 1]) bar(gold, [0, 1.38, 0.12], [s * 0.071, 1.465, 0.043], 0.006);
const head = bone("head", [0, 1.52, 0.01], chest);
form(
  skin,
  [
    [1.509, 0.029, 0.043, 0.058],
    [1.535, 0.064, 0.077, 0.032],
    [1.574, 0.077, 0.093, 0.019],
    [1.609, 0.084, 0.099, 0.014],
    [1.638, 0.082, 0.096, 0.012],
    [1.671, 0.082, 0.102, 0.01],
    [1.716, 0.07, 0.079],
    [1.74, 0.044, 0.054],
  ],
  20,
);
form(
  hair,
  [
    [1.555, 0.061, 0.048, -0.046],
    [1.61, 0.087, 0.067, -0.029],
    [1.667, 0.09, 0.098, -0.003],
    [1.685, 0.094, 0.113, 0.004],
    [1.73, 0.084, 0.106, 0.008],
    [1.761, 0.049, 0.069, 0.012, -0.019],
    [1.767, 0.018, 0.035, 0.014, -0.024],
  ],
  18,
);
oval(hair, -0.023, 1.708, 0.076, 0.075, 0.041, 0.05, 12);
form(
  skin,
  [
    [1.591, 0.017, 0.012, 0.115],
    [1.6, 0.016, 0.016, 0.118],
    [1.636, 0.008, 0.008, 0.106],
  ],
  8,
);
oval(0x713a30, 0, 1.565, 0.111, 0.026, 0.004, 0.004);
const limbs = [];
for (const s of [-1, 1]) {
  oval(skin, s * 0.084, 1.609, 0.004, 0.014, 0.026, 0.016);
  oval(white, s * 0.034, 1.624, 0.103, 0.016, 0.006, 0.005);
  oval(hair, s * 0.034, 1.624, 0.108, 0.005, 0.005, 0.003);
  bar(hair, [s * 0.014, 1.642, 0.109], [s * 0.055, 1.645, 0.094], 0.004);
}
for (const s of [-1, 1]) {
  const x = s * 0.236;
  const arm = bone("shoulder" + s, [s * 0.194, 1.368, 0], chest);
  form(
    shirt,
    [
      [1.153, 0.061, 0.067, 0, x],
      [1.187, 0.065, 0.068, 0, x],
      [1.315, 0.067, 0.079, 0, s * 0.218],
      [1.379, 0.062, 0.068, 0, s * 0.198],
      [1.412, 0.035, 0.04, 0, s * 0.185],
    ],
    12,
  );
  form(
    gold,
    [
      [1.164, 0.065, 0.07, 0, x],
      [1.177, 0.066, 0.07, 0, x],
    ],
    12,
  );
  form(
    skin,
    [
      [1.048, 0.039, 0.044, 0, x],
      [1.1, 0.047, 0.052, 0, x],
      [1.18, 0.051, 0.054, 0, x],
    ],
    12,
  );
  const elbow = bone("elbow" + s, [x, 1.064, 0], arm);
  form(
    skin,
    [
      [0.801, 0.027, 0.031, 0.048, x],
      [0.895, 0.034, 0.04, 0.029, x],
      [0.996, 0.046, 0.051, 0.01, x],
      [1.073, 0.04, 0.044, 0, x],
      [1.096, 0.031, 0.033, 0, x],
    ],
    12,
    0.092,
  );
  form(
    skin,
    [
      [0.707, 0.018, 0.036, 0.048, x],
      [0.709, 0.026, 0.043, 0.05, x],
      [0.763, 0.028, 0.045, 0.05, x],
      [0.82, 0.025, 0.032, 0.046, x],
    ],
    10,
  );
  oval(skin, x - s * 0.018, 0.736, 0.092, 0.017, 0.04, 0.017);
  for (let i = 0; i < 4; i++) {
    const z = 0.02 + i * 0.02;
    const end = [x - s * 0.013, [0.666, 0.65, 0.644, 0.652][i], z + 0.003];
    bar(skin, [x, 0.726, z], end, 0.012, 7, 0.009);
    oval(skin, ...end, 0.009, 0.01, 0.009, 7, 4);
  }
  if (s < 0) bar(shoe, [x, 0.814, 0.046], [x, 0.842, 0.04], 0.036, 10);
  const a = s * 0.087;
  const thigh = bone("hip" + s, [a, 0.921, 0], hip);
  form(
    denim,
    [
      [0.49, 0.057, 0.062, 0.014, a],
      [0.55, 0.061, 0.066, 0.013, a],
      [0.7, 0.075, 0.09, 0.01, a],
      [0.831, 0.083, 0.111, -0.004, a],
      [0.91, 0.084, 0.111, -0.012, a],
      [0.96, 0.073, 0.095, 0, a],
    ],
    14,
    0.14,
  );
  const knee = bone("knee" + s, [a, 0.512, 0.014], thigh);
  form(
    denim,
    [
      [0.115, 0.052, 0.054, 0, a],
      [0.143, 0.055, 0.057, 0, a],
      [0.18, 0.046, 0.051, 0, a],
      [0.332, 0.064, 0.071, -0.014, a],
      [0.413, 0.065, 0.071, -0.008, a],
      [0.472, 0.056, 0.06, 0.008, a],
      [0.524, 0.057, 0.063, 0.013, a],
      [0.55, 0.053, 0.057, 0.013, a],
    ],
    12,
    0.11,
  );
  const ankle = bone("ankle" + s, [a, 0.104, 0], knee);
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
      denim,
      [a - 0.035, 0.132 - j * 0.009, 0.06 + j * 0.021],
      [a + 0.035, 0.132 - j * 0.009, 0.06 + j * 0.021],
      0.005,
      5,
    );
  limbs.push({ s, arm, elbow, thigh, knee, ankle });
}
const tire = 0x202126,
  steel = 0x939da3,
  painted = 0x185789,
  blue = 0x2876a4,
  black = 0x282e36;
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
  bar(black, [0, 0.98, 0.39], [s * 0.275, 1, 0.308], 0.017);
  batch = 1;
  bar(tire, [s * 0.233, 1, 0.323], [s * 0.352, 1, 0.286], 0.022);
  batch = 2;
  bar(steel, [s * 0.225, 1, 0.36], [s * 0.324, 1.2, 0.37], 0.007, 5);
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
  pieces.forEach((g) => g.dispose());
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
const triangles = [count(actor), objects.slice(1).reduce((n, o) => n + count(o), 0)];
const q = new URLSearchParams(location.search);
let mode = q.get("mode") || "rehat",
  angle = Number(q.get("angle") || 25);
function layout() {
  const ratio = innerWidth / innerHeight,
    wide = ratio > 1.23;
  const half = Math.max(wide ? 1.31 : 2.02, (wide ? 1.95 : 1.13) / ratio);
  Object.assign(camera, { left: -half * ratio, right: half * ratio, top: half, bottom: -half, near: 0.1, far: 30 });
  camera.position.set(0, 1.58, 8);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  actor.position.set(wide ? -1.04 : 0, wide ? -0.92 : -0.04, 0);
  bike.position.set(wide ? 0.55 : 0, wide ? -0.92 : -1.53, 0);
  renderer.setSize(innerWidth, innerHeight);
}
layout();
window.onresize = layout;
document.querySelectorAll("button").forEach(
  (b) =>
    (b.onclick = () => {
      if (b.dataset.angle) angle = Number(b.dataset.angle);
      else mode = b.textContent.toLowerCase();
    }),
);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const sole = v();
let raf;
function frame(ms) {
  const time = q.has("t") ? Number(q.get("t")) : ms * 0.001;
  const running = mode === "lari",
    moving = mode !== "rehat";
  const phase = time * 2 * Math.PI * (running ? 1.46 : 0.94),
    swing = moving ? Math.sin(phase) : 0;
  const tilt = running ? 0.21 : 0.045;
  actor.rotation.y = bike.rotation.y = (angle * Math.PI) / 180;
  hip.position.y =
    0.93 +
    (moving
      ? (running ? -0.048 : -0.02) - (running ? 0.042 : 0.018) * Math.cos(2 * phase)
      : 0.003 * Math.sin(time * 3));
  hip.rotation.set(0, -0.092 * swing, moving ? 0.045 * Math.cos(phase) : 0.012);
  chest.rotation.set(moving ? tilt : 0.012 * Math.sin(3 * time), 0.19 * swing, -hip.rotation.z * 0.7);
  head.rotation.set(-chest.rotation.x * 0.72, -0.1 * swing, 0);
  for (const { s, arm, elbow, thigh, knee, ankle } of limbs) {
    const p = phase + (s < 0 ? Math.PI : 0);
    const lift = Math.max(0, Math.cos(p - 0.15));
    const bend = moving ? (running ? 0.31 : 0.09) + (running ? 1.56 : 0.91) * lift ** 2 : 0.04;
    thigh.rotation.x = -(running ? 0.72 : 0.42) * swing * s - bend * 0.36;
    knee.rotation.x = bend;
    const pitch = moving ? 0.46 * lift - 0.19 * swing * s : 0;
    ankle.rotation.x = pitch - thigh.rotation.x - bend;
    arm.rotation.z = s * (moving ? 0.096 : 0.04);
    arm.rotation.x = (running ? 0.76 : 0.47) * swing * s + (moving ? (running ? 0.45 : 0.18) : 0.07) - chest.rotation.x;
    elbow.rotation.x = running ? -1.39 + 0.2 * swing * s : moving ? -0.42 + 0.2 * swing * s : -0.16;
  }
  // Anchor the lower heel or toe during stance. Running has a short flight phase.
  actor.updateMatrixWorld(true);
  let floor = Infinity;
  for (const { ankle } of limbs) {
    for (const z of [-0.076, 0.198]) {
      sole.set(0, -0.096, z).applyMatrix4(ankle.matrixWorld);
      floor = Math.min(floor, sole.y);
    }
  }
  hip.position.y += actor.position.y - floor + (running ? 0.065 * swing ** 8 : 0);
  renderer.render(scene, camera);
  const info = renderer.info.render;
  document.querySelector("output").textContent =
    "Kurier " + triangles[0] + " △ · Kapcai " + triangles[1] + " △ · " + info.calls + " draw call";
  if (!q.has("t") && (!reduced || moving)) raf = requestAnimationFrame(frame);
}
frame(0);
if (reduced) document.addEventListener("click", () => {
  cancelAnimationFrame(raf);
  frame(0);
});
window.addEventListener("pagehide", () => {
  cancelAnimationFrame(raf);
  actor.skeleton.dispose();
  objects.forEach((o) => {
    o.geometry.dispose();
    o.material.dispose();
  });
  renderer.dispose();
});
