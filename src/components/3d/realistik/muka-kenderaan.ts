import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Lampu, gril dan lencana hadapan dilukis semula mengikut kedudukan dalam meter: tekstur asal hanya mempunyai
 * petak kasar di situ. Semua ukuran diambil daripada unjuran hadapan model; x ialah jarak dari garis tengah.
 */
export type Muka = {
  /** Hanya permukaan di hadapan z ini, supaya roda dan badan sisi tidak terkena. */
  z: number;
  /** Empat bucu lampu [x, y], ikut arah jam bermula dari dalam atas. Tiada bucu: lampu bulat mengikut mentol pertama. */
  lampu?: readonly [number, number, number, number, number, number, number, number];
  /** Pusat dua mentol [x, y, x, y] dan jejarinya. */
  mentol: readonly [number, number, number, number];
  jejari: number;
  /** Lampu isyarat jingga bermula dari x ini. */
  jingga?: number;
  /** [bawah, atas, separuh lebar bawah, separuh lebar atas, jarak antara bilah]. */
  gril?: readonly [number, number, number, number, number];
  /** Bahagian bukan cat di bawah ketinggian ini diberi bilah mendatar juga. */
  bawah?: number;
  /** [tinggi, jejari]. */
  lencana?: readonly [number, number];
  /** Kemasan hitam di hujung tingkap depan: hujung [z, y], garis atas [z, y], garis bawah [z, y], mula kaca z, had |x|. */
  kemasan?: readonly [number, number, number, number, number, number, number, number];
  /** Lubang pada cat di garis tengah yang ditampal: [y, jejari]. */
  tampal?: readonly [number, number];
};

const MUKA: Readonly<Record<string, Muka>> = {
  hatchback: {
    z: 1.55,
    lampu: [0.42, 0.7, 0.69, 0.757, 0.69, 0.632, 0.42, 0.617],
    mentol: [0.5, 0.66, 0.607, 0.688],
    jejari: 0.042,
    gril: [0.617, 0.7, 0.42, 0.42, 0.021],
    bawah: 0.42,
    lencana: [0.66, 0.05],
  },
  sedan: {
    z: 1.75,
    lampu: [0.385, 0.66, 0.68, 0.768, 0.722, 0.62, 0.4, 0.603],
    mentol: [0.49, 0.645, 0.605, 0.683],
    jejari: 0.046,
    jingga: 0.67,
    gril: [0.525, 0.735, 0.24, 0.35, 0.042],
    bawah: 0.42,
    lencana: [0.632, 0.056],
  },
  teksi: {
    z: 1.7,
    lampu: [0.33, 0.812, 0.735, 0.812, 0.745, 0.655, 0.325, 0.655],
    mentol: [0.412, 0.733, 0.556, 0.733],
    jejari: 0.064,
    jingga: 0.64,
    gril: [0.655, 0.812, 0.315, 0.32, 0.026],
    lencana: [0.733, 0.052],
  },
  van: {
    z: 1.95,
    lampu: [0.42, 0.75, 0.69, 0.905, 0.735, 0.7, 0.44, 0.672],
    mentol: [0.532, 0.734, 0.65, 0.79],
    jejari: 0.056,
    lencana: [0.747, 0.09],
    kemasan: [1.6, 1.014, 1.342, 1.335, 1, 1.1145, 1.395, 0.97],
    tampal: [1.915, 0.09],
  },
  lori: {
    z: 2.9,
    mentol: [0.68, 0.989, 0.68, 0.989],
    jejari: 0.126,
    gril: [0.822, 0.913, 0.48, 0.49, 0.03],
    lencana: [1.1, 0.062],
  },
  suv: {
    z: 1.85,
    lampu: [0.455, 1.045, 0.735, 1.052, 0.748, 0.945, 0.462, 0.945],
    mentol: [0.538, 0.995, 0.645, 0.997],
    jejari: 0.036,
    gril: [0.757, 1.045, 0.365, 0.4, 0.036],
    lencana: [0.9, 0.062],
  },
  "van-kecil": {
    z: 1.9,
    lampu: [0.595, 1.145, 0.805, 1.152, 0.858, 0.9, 0.54, 0.877],
    mentol: [0.69, 0.955, 0.71, 1.075],
    jejari: 0.058,
    gril: [0.882, 1.003, 0.36, 0.465, 0.03],
    lencana: [0.94, 0.06],
  },
};
const TIADA: Muka = { z: 99, mentol: [0, 0, 0, 0], jejari: 1 };

export function seragamMuka(nama: string) {
  const m = MUKA[nama] ?? TIADA;
  const [a, b, c, d, e, f, g, h] = m.lampu ?? [0, 0, 0, 0, 0, 0, 0, 0];
  const [k0, k1, k2, k3, k4, k5, k6, k7] = m.kemasan ?? [0, 0, 1, 1, 1, 0, 99, 0];
  const [g0, g1, g2, g3, g4] = m.gril ?? [0, 0, 0, 0, 1];
  return {
    mukaZ: { value: m.z },
    lampuA: { value: new THREE.Vector4(a, b, c, d) },
    lampuB: { value: new THREE.Vector4(e, f, g, h) },
    mentol: { value: new THREE.Vector4(...m.mentol) },
    // jejari mentol, mula jingga, had gril bawah, jarak bilah
    mukaUkur: { value: new THREE.Vector4(m.jejari, m.jingga ?? 9, m.bawah ?? -9, g4) },
    gril: { value: new THREE.Vector4(g0, g1, g2, g3) },
    lencana: { value: new THREE.Vector2(...(m.lencana ?? [0, 0])) },
    kemasanA: { value: new THREE.Vector4(k0, k1, k2, k3) },
    kemasanB: { value: new THREE.Vector4(k4, k5, k6, k7) },
    tampal: { value: new THREE.Vector2(...(m.tampal ?? [0, 0])) },
  };
}

export const MUKA_ATAS = `
  uniform float mukaZ; uniform vec4 lampuA, lampuB, mentol, mukaUkur, gril, kemasanA, kemasanB; uniform vec2 lencana, tampal;
  float kMentol, kKrom, kDatar;
  float tepiSisi(vec2 p, vec2 a, vec2 b) { vec2 e = normalize(b - a); return dot(p - a, vec2(-e.y, e.x)); }
  float segiEmpat(vec2 p, vec2 a, vec2 b, vec2 c, vec2 d) {
    vec2 m = max(vec2(tepiSisi(p, a, b), tepiSisi(p, c, d)), vec2(tepiSisi(p, b, c), tepiSisi(p, d, a))) + 0.02;
    return length(max(m, 0.0)) + min(max(m.x, m.y), 0.0) - 0.02;
  }`;

/** Dijalankan sebelum kaca dibuang: kemasan hujung tingkap ialah plastik pejal bergaris lurus, bukan kaca. */
export const MUKA_SISI = `
      float kKemasan = 0.0, kTampal = 0.0;
      if (gl_FrontFacing && vP.z > kemasanB.z && abs(vP.x) < kemasanB.w) {
        // Cermin sisi berada di z yang sama dengan hujung kaca; ia tidak ditampal.
        vec2 q = vP.zy;
        float atas = -tepiSisi(q, kemasanA.xy, kemasanA.zw), bawah = tepiSisi(q, kemasanA.xy, kemasanB.xy);
        float d = max(atas, bawah), aa = fwidth(vP.y) * 0.7 + 0.0006;
        if (d < 0.05) { kKemasan = 1.0 - smoothstep(-aa, aa, d); kTampal = (1.0 - kKemasan) * step(kemasanB.z + 0.045, vP.z); }
      }
      if (gl_FrontFacing && vP.z > 0.5 && length(vec2(vP.x, vP.y - tampal.x)) < tampal.y) kTampal = 1.0;
      if (kKemasan + kTampal > 0.0) tp = vec4(0.0, tp.g, 0.0, mix(0.25, 1.0, kTampal));`;

/** Dijalankan sebelum cat dicampur: menetapkan semula kLampu dan kCat. `mukaRata` membuang tekstur asal di bawah cat. */
export const MUKA_TOPENG = `
      kMentol = 0.0; kKrom = 0.0; kDatar = 0.0;
      float kGril = 0.0, mukaRata = 0.0, dLampu = 1.0, dGril = 1.0, aaMuka = 0.001;
      bool muka = vP.z > mukaZ && gl_FrontFacing;
      vec2 pm = vec2(abs(vP.x), vP.y);
      if (muka) {
        aaMuka = fwidth(vP.y) * 0.7 + 0.0006;
        dLampu = lampuA.x > 0.0 ? segiEmpat(pm, lampuA.xy, lampuA.zw, lampuB.xy, lampuB.zw) : length(pm - mentol.xy) - mukaUkur.x;
        float kLampuBaharu = 1.0 - smoothstep(-aaMuka, aaMuka, dLampu);
        if (gril.y > 0.0) {
          dGril = segiEmpat(pm, vec2(-0.2, gril.y), vec2(gril.w, gril.y), vec2(gril.z, gril.x), vec2(-0.2, gril.x));
          kGril = (1.0 - smoothstep(-aaMuka, aaMuka, dGril)) * (1.0 - kLampuBaharu);
          mukaRata = 1.0 - smoothstep(0.02, 0.035, dGril);
        }
        mukaRata = max(max(mukaRata, kLampu), 1.0 - smoothstep(0.012, 0.03, dLampu));
        kCat = max(kCat, mukaRata) * (1.0 - kLampuBaharu) * (1.0 - kGril);
        kLampu = kLampuBaharu;
      }
      mukaRata = max(mukaRata, kTampal);`;

/** Dijalankan selepas cat dicampur. */
export const MUKA_WARNA = `
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018), kKemasan);
      kDatar = max(kKemasan, kTampal);
      if (muka) {
        if (kLampu > 0.0) {
          // Rumah lampu gelap, reflektor krom dan mentol di belakang kanta jernih.
          float e1 = length(pm - mentol.xy) / mukaUkur.x, e2 = length(pm - mentol.zw) / mukaUkur.x;
          float e = min(e1, e2), aaE = aaMuka / mukaUkur.x + 0.01;
          vec3 isi = vec3(0.075, 0.08, 0.088) + 0.07 * smoothstep(-0.012, -0.004, dLampu);
          isi = mix(isi, vec3(0.62, 0.2, 0.02), smoothstep(-aaMuka, aaMuka, pm.x - mukaUkur.y));
          float dish = 1.0 - smoothstep(1.0 - aaE, 1.0, e);
          float alur = 0.85 + 0.15 * sin(vP.x * 420.0) * (1.0 - smoothstep(0.002, 0.006, aaMuka));
          vec3 pantul = mix(vec3(0.92), vec3(0.3, 0.32, 0.35), smoothstep(0.12, 0.8, e)) * alur;
          pantul = mix(pantul, vec3(0.8), smoothstep(0.8 - aaE, 0.8, e));
          pantul = mix(pantul, vec3(0.14), smoothstep(0.06, 0.0, abs(e - 0.79)) * 0.8);
          isi = mix(isi, pantul, dish);
          diffuseColor.rgb = mix(diffuseColor.rgb, isi, kLampu);
          kMentol = dish * kLampu * smoothstep(0.85, 0.5, e);
          kKrom = dish * kLampu * smoothstep(0.8 - aaE, 0.8, e);
        }
        float bilah = kGril;
        if (vP.y < mukaUkur.z) {
          // Topeng asal berbintik di sini; purata kawasan sekeliling memberi tepi yang bersih.
          float cat = clamp((texture2D(topeng, vMapUv, 3.0).a - 0.25) / 0.75, 0.0, 1.0);
          bilah = max(bilah, (1.0 - smoothstep(0.45, 0.7, cat)) * (1.0 - kLampu));
          kCat *= 1.0 - bilah;
        }
        if (bilah > 0.0) {
          float s = abs(fract((vP.y - gril.x) / mukaUkur.w) - 0.5) * 2.0, aaS = min(aaMuka * 2.0 / mukaUkur.w, 1.0);
          float palang = mix(smoothstep(0.62 - aaS, 0.62 + aaS, s), 0.38, smoothstep(0.5, 1.0, aaS));
          float bingkai = kGril * smoothstep(-0.011 - aaMuka, -0.011, dGril);
          palang = max(palang * (kGril > 0.5 ? 1.0 : 0.25), bingkai);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.012), vec3(0.55), palang), bilah);
          kKrom = max(kKrom, palang * bilah * step(0.5, kGril));
          kDatar = bilah;
        }
        if (lencana.y > 0.0) {
          // Kotak parsel Misi Kurir dalam gelang krom.
          vec2 q = vec2(vP.x, vP.y - lencana.x) / lencana.y;
          float jejari = length(q), aa = aaMuka / lencana.y + 0.02;
          if (jejari < 1.15) {
            float enam = jejari * cos(mod(atan(q.x, q.y), 1.0471976) - 0.5235988);
            float jari = min(q.y < 0.0 ? abs(q.x) : 9.0, q.y > 0.0 ? abs(abs(q.x) * 0.5 - q.y * 0.8660254) : 9.0);
            float garis = min(abs(enam - 0.56), enam < 0.56 ? jari : 9.0);
            float krom = max(1.0 - smoothstep(0.06, 0.06 + aa, garis), smoothstep(0.84 - aa, 0.84, jejari));
            float dalam = 1.0 - smoothstep(1.08 - aa, 1.08, jejari);
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.02), vec3(0.72), krom), dalam);
            kCat *= 1.0 - dalam;
            kKrom = mix(kKrom, krom, dalam);
            kDatar = max(kDatar, dalam);
          }
        }
        kDatar = max(kDatar, max(kLampu, mukaRata * 0.8));
      }`;
export const MUKA_KASAR = `
      roughnessFactor = mix(roughnessFactor, 0.35, max(kLampu * float(muka), kDatar * (1.0 - kCat)));
      metalnessFactor *= 1.0 - max(kLampu * float(muka), kDatar);
      roughnessFactor = mix(roughnessFactor, 0.2, kKrom); metalnessFactor = mix(metalnessFactor, 0.9, kKrom);`;
/** Peta normal asal membuat panel cat berombak; garis pintunya sudah dilukis daripada warna. */
export const MUKA_NORMAL =
  "normal = normalize(mix(normal, nonPerturbedNormal, max(kDatar, gl_FrontFacing ? kCat * 0.75 : 0.0)));";

/** Bonjolan di sekitar lubang yang ditampal diratakan pada satah cat di sekelilingnya. */
export function ratakanTampal(g: THREE.BufferGeometry, nama: string) {
  const tampal = MUKA[nama]?.tampal;
  if (!tampal) return;
  const [y0, r] = tampal;
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const dalam: number[] = [];
  const keliling: number[] = [];
  for (let i = 0; i < p.count; i++) {
    if (p.getZ(i) < 0.5) continue;
    const d = Math.hypot(p.getX(i), p.getY(i) - y0);
    if (d < r) dalam.push(i);
    else if (d < r * 3) keliling.push(i);
  }
  if (keliling.length < 3) return;
  const purata = (f: (i: number) => number) => keliling.reduce((j, i) => j + f(i), 0) / keliling.length;
  const [yp, zp] = [purata((i) => p.getY(i)), purata((i) => p.getZ(i))];
  const ragam = purata((i) => (p.getY(i) - yp) ** 2) || 1;
  const cerun = purata((i) => (p.getY(i) - yp) * (p.getZ(i) - zp)) / ragam;
  const hadap = new THREE.Vector3(
    0,
    purata((i) => n.getY(i)),
    purata((i) => n.getZ(i)),
  ).normalize();
  for (const i of dalam) {
    p.setZ(i, zp + cerun * (p.getY(i) - yp));
    n.setXYZ(i, hadap.x, hadap.y, hadap.z);
  }
}

/** Bampar, gelang lampu dan dinding katil lori: bentuk asalnya berkedut, jadi ia ditutup dengan geometri yang bersih. */
export function tambahMukaLori(g: THREE.BufferGeometry, ringan: boolean): THREE.BufferGeometry {
  const { mentol, jejari } = MUKA.lori;
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  const cari = (syarat: (x: number, y: number) => boolean) => {
    let z = 0;
    for (let i = 0; i < p.count; i++) if (p.getZ(i) > z && syarat(Math.abs(p.getX(i)), p.getY(i))) z = p.getZ(i);
    return z;
  };
  const zLampu = cari((x, y) => Math.hypot(x - mentol[0], y - mentol[1]) < jejari * 0.95);
  const zBampar = cari((x, y) => x < 0.7 && y > 0.48 && y < 0.66);
  /** Bucu asal terdekat; warnanya dipinjam oleh bahagian baharu. */
  const bucu = (x: number, y: number, z: number) => {
    let [i0, terbaik] = [0, Number.POSITIVE_INFINITY];
    for (let i = 0; i < p.count; i++) {
      const j = Math.hypot(p.getX(i) - x, p.getY(i) - y, (p.getZ(i) - z) * 0.3);
      if (j < terbaik) [i0, terbaik] = [i, j];
    }
    return i0;
  };
  const gelap = bucu(0, 0.866, 3.2);
  const rangka = bucu(1.02, 1.03, 0.4);
  const panel = bucu(1, 1.62, -2.4);

  const tambahan: [THREE.BufferGeometry, number][] = [];
  for (const s of [-1, 1])
    tambahan.push([
      new THREE.LatheGeometry(
        [
          [jejari * 1.03, -0.09],
          [jejari * 1.02, 0.014],
          [jejari * 0.95, 0.024],
          [jejari * 0.85, 0.018],
          [jejari * 0.8, 0.004],
          [jejari * 0.5, 0.02],
          [0, 0.028],
        ].map(([r, y]) => new THREE.Vector2(r, y)),
        ringan ? 14 : 28,
      )
        .rotateX(Math.PI / 2)
        .translate(s * mentol[0], mentol[1], zLampu),
      gelap,
    ]);
  const laluan = [
    [0.885, -0.5],
    [0.885, -0.16],
    [0.862, -0.085],
    [0.81, -0.035],
    [0.7, -0.008],
    [0, 0],
  ];
  const penuh = [
    ...laluan,
    ...laluan
      .slice(0, -1)
      .reverse()
      .map(([x, z]) => [-x, z]),
  ];
  const profil = [
    [-0.02, 0.455],
    [0.028, 0.46],
    [0.038, 0.485],
    [0.038, 0.635],
    [0.028, 0.66],
    [-0.02, 0.665],
  ];
  const titik: number[] = [];
  const indeks: number[] = [];
  penuh.forEach(([x, z], i) => {
    const [x0, z0] = penuh[Math.max(0, i - 1)];
    const [x1, z1] = penuh[Math.min(penuh.length - 1, i + 1)];
    const l = Math.hypot(x1 - x0, z1 - z0);
    const [nx, nz] = [(z1 - z0) / l, -(x1 - x0) / l];
    for (const [keluar, y] of profil) titik.push(x + nx * keluar, y, zBampar + z + nz * keluar);
    if (i)
      for (let j = 1; j < profil.length; j++) {
        const a = i * profil.length + j;
        const b = a - profil.length;
        indeks.push(b - 1, a - 1, b, b, a - 1, a);
      }
  });
  const bampar = new THREE.BufferGeometry();
  bampar.setAttribute("position", new THREE.Float32BufferAttribute(titik, 3));
  bampar.setIndex(indeks);
  bampar.computeVertexNormals();
  tambahan.push([bampar, gelap]);

  // Dinding katil: plat rata, palang mendatar dan tiang timbul.
  // Muka luar palang dikecilkan supaya tepinya serong: tepi mendatar yang nipis berkelip dari jauh.
  const kotak = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, warna = rangka) => {
    const k = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const q = k.attributes.position;
    for (let i = 0; i < q.count; i++)
      if (warna === rangka && (Math.abs(q.getX(i)) > 1.055 || q.getZ(i) < -3.35))
        q.setY(i, q.getY(i) + Math.sign((y0 + y1) / 2 - q.getY(i)) * 0.016);
    k.computeVertexNormals();
    tambahan.push([k, warna]);
  };
  const palang = [
    [0.985, 1.065],
    [1.47, 1.51],
    [1.7, 1.758],
  ];
  for (const s of [-1, 1]) {
    const sisi = (a: number, b: number, y0: number, y1: number, z0: number, z1: number, warna = rangka) =>
      kotak(Math.min(s * a, s * b), Math.max(s * a, s * b), y0, y1, z0, z1, warna);
    sisi(0.99, 1.038, 0.99, 1.75, -3.32, 1.37, panel);
    for (const [y0, y1] of palang) sisi(1.03, 1.085, y0, y1, -3.32, 1.37);
    for (const z of [1.32, -0.35, -1.51, -3.27]) sisi(1.03, 1.08, 1.06, 1.71, z - 0.05, z + 0.05);
    kotak(s * 1.01 - 0.05, s * 1.01 + 0.05, 1.06, 1.71, -3.374, -3.3);
  }
  kotak(-1.038, 1.038, 0.99, 1.75, -3.328, -3.27, panel);
  for (const [y0, y1] of palang) kotak(-1.085, 1.085, y0, y1, -3.38, -3.3);

  const semua = tambahan.map(([t, contoh]) => {
    const n = t.attributes.position.count;
    const baharu = new THREE.BufferGeometry();
    for (const [nama, a] of Object.entries(g.attributes)) {
      const isi = new (a.array.constructor as new (n: number) => THREE.TypedArray)(n * a.itemSize);
      const b = new THREE.BufferAttribute(isi, a.itemSize, a.normalized);
      const sumber = nama === "position" || nama === "normal" ? t.attributes[nama] : null;
      for (let i = 0; i < n; i++)
        for (let k = 0; k < a.itemSize; k++)
          b.setComponent(i, k, sumber ? sumber.getComponent(i, k) : (nama === "uv" ? uv : a).getComponent(contoh, k));
      baharu.setAttribute(nama, b);
    }
    baharu.setIndex(t.index);
    return baharu;
  });
  return mergeGeometries([g, ...semua]) ?? g;
}
