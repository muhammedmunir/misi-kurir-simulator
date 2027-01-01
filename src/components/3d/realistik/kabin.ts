/** Bahagian dalam kereta yang dilukis dengan kod mengikut ukuran setiap model: papan pemuka, bolong angin, tiang dan pintu. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { binaPapan, letakPapan } from "../papan-pemuka";
import type { RideFit } from "../ride-fit";
import { seragam, suntik } from "./bahan";
import { Ayunan, barangKabin, wauKecil } from "./barang-pemandu";
import { TENGAH } from "./cermin";
import { BUKAAN, DATA, type NamaModel } from "./kenderaan";
import { KABIN } from "./kenderaan-ukuran";

type Ukuran = NonNullable<RideFit["cabin"]>;
type Titik = [a: number, b: number];

/** Dua nada plastik setiap kelas kenderaan: gelap di atas supaya tidak memantul pada cermin, lebih cerah di bawah. */
interface Warna {
  atas: string;
  muka: string;
  bawah: string;
  kain: string;
  bumbung: string;
  tiang: string;
}
const RUPA: Record<string, Warna> = {
  hatchback: {
    atas: "#2c2e30",
    muka: "#36383a",
    bawah: "#4d4d4b",
    kain: "#6d6a64",
    bumbung: "#a9a79f",
    tiang: "#8f8d86",
  },
  sedan: { atas: "#2a2b2d", muka: "#3a3937", bawah: "#8d8271", kain: "#a19684", bumbung: "#b3ab9c", tiang: "#a39b8b" },
  van: { atas: "#4a4d4f", muka: "#55585a", bawah: "#626567", kain: "#6f7274", bumbung: "#aaa89f", tiang: "#96958d" },
  lori: { atas: "#5b5f61", muka: "#73777a", bawah: "#7e8285", kain: "#686c6f", bumbung: "#a5a8a8", tiang: "#8b8f90" },
};
const BOLONG = "#0b0c0d";
const PERAK = "#9aa0a4";

const cat = (g: THREE.BufferGeometry, hex: string) => {
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const w = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(w, i * 3);
  const h = g.index ? g.toNonIndexed() : g;
  if (h !== g) {
    g.dispose();
    return cat(h, hex);
  }
  for (const nama of Object.keys(h.attributes)) if (nama !== "position" && nama !== "normal") h.deleteAttribute(nama);
  h.setAttribute("color", new THREE.BufferAttribute(w, 3));
  return h;
};

/** Poligon dengan penjuru bulat. */
function bentuk(titik: Titik[], jejari: number) {
  const s = new THREE.Shape();
  const n = titik.length;
  const ke = ([a, b]: Titik, [c, d]: Titik, r: number): Titik => {
    const p = Math.hypot(c - a, d - b);
    const t = Math.min(r, p * 0.45) / p;
    return [a + (c - a) * t, b + (d - b) * t];
  };
  titik.forEach((p, i) => {
    const masuk = ke(p, titik[(i + n - 1) % n], jejari);
    const keluar = ke(p, titik[(i + 1) % n], jejari);
    if (i) s.lineTo(...masuk);
    else s.moveTo(...masuk);
    s.quadraticCurveTo(...p, ...keluar);
  });
  s.closePath();
  return s;
}

/** Keratan [z, y] yang dipanjangkan merentas kabin dari x = -separuh hingga +separuh. */
function lintang(keratan: Titik[], jejari: number, separuh: number, bucu = 0.008, ruas = 1) {
  const g = new THREE.ExtrudeGeometry(bentuk(keratan, jejari), {
    depth: separuh * 2 - bucu * 2,
    bevelSize: bucu,
    bevelThickness: bucu,
    bevelSegments: 2,
    curveSegments: 6,
    steps: ruas,
  });
  return toCreasedNormals(g.rotateY(-Math.PI / 2).translate(separuh - bucu, 0, 0), 0.7);
}

const kotak = (w: number, h: number, d: number, r: number) =>
  // Bucu di bawah 7 mm hanya beberapa piksel dari tempat duduk, jadi satu serong memadai.
  new RoundedBoxGeometry(w, h, d, r < 0.007 ? 1 : 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

const batang = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1 = r0) => {
  const arah = b.clone().sub(a);
  return new THREE.CylinderGeometry(r1, r0, arah.length(), 14)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), arah.clone().normalize()))
    .translate(...a.clone().add(b).multiplyScalar(0.5).toArray());
};

/** Bolong angin: bingkai, ruang gelap dan bilah mendatar. Muka menghadap pemandu (-z). */
function bolong(x: number, y: number, z: number, w: number, h: number, WARNA: Warna) {
  const luar = bentuk(
    [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ],
    0.014,
  );
  const t = 0.007;
  luar.holes.push(
    bentuk(
      [
        [-w / 2 + t, -h / 2 + t],
        [-w / 2 + t, h / 2 - t],
        [w / 2 - t, h / 2 - t],
        [w / 2 - t, -h / 2 + t],
      ],
      0.009,
    ),
  );
  const bingkai = new THREE.ExtrudeGeometry(luar, {
    depth: 0.012,
    bevelSize: 0.002,
    bevelThickness: 0.002,
    bevelSegments: 2,
    curveSegments: 5,
  }).translate(0, 0, -0.01);
  const n = 4;
  return {
    perak: [cat(toCreasedNormals(bingkai, 0.7).translate(x, y, z), PERAK)],
    kusam: [
      cat(new THREE.PlaneGeometry(w - t, h - t).rotateY(Math.PI).translate(x, y, z - 0.001), BOLONG),
      ...Array.from({ length: n }, (_, i) =>
        cat(
          kotak(w - t * 2, 0.0035, 0.014, 0.0015)
            .rotateX(0.35)
            .translate(x, y + ((i + 0.5) / n - 0.5) * (h - t * 2), z - 0.006),
          WARNA.atas,
        ),
      ),
      cat(kotak(0.007, h - t * 2, 0.016, 0.002).translate(x, y, z - 0.007), WARNA.muka),
    ],
  };
}

/** Pintu dalam: panel, tempat letak tangan, sisipan kain dan pemegang. */
function pintuDalam(k: Ukuran, sisi: number, tingkap: number[], tiangZ: number, WARNA: Warna) {
  const x = sisi * (k.edge - 0.085);
  const [depan, belakang] = [tiangZ + 0.02, tingkap[3] - 0.12];
  const atas = Math.min(tingkap[0], tingkap[1]) - 0.012;
  const bawah = k.hip - 0.12;
  const tengah = (depan + belakang) / 2;
  const panel = new THREE.ExtrudeGeometry(
    bentuk(
      [
        [belakang, bawah],
        [depan, bawah],
        [depan, atas - 0.01],
        [belakang, atas],
      ],
      0.03,
    ),
    { depth: 0.03, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 6 },
  )
    .rotateY(-Math.PI / 2)
    .translate(x + (sisi > 0 ? 0.045 : -0.015), 0, 0);
  const dalam = x - sisi * 0.014;
  const lengan = k.wheelY - 0.17;
  return {
    kusam: [
      cat(toCreasedNormals(panel, 0.7), WARNA.bawah),
      cat(
        kotak(0.012, 0.13, (depan - belakang) * 0.62, 0.005).translate(dalam, lengan + 0.12, tengah - 0.03),
        WARNA.kain,
      ),
      cat(
        kotak(0.075, 0.045, (depan - belakang) * 0.6, 0.02).translate(dalam - sisi * 0.02, lengan, tengah - 0.02),
        WARNA.atas,
      ),
    ],
    perak: [cat(kotak(0.012, 0.018, 0.1, 0.006).translate(dalam - sisi * 0.012, lengan + 0.115, depan - 0.24), PERAK)],
  };
}

/**
 * Matahari masuk melalui cermin depan dan tingkap pintu sahaja: sinar dari setiap titik diuji terhadap bukaan sebenar,
 * jadi tompok cahaya bergerak apabila kereta membelok. Langit pula hanya menerangi bahagian yang tinggi.
 */
const CAHAYA_KABIN = `
  uniform vec4 bukaDepan, bukaSisi; uniform vec2 bukaTiang; uniform vec3 suryaKabin; uniform vec4 ruangKabin;
  uniform vec4 teduhTatal, teduhMeter;
  float dekatKotak(vec2 p, vec4 k) { vec2 d = max(abs(p - k.xy) - k.zw, 0.0); return exp(-length(d) * 16.0); }
  /** Teduhan sentuhan: di bawah bibir papan pemuka, dan pada pad di sekeliling meter dan panel tengah. */
  float teduhPapan(vec3 p, float tegak) {
    float pad = smoothstep(0.5, 0.85, tegak) * step(teduhMeter.y - 0.04, p.z);
    float a = 1.0 - pad * 0.6 * max(dekatKotak(p.xz, teduhTatal), dekatKotak(p.xz, teduhMeter));
    float bawahBibir = smoothstep(0.165, 0.175, p.z - ruangKabin.w);
    return a * mix(1.0, mix(0.42, 1.0, smoothstep(0.0, 0.09, ruangKabin.z - p.y)), bawahBibir * step(p.y, ruangKabin.z + 0.004));
  }
  varying vec3 vP;
  // Kemasan yang memantulkan cahaya di dalam kabin meneutralkan biru langit.
  const vec3 HANGAT = vec3(1.07, 1.0, 0.92);
  float dalamJulat(float v, float a, float b) { return smoothstep(a - 0.012, a + 0.012, v) * (1.0 - smoothstep(b - 0.012, b + 0.012, v)); }
  float suryaMasuk(vec3 p) {
    vec3 s = suryaKabin;
    // Satah cermin depan melalui (bawah, kaca) dan (atas, tiang atas).
    float zAtas = bukaTiang.x + bukaTiang.y * (bukaDepan.y - bukaDepan.x) + 0.12;
    vec2 n = normalize(vec2(ruangKabin.y - zAtas, bukaDepan.y - bukaDepan.x));
    float kelajuan = dot(s.yz, n);
    float t = dot(vec2(bukaDepan.x, ruangKabin.y) - p.yz, n) / (abs(kelajuan) < 1e-3 ? 1e-3 : kelajuan);
    vec3 q = p + s * t;
    float lebar = mix(bukaDepan.z, bukaDepan.w, (q.y - bukaDepan.x) / (bukaDepan.y - bukaDepan.x));
    float masuk = step(0.0, t) * step(1e-3, kelajuan) * dalamJulat(q.y, bukaDepan.x, bukaDepan.y) * dalamJulat(q.x, -lebar, lebar);
    t = (sign(s.x) * ruangKabin.x - p.x) / (abs(s.x) < 1e-3 ? 1e-3 : s.x);
    q = p + s * t;
    float tiang = bukaTiang.x + bukaTiang.y * (q.y - bukaDepan.x);
    return max(masuk, step(0.0, t) * step(1e-3, abs(s.x)) * dalamJulat(q.y, bukaSisi.x, bukaSisi.z) * dalamJulat(q.z, bukaSisi.w, tiang));
  }`;

/** `butir` ialah kekasaran urat plastik. */
export function bahanKabin(
  k: Ukuran,
  nama: string,
  surya: { value: THREE.Vector3 },
  asal: THREE.MeshStandardMaterial,
  butir = 0,
) {
  const { depan, sisi, tiang } = BUKAAN[nama];
  const papan = letakPapan(nama, k);
  const bahan = suntik(asal, {
    salji: false,
    seragam: {
      suryaKabin: surya,
      bukaDepan: { value: new THREE.Vector4(...depan) },
      bukaSisi: { value: new THREE.Vector4(...sisi) },
      bukaTiang: { value: new THREE.Vector2(...tiang) },
      ruangKabin: { value: new THREE.Vector4(k.edge - 0.04, KABIN[nama].kaca, k.wheelY, k.wheelZ) },
      teduhTatal: { value: new THREE.Vector4(papan.tatal.x, papan.tatal.z + 0.03, papan.tatal.separuh, 0.05) },
      teduhMeter: { value: new THREE.Vector4(k.x, papan.dail.z + 0.01, 0.165, 0.05) },
    },
    bucuAtas: "varying vec3 vP;",
    bucu: `{ vec4 pk = vec4(position, 1.0);
      #ifdef USE_INSTANCING
        pk = instanceMatrix * pk;
      #endif
      vP = (modelMatrix * pk).xyz; }`,
    atas: CAHAYA_KABIN,
    normal: butir
      ? `{ float dekat = 1.0 - smoothstep(0.0005, 0.0025, fwidth(vP.x) + fwidth(vP.y) + fwidth(vP.z));
          vec3 q = vP * 620.0; normal = normalize(normal + ${butir.toFixed(3)} * dekat * (vec3(bunyi(q.xz), bunyi(q.zy + 7.0), bunyi(q.xy + 13.0)) - 0.5)); }`
      : "",
  });
  const susun = bahan.onBeforeCompile;
  bahan.onBeforeCompile = (p, gl) => {
    susun.call(bahan, p, gl);
    // `vP` mestilah dalam ruang kenderaan, bukan ruang dunia atau ruang bahagian yang berputar.
    p.uniforms.keKabin = keKabin;
    p.vertexShader = p.vertexShader
      .replace("varying vec3 vP;", "varying vec3 vP; uniform mat4 keKabin;")
      .replace("vP = (modelMatrix", "vP = (keKabin * modelMatrix");
    p.fragmentShader = p.fragmentShader.replace(
      "#include <lights_fragment_end>",
      `#include <lights_fragment_end>
      { float m = suryaMasuk(vP) * mix(1.0, teduhPapan(vP, vNW.y), 0.4); reflectedLight.directDiffuse *= m; reflectedLight.directSpecular *= m;
        float langit = mix(0.5, 1.25, smoothstep(ruangKabin.z - 0.45, ruangKabin.z + 0.1, vP.y)) * teduhPapan(vP, vNW.y);
        reflectedLight.indirectDiffuse *= langit * HANGAT; reflectedLight.indirectSpecular *= langit * 0.7 * HANGAT; }`,
    );
  };
  const kunci = bahan.customProgramCacheKey();
  bahan.customProgramCacheKey = () => `kabin ${kunci}`;
  return bahan;
}
/** Ruang dunia ke ruang kenderaan pemain; hanya satu kabin wujud pada satu masa. */
const keKabin = { value: new THREE.Matrix4() };

/** Lapisan tiang depan yang terbentang tepat antara tepi cermin depan dengan tepi tingkap, dan cembung ke dalam. */
function lapikTiang(tepi: readonly number[][], sisi: number) {
  const [bawah, atas] = [tepi[0], tepi[tepi.length - 1]];
  const [b1, a1] = [tepi[1], tepi[tepi.length - 2]];
  const sambung = (p: number[], q: number[], jauh: number) => p.map((v, i) => v + ((v - q[i]) * jauh) / (p[0] - q[0]));
  // Hujungnya masuk ke bawah papan pemuka dan ke atas lapik bumbung.
  const baris = [sambung(bawah, b1, -0.14), ...tepi, sambung(atas, a1, 0.05)];
  const keratan = [
    [0, 0.003],
    [0.12, 0.014],
    [0.3, 0.024],
    [0.5, 0.029],
    [0.72, 0.026],
    [0.94, 0.016],
    [1.03, 0.002],
  ];
  const titik = baris.flatMap(([y, xk, zk, xt, zt]) => {
    const jarak = Math.hypot(xt - xk, zt - zk);
    const [nx, nz] = [(zt - zk) / jarak, (xk - xt) / jarak];
    return keratan.flatMap(([t, d]) => [sisi * (xk + (xt - xk) * t + nx * d), y, zk + (zt - zk) * t + nz * d]);
  });
  const n = keratan.length;
  const indeks: number[] = [];
  for (let k = 0; k < baris.length - 1; k++)
    for (let i = 0; i < n - 1; i++) {
      const a = k * n + i;
      if (sisi > 0) indeks.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      else indeks.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(titik, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((titik.length / 3) * 2), 2));
  g.setIndex(indeks);
  g.computeVertexNormals();
  return g;
}

export function binaKabin(k: Ukuran, nama: string) {
  const { depan, sisi, tiang } = BUKAAN[nama];
  const { kaca, lengkung = 0 } = KABIN[nama];
  const WARNA = RUPA[nama];
  const surya = { value: new THREE.Vector3(0, 1, 0) };
  const kusam: THREE.BufferGeometry[] = [];
  const perak: THREE.BufferGeometry[] = [];
  const [x, y, z] = [k.x, k.wheelY, k.wheelZ];
  const separuh = k.edge - 0.1;
  const bibir = { z: z + 0.15, y: y + 0.035 };

  // Badan kereta menyempit di pangkal cermin depan, jadi hujung hadapan pad turut menyempit dan mengikut lengkung kacanya.
  const sempit = (g: THREE.BufferGeometry) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = THREE.MathUtils.smoothstep(p.getZ(i), bibir.z, tiang[0]);
      const had = THREE.MathUtils.lerp(separuh, Math.min(separuh, depan[2] - 0.01), t);
      const px = THREE.MathUtils.clamp(p.getX(i), -had, had);
      const undur = lengkung * Math.abs(px) ** 2.7 * THREE.MathUtils.smoothstep(p.getZ(i), bibir.z, kaca - 0.02);
      p.setXYZ(i, px, p.getY(i), Math.max(Math.min(p.getZ(i), bibir.z + 0.03), p.getZ(i) - undur));
    }
    return lengkung ? toCreasedNormals(g, 0.7) : g;
  };
  // Papan pemuka: pad atas yang condong ke cermin depan, muka yang berundur, kemudian pelindung lutut.
  kusam.push(
    cat(
      sempit(
        lintang(
          [
            [kaca - 0.01, depan[0] + 0.004],
            [bibir.z, bibir.y],
            [bibir.z + 0.012, bibir.y - 0.04],
            [kaca - 0.01, y - 0.06],
          ],
          0.016,
          separuh,
          undefined,
          lengkung ? 16 : 1,
        ),
      ),
      WARNA.atas,
    ),
    cat(
      sempit(
        lintang(
          [
            [z + 0.3, y],
            [z + 0.182, y],
            [z + 0.2, y - 0.13],
            [z + 0.3, y - 0.13],
          ],
          0.01,
          separuh - 0.004,
        ),
      ),
      WARNA.muka,
    ),
    cat(
      sempit(
        lintang(
          [
            [z + 0.32, y - 0.115],
            [z + 0.17, y - 0.12],
            [z + 0.15, y - 0.16],
            [z + 0.23, y - 0.4],
            [z + 0.32, y - 0.4],
          ],
          0.025,
          separuh,
        ),
      ),
      WARNA.bawah,
    ),
  );
  // Jalur perak di hadapan penumpang dan garis laci sarung tangan.
  perak.push(cat(kotak(separuh * 0.86, 0.01, 0.008, 0.003).translate(separuh * 0.5, y - 0.105, z + 0.196), PERAK));
  kusam.push(cat(kotak(0.4, 0.006, 0.01, 0.002).translate(separuh * 0.5, y - 0.2, z + 0.158), BOLONG));

  const papan = binaPapan(nama, k, WARNA);
  kusam.push(...papan.kusam.map(([g, w]) => cat(g, w)));
  perak.push(...papan.perak.map(([g, w]) => cat(g, w)));

  // Bolong angin di kedua-dua hujung; yang tengah milik panel tengah.
  const muka = z + 0.178;
  for (const b of [
    bolong(separuh - 0.09, y - 0.052, muka, 0.1, 0.058, WARNA),
    bolong(-separuh + 0.075, y - 0.052, muka, 0.09, 0.058, WARNA),
  ]) {
    kusam.push(...b.kusam);
    perak.push(...b.perak);
  }
  // Lantai berkarpet: tanpanya ambang pintu yang terbuka menampakkan bahagian dalam plat bawah.
  if (lengkung) {
    const hujung = nama === "van" || nama === "lori" ? k.seatZ - 0.5 : k.seatZ - 1.3;
    kusam.push(
      cat(
        new THREE.PlaneGeometry(k.edge * 2 - 0.06, z + 0.32 - hujung)
          .rotateX(-Math.PI / 2)
          .translate(0, k.hip * 0.8, (z + 0.32 + hujung) / 2),
        WARNA.atas,
      ),
    );
  }
  // Konsol dan tuil gear.
  kusam.push(cat(kotak(0.21, 0.22, 0.62, 0.04).translate(x + 0.37, k.hip - 0.02, z - 0.16), WARNA.bawah));
  const gear = new THREE.Vector3(x + 0.34, k.hip + 0.08, z - 0.06);
  perak.push(cat(batang(gear, gear.clone().add(new THREE.Vector3(0, 0.13, -0.02)), 0.007), PERAK));
  kusam.push(
    cat(
      new THREE.SphereGeometry(0.026, 20, 14).scale(1, 1.25, 1).translate(gear.x, gear.y + 0.14, gear.z - 0.02),
      WARNA.atas,
    ),
  );

  // Barang harian pemandu di atas pad dan di kerusi sebelah.
  const condong = Math.atan2(depan[0] + 0.004 - bibir.y, kaca - 0.01 - bibir.z);
  for (const [g, warna] of barangKabin(
    nama,
    { z: bibir.z, y: (pz) => bibir.y + (pz - bibir.z) * Math.tan(condong), condong },
    { x: -x, y: k.hip + 0.02, z: k.seatZ + 0.02 },
  ))
    kusam.push(cat(g, warna));

  // Turus stereng serta tuil isyarat dan pengelap.
  const hab = new THREE.Vector3(x, y - 0.012, z + 0.025);
  kusam.push(cat(batang(hab, new THREE.Vector3(x, y - 0.075, z + 0.2), 0.036, 0.05), WARNA.bawah));
  for (const s of [-1, 1])
    kusam.push(
      cat(
        batang(
          new THREE.Vector3(x + s * 0.03, y - 0.01, z + 0.05),
          new THREE.Vector3(x + s * 0.13, y + 0.012, z + 0.045),
          0.0065,
          0.0095,
        ),
        WARNA.atas,
      ),
    );

  // Kemasan di keliling pemandu rapat dengan badan kereta, jadi ia hanya wujud dalam pandangan pemandu.
  const dekat: THREE.BufferGeometry[] = [];
  const tepi = DATA[nama as NamaModel].tiang;
  if (tepi) dekat.push(...[1, -1].map((s) => cat(lapikTiang(tepi, s), WARNA.tiang)));
  else {
    // Tiang depan: menutup tepi bergerigi di antara cermin depan dan tingkap pintu.
    const lebar = (h: number) => THREE.MathUtils.lerp(depan[2], depan[3], (h - depan[0]) / (depan[1] - depan[0]));
    const padaTiang = (h: number, s: number) =>
      new THREE.Vector3(s * (lebar(h) - 0.004), h, tiang[0] + tiang[1] * (h - depan[0]) - 0.02);
    // Hujung atas tiang hanya sejengkal dari mata, jadi ia ditiruskan supaya jalan di sebelah kanan kekal kelihatan.
    const mata = new THREE.Vector3(-Math.abs(x), y + 0.3, k.seatZ + 0.05);
    const tebal = (p: THREE.Vector3) => THREE.MathUtils.clamp(p.distanceTo(mata) * 0.125, 0.046, 0.092);
    for (const s of [1, -1]) {
      const [a, b] = [padaTiang(depan[0] - 0.17, s), padaTiang(depan[1] + 0.03, s)];
      const arah = b.clone().sub(a);
      const [t0, t1] = [-1, 1].map((sebelah) => tebal(padaTiang(sebelah < 0 ? depan[0] : depan[1], -1)));
      const g = kotak(1, arah.length(), 0.026, 0.012);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const w = THREE.MathUtils.lerp(t0, t1, p.getY(i) / arah.length() + 0.5);
        // Tepi bulat dikekalkan; hanya bahagian rata yang menyempit.
        const px = p.getX(i);
        p.setX(i, px - Math.sign(px) * (0.5 - w / 2));
      }
      const paksiY = arah.clone().normalize();
      const luar = new THREE.Vector3(s * 0.75, 0, 0.66).projectOnPlane(paksiY).normalize();
      const putar = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(paksiY, luar), paksiY, luar);
      // Sarung kaki di tempat tiang masuk ke papan pemuka.
      const kakiTiang = padaTiang(depan[0] - 0.02, s);
      dekat.push(
        cat(
          kotak(t0 + 0.03, 0.1, 0.05, 0.014)
            .applyMatrix4(putar)
            .translate(...kakiTiang.toArray()),
          WARNA.atas,
        ),
        cat(g.applyMatrix4(putar).translate(...a.add(b).multiplyScalar(0.5).toArray()), WARNA.tiang),
      );
    }
    // Penutup tiga segi di penjuru tingkap depan, tempat lengan cermin sisi menembusi pintu.
    const kaki = sisi[0] - 0.02;
    const [zBawah, zAtas] = [tiang[0] + tiang[1] * (kaki - depan[0]), tiang[0] + tiang[1] * (kaki + 0.17 - depan[0])];
    for (const s of [1, -1]) {
      const g = new THREE.ExtrudeGeometry(
        bentuk(
          [
            [zBawah - 0.23, kaki],
            [zBawah + 0.03, kaki],
            [zAtas + 0.03, kaki + 0.17],
            [zAtas - 0.02, kaki + 0.17],
          ],
          0.018,
        ),
        { depth: 0.012, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 5 },
      );
      dekat.push(
        cat(
          toCreasedNormals(g, 0.7)
            .rotateY(-Math.PI / 2)
            // Lebih ke dalam daripada panel pintu, supaya tapak cermin pada badan kereta tidak menembusinya.
            .translate(s * (k.edge - 0.125), 0, 0),
          WARNA.bawah,
        ),
      );
    }
  }
  // Bumbung dalam dan pelindung matahari.
  const hadapan = tiang[0] + tiang[1] * (depan[1] - depan[0]) + 0.08;
  dekat.push(
    cat(
      kotak(depan[3] * 2 + 0.12, 0.03, hadapan + 1.05, 0.012).translate(0, depan[1] + 0.035, (hadapan - 1.05) / 2),
      WARNA.bumbung,
    ),
  );

  const urat = bahanKabin(
    k,
    nama,
    surya,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }),
    0.16,
  );
  const logam = bahanKabin(
    k,
    nama,
    surya,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.85 }),
  );
  const satu = (g: THREE.BufferGeometry[], b: THREE.Material) => {
    const m = new THREE.Mesh(mergeGeometries(g), b);
    for (const h of g) h.dispose();
    return m;
  };
  const akar = new THREE.Group();
  akar.name = "kabin-dalam";
  const pemandu = new THREE.Group();
  pemandu.add(satu(dekat, urat));
  akar.add(satu(kusam, urat), satu(perak, logam), pemandu);
  /** Disorokkan apabila pintu sebelah itu dibuka, kerana daun pintu badan berpusing tanpa panel dalamnya. */
  const pintu = new Map(
    [1, -1].map((s) => {
      const p = pintuDalam(k, s, sisi, tiang[0], WARNA);
      const g = new THREE.Group();
      g.add(satu(p.kusam, urat), satu(p.perak, logam));
      pemandu.add(g);
      return [s, g] as const;
    }),
  );
  // Wau kecil tergantung pada cermin tengah; lori tiada cermin tengah, jadi ia tergantung pada bumbung.
  const [cy, cz] = TENGAH[nama] ?? [depan[1] - 0.16, hadapan - 0.12];
  const wau = satu(
    wauKecil(0.03).map(([g, w]) => cat(g.scale(0.8, 0.8, 0.8).rotateY(-0.32), w)),
    urat,
  );
  wau.position.set(TENGAH[nama] ? 0.05 : 0.12, cy - 0.03, cz - 0.02);
  pemandu.add(wau);
  const ayunan = new Ayunan();
  const songsang = new THREE.Matrix3();
  return {
    akar,
    pintu,
    surya,
    /** Panggil setiap bingkai selepas kenderaan bergerak. */
    kemas(dariDalam: boolean, dt = 0, laju = 0, haluan = 0) {
      pemandu.visible = dariDalam;
      if (dariDalam) {
        ayunan.kemas(dt, laju, haluan);
        // Hujung bebas berada di bawah pusat, jadi ayunan ke +x ialah putaran +z dan ayunan ke +z ialah putaran -x.
        wau.rotation.set(-ayunan.z, 0, ayunan.x);
      }
      const induk = akar.parent;
      if (!induk) return;
      induk.updateWorldMatrix(true, false);
      keKabin.value.copy(induk.matrixWorld).invert();
      surya.value.copy(seragam.arahMatahari.value).applyMatrix3(songsang.setFromMatrix4(keKabin.value)).normalize();
    },
    buang() {
      akar.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      urat.dispose();
      logam.dispose();
    },
  };
}
