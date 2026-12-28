import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const styles = [
  // Name, build, hair, complexion, shirt, contrast, trim, trousers
  ["Amir", "sederhana", "sikat", 2, 0x116356, 0x103d38, 0xffb642, 0x263344],
  ["Mei", "kurus", "sanggul", 0, 0x92415c, 0x5f233f, 0xf6d9b7, 0xb59c78],
  ["Ravi", "berisi", "ikal", 4, 0x295784, 0x172e49, 0x9fc6d8, 0x645044],
  ["Aina", "sederhana", "tudung", 3, 0x397578, 0x163847, 0xf5c781, 0x283d65],
  ["Zul", "kurus", "ikal", 1, 0xc76432, 0x753428, 0xffddae, 0x465436],
  ["Sara", "berisi", "sanggul", 2, 0x544778, 0x302749, 0xd6b4ce, 0x634052],
];
const v = (...p) => new T.Vector3(...p);
export function buildCharacter(id, withBike = false, dock = false, bergaya = false) {
  const batches = [[], [], [], []];
  const bones = [];
  // Kurier bergaya dieksport sebagai bahagian berasingan yang dicantum dan diwarnakan oleh `gaya-ringan.ts`.
  let bahagian = "badan";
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
  // Warna yang ditukar semasa main: 1 kulit, 2 rambut atau tudung, 3 baju, 4 jalur baju, 5 bibir, 6 helaian terang.
  function peranan(c) {
    if (/^(rambut|janggut)/.test(bahagian)) return c === 0x392b27 ? 6 : 2;
    if (bahagian === "lengan-panjang") return c === shirt ? 3 : 2;
    return c === skin ? 1 : c === shirt ? 3 : c === dark ? 4 : c === 0xa14d49 || c === 0x87493f ? 5 : 0;
  }
  function paint(g, c, blend = 0) {
    g.deleteAttribute("uv");
    const pos = g.attributes.position;
    const colors = [];
    const uv = [];
    const fabric = c === shirt || c === denim || c === dark || c === trim || c === 0xb97558;
    const idx = [];
    const wt = [];
    const color = new T.Color(c);
    for (let i = 0; i < pos.count; i++) {
      colors.push(...color.toArray());
      if (batch === 0) {
        // Reserve the right quarter for skin and hard accessories.
        uv.push(fabric ? 0.375 + pos.getX(i) + pos.getZ(i) * 0.13 : c === skin ? 0.84 : 0.96, pos.getY(i) / 1.8);
        // Positive widths favour the parent above the pivot, negative below.
        const f = blend ? T.MathUtils.smoothstep(0.5 + (pos.getY(i) - hinge) / (blend * 1.32), 0, 1) : 0;
        idx.push(joint, Math.max(0, parent), 0, 0);
        wt.push(1 - f, f, 0, 0);
      }
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    if (bergaya) {
      g.setAttribute("peranan", new T.Float32BufferAttribute(new Array(pos.count).fill(peranan(c)), 1));
      g.userData.bahagian = bahagian;
    }
    if (!batch) {
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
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
  const tones = [0xf1c29c, 0xd89568, 0xb9754f, 0x925539, 0x663c30];
  const [, build, cut, tone, shirt, dark, trim, denim] = styles[id];
  const female = id % 2 === 1;
  const covered = cut === "tudung" && !bergaya;
  const labuh = cut === "tudung";
  const size = { kurus: -1, sederhana: 0, berisi: 1 }[build];
  const waist = 0.158 + size * 0.032 - (female ? 0.014 : 0);
  const width = 0.17 + size * 0.021 + (female ? 0.022 : 0);
  const depth = 0.116 + size * 0.026;
  const skin = tones[tone];
  const hair = 0x271c1d;
  const gold = 0xf7ae32;
  const shoe = [0x222d38, 0x802e42, 0x603821, 0xe2d2b4, 0x224867, 0x45315e][id];
  const white = 0xe4e1d5;
  const hip = bone("pelvis", [0, 0.93, 0]);
  const chest = bone("spine", [0, 1, 0], hip);
  // Knit bands share the underlying shirt surface through vertex colour.
  function bands(g, n, rows, c) {
    // Duplicate the edge of each stripe so triangles never interpolate between colours.
    const indices = g.index.array;
    const copies = new Map();
    for (let i = 0; i < indices.length; i += 3) {
      const row = Math.floor(Math.min(indices[i], indices[i + 1], indices[i + 2]) / n);
      if (!rows.includes(row)) continue;
      for (let k = i; k < i + 3; k++) {
        const src = indices[k];
        if (!copies.has(src)) copies.set(src, g.attributes.position.count + copies.size);
        indices[k] = copies.get(src);
      }
    }
    for (const [name, attr] of Object.entries(g.attributes)) {
      const data = Array.from(attr.array);
      for (const src of copies.keys()) {
        if (name === "color") data.push(...new T.Color(c).toArray());
        else if (name === "peranan") data.push(peranan(c));
        else data.push(...attr.array.slice(src * attr.itemSize, (src + 1) * attr.itemSize));
      }
      g.setAttribute(name, new T.BufferAttribute(new attr.array.constructor(data), attr.itemSize));
    }
  }
  const hem = Math.max(width, waist) + 0.006;
  const bust = 0.18 + size * 0.022 - (female ? 0.011 : 0);
  const body = form(
    dock ? 0xd9bc39 : shirt,
    [
      [0.972, hem, depth + 0.012, -0.004],
      [0.986, hem + 0.001, depth + 0.014, -0.004],
      [1.017, T.MathUtils.lerp(hem, waist, 0.19), depth + 0.01],
      [1.042, T.MathUtils.lerp(hem, waist, 0.42), depth + 0.009],
      [1.102, waist + 0.005, depth - 0.006, 0.005],
      [1.154, waist, depth - 0.008, 0.004],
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
      if (labuh && j < 4) {
        point.y -= (4 - j) * 0.021;
        point.x *= 1 + (4 - j) * 0.022;
        point.z *= 1 + (4 - j) * 0.038;
      }
      if (j >= 13) point.y -= Math.max(0, Math.cos(t)) ** 3 * (j === 13 ? 0.01 : id === 1 ? 0.031 : 0.014);
    },
  );
  bands(body, 24, [0, 15, 16, 17], dark);
  if (dock) {
    bands(body, 24, [2, 6], white);
    bands(body, 24, [13, 14], dark);
  } else if (id === 0 || id === 2) {
    bands(body, 24, [11, 12, 13, 14], dark);
    bands(body, 24, [9], trim);
  }
  if (id === 4) bands(body, 24, [4], dark);
  if (id === 5) bands(body, 24, [2, 15, 16], trim);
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
  if (dock || id === 2 || id === 5) {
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
  if (dock) {
    form(
      gold,
      [
        [1.665, 0.119, 0.153, 0.018],
        [1.676, 0.12, 0.154, 0.018],
        [1.68, 0.107, 0.128],
        [1.734, 0.097, 0.113],
        [1.77, 0.073, 0.093],
        [1.788, 0.031, 0.047],
      ],
      24,
    );
    oval(gold, 0, 1.777, 0, 0.015, 0.021, 0.085, 10, 6);
  }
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
  // Kepala tanpa rambut diikuti setiap gaya sebagai bahagian sendiri.
  function semuaGaya() {
    const terang = 0x392b27;
    const kepala = (rings, shape = null) => form(hair, rings, 24, 0, shape);
    const depan = (t) => Math.max(0, Math.cos(t));
    // `garis` membentuk garis rambut di dahi dan pelipis.
    const licin = (garis = null) =>
      kepala(
        [
          [1.544, 0.057, 0.044, -0.054],
          [1.605, 0.085, 0.071, -0.032],
          [1.667, 0.088, 0.101, -0.009],
          [1.695, 0.088, 0.11, 0.001],
          [1.728, 0.078, 0.099, 0.001],
          [1.752, 0.052, 0.07],
          [1.761, 0.018, 0.028],
        ],
        (p, j, t) => {
          if (j !== 3) return;
          p.y += 0.012 * depan(t) ** 3 - 0.028 * Math.sin(t) ** 2;
          garis?.(p, t);
        },
      );
    const belahTepi = (p, t) => {
      p.y += 0.014 * depan(t + 0.5) ** 4 - 0.022 * depan(t - 0.75) ** 2;
      p.z += 0.006 * depan(t - 0.75) ** 2;
    };
    // Rambut lepas membingkai muka: titik di hadapan ditolak ke dalam leher dan kepala.
    const tirai = (rings) =>
      kepala(rings, (p, _j, t) => {
        const u = Math.abs(t > Math.PI ? t - 2 * Math.PI : t);
        const w = T.MathUtils.smoothstep(u, 0.95, 1.3);
        p.x *= T.MathUtils.lerp(0.4, 1, w);
        p.z = T.MathUtils.lerp(Math.min(p.z, 0.02), p.z, w) - 0.003 * w * Math.cos(12 * t);
      });
    const pendek = (naik = 0, garis = null) =>
      kepala(
        [
          [1.572, 0.064, 0.052, -0.048],
          [1.62, 0.0855, 0.079, -0.025],
          [1.667, 0.0862, 0.099, -0.006],
          [1.698, 0.084, 0.106, 0.003],
          [1.728 + naik * 0.4, 0.073 + naik * 0.15, 0.093 + naik * 0.2, 0.002],
          [1.748 + naik, 0.051 + naik * 0.35, 0.068 + naik * 0.4],
          [1.756 + naik, 0.018 + naik * 0.4, 0.028 + naik * 0.5],
        ],
        (p, j, t) => {
          if (j === 3) {
            p.y += 0.01 * depan(t) ** 3 - 0.03 * Math.sin(t) ** 2;
            garis?.(p, t);
          }
          if (naik && j > 3) p.y += naik * 0.35 * Math.cos(t);
        },
      );
    // Tocang bermula di belakang kepala dan jatuh di atas kolar.
    const helaian = (n, x0, z0, tinggi, jejari, condong) => {
      for (let i = 0; i < n; i++) {
        const t = i * 2.4;
        const q = Math.sqrt((i + 0.5) / n);
        const [x, z] = [x0 * q * Math.sin(t), z0 * q * Math.cos(t)];
        const y = 1.752 - 0.05 * ((x / 0.075) ** 2 + (z / 0.1) ** 2) * 0.8;
        const h = tinggi * (1 - 0.35 * q);
        bar(
          i % 4 === 1 ? terang : hair,
          [x, y - 0.014, z],
          [x * 1.25, y + h, z * 1.12 + condong],
          jejari,
          6,
          jejari * 0.2,
        );
      }
    };
    const tocang = (y) => {
      const titik = [
        [0, y, -0.098, 0.022],
        [0, y - 0.012, -0.142, 0.031],
        [0, y - 0.09, -0.16, 0.034],
        [0, y - 0.18, -0.148, 0.026],
        [0, y - 0.235, -0.135, 0.006],
      ];
      for (let i = 1; i < titik.length; i++) {
        const [a, b] = [titik[i - 1], titik[i]];
        bar(hair, a.slice(0, 3), b.slice(0, 3), a[3], 10, b[3]);
        if (i < titik.length - 1) oval(hair, ...b.slice(0, 3), b[3], b[3], b[3], 10, 6);
      }
      for (const s of [-1, 1])
        bar(terang, [s * 0.014, y - 0.02, -0.168], [s * 0.012, y - 0.15, -0.178], 0.009, 5, 0.004);
    };
    if (female) {
      bahagian = "rambut-lepas";
      licin(belahTepi);
      tirai([
        [1.335, 0.07, 0.092, -0.044],
        [1.37, 0.092, 0.1, -0.036],
        [1.44, 0.103, 0.104, -0.026],
        [1.52, 0.105, 0.104, -0.018],
        [1.59, 0.104, 0.108, -0.01],
        [1.655, 0.099, 0.113, -0.005],
        [1.7, 0.087, 0.108, 0],
      ]);
      bahagian = "rambut-bob";
      licin(belahTepi);
      tirai([
        [1.52, 0.088, 0.088, -0.012],
        [1.54, 0.102, 0.102, -0.012],
        [1.59, 0.107, 0.109, -0.008],
        [1.655, 0.101, 0.114, -0.004],
        [1.7, 0.088, 0.108, 0],
      ]);
      bahagian = "rambut-sanggul";
      licin();
      oval(hair, 0, 1.712, -0.116, 0.056, 0.052, 0.05, 14, 8);
      paint(new T.TorusGeometry(0.036, 0.008, 6, 16).translate(0, 1.704, -0.087), terang);
      bahagian = "rambut-poni";
      licin((p, t) => {
        const d = depan(t) ** 0.7;
        p.y -= (0.05 - 0.004 * Math.cos(12 * t)) * d;
        p.z += 0.011 * d;
        p.x *= 1 + 0.05 * d;
      });
      tocang(1.66);
      bahagian = "rambut-ekor";
      licin();
      tocang(1.71);
      bahagian = "rambut-tudung";
      // Satu helai kain: bukaan muka dibentuk dengan menggeser titik ke tepi bukaan, dan selebihnya jatuh ke bahu.
      const rings = [
        [1.295, 0.176, 0.158, 0.012],
        [1.365, 0.172, 0.152, 0.01],
        [1.42, 0.14, 0.134, 0.006],
        [1.465, 0.112, 0.118, 0.004],
        [1.5, 0.102, 0.117, 0.004],
        [1.522, 0.1, 0.117, 0.002],
        [1.55, 0.101, 0.117, -0.001],
        [1.59, 0.103, 0.119, -0.003],
        [1.63, 0.104, 0.121, -0.002],
        [1.665, 0.102, 0.122, 0],
        [1.69, 0.098, 0.121, 0.001],
        [1.715, 0.089, 0.111, 0.001],
        [1.745, 0.07, 0.089],
        [1.764, 0.043, 0.057],
        [1.772, 0.014, 0.022],
      ];
      form(hair, rings, 32, 0.21, (p, j, t) => {
        const [y, a, b, c] = rings[j];
        const s = t > Math.PI ? t - 2 * Math.PI : t;
        const bukaan = 0.8 * Math.cbrt(Math.max(0, 1 - Math.abs((y - 1.598) / 0.083) ** 3));
        if (bukaan) {
          const [u, had] = [Math.abs(s), 0.55];
          const k = Math.sign(s) * (u < had ? bukaan : T.MathUtils.lerp(bukaan, Math.PI, (u - had) / (Math.PI - had)));
          const dalam = u < had ? 0.6 * (u / had) : 1;
          p.x = a * Math.sin(k) * dalam;
          p.z = u < had ? 0.03 : c + b * Math.cos(k);
        }
        if (j > 3) return;
        const kain = 1 - j / 4;
        const fold = Math.cos(7 * s + j * 0.7);
        p.y += kain * (0.085 * Math.sin(s) ** 2 - 0.045 * Math.cos(s) ** 2 + 0.005 * fold);
        p.z += Math.cos(s) * (0.008 * fold + 0.012) * kain;
      });
    } else {
      bahagian = "rambut-kemas";
      rambut("sikat");
      bahagian = "rambut-cepak";
      pendek();
      bahagian = "rambut-pacak";
      pendek();
      helaian(22, 0.03, 0.082, 0.046, 0.02, 0.012);
      bahagian = "rambut-tegak";
      pendek(0.008);
      helaian(46, 0.066, 0.092, 0.024, 0.016, 0.004);
      bahagian = "rambut-jambul";
      pendek(0.01, (p, t) => {
        const d = depan(t - 0.15) ** 0.8;
        p.y -= (0.036 + 0.012 * Math.sin(t) - 0.006 * Math.cos(11 * t)) * d;
        p.z += 0.014 * d;
        p.x *= 1 + 0.05 * d;
      });
      for (let i = 0; i < 7; i++) {
        const t = (i - 2.6) * 0.27;
        bar(
          i % 3 === 1 ? terang : hair,
          [0.05 * Math.sin(t) - 0.012, 1.752, 0.045 * Math.cos(t)],
          [0.088 * Math.sin(t) + 0.008, 1.69 - 0.002 * i, 0.012 + 0.108 * Math.cos(t)],
          0.017,
          7,
          0.007,
        );
      }
      // Lapisan nipis mengikut rahang; `bawah` dan `atas` memberi ketinggian pada setiap sudut.
      const jambang = (bawah, atas) => {
        const muka = [
          [1.49, 0.02, 0.032, 0.056],
          [1.509, 0.031, 0.046, 0.058],
          [1.535, 0.064, 0.077, 0.032],
          [1.574, 0.077, 0.093, 0.019],
          [1.609, 0.084, 0.099, 0.014],
          [1.638, 0.082, 0.096, 0.012],
        ];
        const pts = [];
        const faces = [];
        const [kolum, baris] = [22, 4];
        for (let i = 0; i <= kolum; i++) {
          const t = T.MathUtils.lerp(-1.62, 1.62, i / kolum);
          for (let k = 0; k <= baris; k++) {
            const y = T.MathUtils.lerp(bawah(Math.abs(t)), atas(Math.abs(t)), k / baris);
            const j = Math.max(
              1,
              muka.findIndex((m) => m[0] >= y),
            );
            const [a, b] = [muka[j - 1], muka[j]];
            const u = (y - a[0]) / (b[0] - a[0]);
            const [x, z, c] = [1, 2, 3].map((n) => T.MathUtils.lerp(a[n], b[n], u));
            const tebal = k === 0 || k === baris ? 0.0005 : 0.0045;
            pts.push((x + tebal) * Math.sin(t), y, c + (z + tebal) * Math.cos(t));
            if (i && k) {
              const q = i * (baris + 1) + k;
              const w = q - baris - 1;
              faces.push(w - 1, q - 1, w, w, q - 1, q);
            }
          }
        }
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
        g.setIndex(faces);
        g.computeVertexNormals();
        paint(g, hair);
      };
      const misai = () => {
        for (const s of [-1, 1]) bar(hair, [0, 1.5755, 0.1135], [s * 0.029, 1.5685, 0.105], 0.0055, 7, 0.0025);
      };
      const naik = T.MathUtils.smoothstep;
      bahagian = "janggut-misai";
      misai();
      bahagian = "janggut-goti";
      misai();
      for (const s of [-1, 1]) bar(hair, [s * 0.029, 1.5685, 0.105], [s * 0.022, 1.53, 0.101], 0.0045, 6, 0.006);
      oval(hair, 0, 1.522, 0.098, 0.024, 0.019, 0.013, 12, 8);
      bahagian = "janggut-penuh";
      misai();
      jambang(
        (t) => 1.503 + 0.045 * naik(t, 0.5, 1.5),
        (t) => 1.549 + 0.026 * naik(t, 0.22, 0.42) + 0.058 * naik(t, 0.8, 1.5),
      );
      bahagian = "janggut-sisi";
      jambang(
        (t) => 1.503 + 0.055 * naik(t, 0.4, 1.3),
        (t) => 1.526 + 0.026 * naik(t, 0.3, 0.9) + 0.081 * naik(t, 1.05, 1.5),
      );
    }
    bahagian = "kaca";
    for (const s of [-1, 1]) {
      paint(
        new T.TorusGeometry(0.0205, 0.0021, 5, 18)
          .scale(1.12, 0.86, 1)
          .rotateY(s * 0.2)
          .translate(s * 0.034, 1.623, 0.117),
        0x1c1d20,
      );
      bar(0x1c1d20, [s * 0.056, 1.627, 0.112], [s * 0.088, 1.628, 0.004], 0.002, 5);
    }
    bar(0x1c1d20, [-0.012, 1.627, 0.12], [0.012, 1.627, 0.12], 0.002, 5);
  }
  function tudung() {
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
  }
  function rambut(cut) {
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
      for (const s of [-1, 1]) bar(0x392b27, [s * 0.083, 1.671, 0.043], [s * 0.059, 1.724, -0.064], 0.006, 6, 0.012);
      oval(hair, 0, 1.705, -0.111, 0.071, 0.062, 0.063, 14, 8);
      for (const side of [-1, 1])
        bar(hair, [side * 0.076, 1.665, 0.046], [side * 0.081, 1.594, 0.035], 0.012, 7, 0.003);
    } else if (curly) {
      for (let i = 0; i < 13; i++) {
        const t = (i * 2 * Math.PI) / 13;
        oval(hair, 0.068 * Math.sin(t), 1.703 + 0.009 * Math.cos(5 * t), 0.089 * Math.cos(t), 0.035, 0.04, 0.036, 7, 5);
      }
      oval(hair, 0, 1.741, 0, 0.082, 0.037, 0.092, 12);
    } else if (!dock) {
      // Rambut depan menembusi topi keselamatan.
      for (let i = 0; i < 5; i++)
        paint(
          new T.SphereGeometry(1, 10, 5)
            .scale(0.066 - i * 0.006, 0.025, 0.028)
            .rotateZ(0.32)
            .translate(-0.024 + i * 0.013, 1.707 + i * 0.007, 0.084 - i * 0.006),
          i % 2 ? 0x392b27 : hair,
        );
    }
  }
  if (bergaya) semuaGaya();
  else if (covered) tudung();
  else rambut(cut);
  bahagian = "badan";
  form(
    skin,
    [
      [1.591, 0.017, 0.012, 0.115],
      [1.6, 0.016, 0.017, 0.12],
      [1.636, 0.008, 0.008, 0.106],
    ],
    8,
  );
  oval(female ? 0xa14d49 : 0x87493f, 0, 1.562, 0.111, 0.021, 0.0038, 0.0034);
  const limbs = [];
  for (const s of [-1, 1]) {
    bahagian = "telinga";
    if (!covered) oval(skin, s * 0.084, 1.609, 0.004, 0.014, 0.026, 0.016);
    bahagian = "badan";
    paint(
      new T.SphereGeometry(1, 12, 6)
        .scale(0.016, 0.006, 0.0045)
        .rotateY(s * 0.43)
        .translate(s * 0.034, 1.624, 0.102),
      0xebd9c4,
    );
    bar(hair, [s * 0.02, 1.627, 0.108], [s * 0.05, 1.628, 0.095], 0.0015, 5);
    oval(hair, s * 0.034, 1.624, 0.106, 0.0061, 0.0061, 0.0038);
    oval(white, s * 0.034 - 0.001, 1.626, 0.109, 0.0019, 0.0019, 0.0015, 5, 3);
    bar(hair, [s * 0.015, 1.644, 0.109], [s * 0.041, 1.648, 0.101], female ? 0.0032 : 0.004);
    bar(hair, [s * 0.041, 1.648, 0.101], [s * 0.056, 1.644, 0.091], 0.003, 6, 0.001);
    bar(0x703933, [0, 1.565, 0.113], [s * 0.024, 1.568, 0.107], 0.002, 6, 0.001);
  }
  for (const s of [-1, 1]) {
    const x = s * 0.236;
    const arm = bone(`shoulder${s}`, [s * 0.194, 1.368, 0], chest);
    const radius = 0.061 + size * 0.01 - (female ? 0.005 : 0);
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
      0.145,
    );
    bands(sleeve, 16, [0, 1], trim);
    const cloth = covered || id === 5;
    const elbow = bone(`elbow${s}`, [x, 1.064, 0], arm);
    const lengan = (cloth) => {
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
        0.114,
      );
      if (cloth && !bergaya) bands(forearm, 12, [0, 1], shirt);
    };
    if (bergaya) {
      bahagian = "lengan-pendek";
      lengan(false);
      if (female) {
        bahagian = "lengan-panjang";
        lengan(true);
      }
      bahagian = "badan";
    } else lengan(cloth);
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
      0.055,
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
        0.04,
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
        [0.7, 0.073 + size * 0.01, 0.09, 0.01, a],
        [0.826, width * 0.475, depth * 0.79, -0.004, (s * width) / 2],
        [0.85, width * 0.5, depth * 0.94, -0.008, (s * width) / 2],
        [0.894, width, depth, -0.009],
        [0.947, width, depth, -0.009],
        [1.016, width - 0.018, depth - 0.008],
      ],
      n,
      0.15,
      (p, j, t) => {
        if (j < 11) return;
        const u = ((s === 1 ? t : -t) + Math.PI * 2) % (2 * Math.PI);
        const theta = T.MathUtils.clamp(
          (((u > Math.PI * 1.75 ? u - 2 * Math.PI : u) + Math.PI / 4) * 2) / 3,
          0,
          Math.PI,
        );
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
        trim,
        [a - 0.031, 0.133 - j * 0.008, 0.088 + j * 0.019],
        [a + 0.031, 0.133 - j * 0.008, 0.088 + j * 0.019],
        0.003,
        5,
      );
    limbs.push({ s, arm, elbow, wrist, thumb, fingers, tips, thigh, knee, ankle });
  }
  if (withBike) {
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
  }
  if (bergaya) {
    const nama = [...new Set(batches[0].map((g) => g.userData.bahagian))];
    return nama.map((n) => {
      const g = mergeGeometries(batches[0].filter((p) => p.userData.bahagian === n));
      g.name = n;
      return g;
    });
  }
  const bike = new T.Group();
  const objects = batches
    .filter((p) => p.length)
    .map((pieces, i) => {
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
      }
      return obj;
    });
  const actor = objects[0];
  const sole = v();
  function pose(mode, time) {
    hip.position.z = 0;
    const running = mode === "lari";
    const moving = mode !== "rehat";
    const phase = time * 2 * Math.PI * (running ? 1.46 : 0.94);
    const swing = moving ? Math.sin(phase) : 0;
    const tilt = running ? 0.17 : 0.045;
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
      thumb.rotation.y = -s * (running ? 0.41 : 0.15);
      fingers.rotation.z = -s * (running ? 1.02 : 0.29);
      tips.rotation.z = -s * (running ? 1.1 : 0.32);
      const p = phase + (s < 0 ? Math.PI : 0);
      const lift = Math.max(0, Math.cos(p - 0.15));
      const bend = moving ? (running ? 0.31 : 0.09) + (running ? 1.56 : 0.91) * lift ** 2 : 0.04;
      thigh.rotation.x = -(running ? 0.65 : 0.4) * swing * s - bend * 0.36;
      knee.rotation.x = bend;
      const pitch = moving ? 0.46 * lift - 0.19 * swing * s : 0;
      ankle.rotation.x = pitch - thigh.rotation.x - bend;
      arm.rotation.z = s * ((moving ? 0.063 : 0.014) + size * 0.055 + (female ? 0.035 : 0));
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
  return { actor, bike, objects, bones, limbs, hip, chest, head, size, female, pose, shirt };
}
