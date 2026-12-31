/** Bahagian dalam kereta yang dilukis dengan kod mengikut ukuran setiap model: papan pemuka, bolong angin, tiang dan pintu. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { RideFit } from "../ride-fit";
import { seragam, suntik } from "./bahan";
import { Ayunan, barangKabin, wauKecil } from "./barang-pemandu";
import { TENGAH } from "./cermin";
import { BUKAAN } from "./kenderaan";
import { KABIN } from "./kenderaan-ukuran";

type Ukuran = NonNullable<RideFit["cabin"]>;
type Titik = [a: number, b: number];

const WARNA = {
  atas: "#3d4144",
  muka: "#6b6a66",
  bawah: "#4a4b4a",
  bolong: "#0b0c0d",
  kain: "#8a857b",
  bumbung: "#8b949d",
  tiang: "#6c6e70",
  perak: "#9aa0a4",
};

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
function lintang(keratan: Titik[], jejari: number, separuh: number, bucu = 0.008) {
  const g = new THREE.ExtrudeGeometry(bentuk(keratan, jejari), {
    depth: separuh * 2 - bucu * 2,
    bevelSize: bucu,
    bevelThickness: bucu,
    bevelSegments: 2,
    curveSegments: 6,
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
function bolong(x: number, y: number, z: number, w: number, h: number) {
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
    perak: [cat(toCreasedNormals(bingkai, 0.7).translate(x, y, z), WARNA.perak)],
    kusam: [
      cat(new THREE.PlaneGeometry(w - t, h - t).rotateY(Math.PI).translate(x, y, z - 0.001), WARNA.bolong),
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
function pintuDalam(k: Ukuran, sisi: number, tingkap: number[], tiangZ: number) {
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
    perak: [
      cat(kotak(0.012, 0.018, 0.1, 0.006).translate(dalam - sisi * 0.012, lengan + 0.115, depan - 0.24), WARNA.perak),
    ],
  };
}

/**
 * Matahari masuk melalui cermin depan dan tingkap pintu sahaja: sinar dari setiap titik diuji terhadap bukaan sebenar,
 * jadi tompok cahaya bergerak apabila kereta membelok. Langit pula hanya menerangi bahagian yang tinggi.
 */
const CAHAYA_KABIN = `
  uniform vec4 bukaDepan, bukaSisi; uniform vec2 bukaTiang; uniform vec3 suryaKabin; uniform vec4 ruangKabin;
  varying vec3 vP;
  // Kemasan yang memantulkan cahaya di dalam kabin meneutralkan biru langit.
  const vec3 HANGAT = vec3(1.17, 1.02, 0.85);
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
  const bahan = suntik(asal, {
    salji: false,
    seragam: {
      suryaKabin: surya,
      bukaDepan: { value: new THREE.Vector4(...depan) },
      bukaSisi: { value: new THREE.Vector4(...sisi) },
      bukaTiang: { value: new THREE.Vector2(...tiang) },
      ruangKabin: { value: new THREE.Vector4(k.edge - 0.04, KABIN[nama].kaca, k.wheelY, 0) },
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
      { float m = suryaMasuk(vP); reflectedLight.directDiffuse *= m; reflectedLight.directSpecular *= m;
        float langit = mix(0.5, 1.25, smoothstep(ruangKabin.z - 0.45, ruangKabin.z + 0.1, vP.y));
        reflectedLight.indirectDiffuse *= langit * HANGAT; reflectedLight.indirectSpecular *= langit * 0.7 * HANGAT; }`,
    );
  };
  const kunci = bahan.customProgramCacheKey();
  bahan.customProgramCacheKey = () => `kabin ${kunci}`;
  return bahan;
}
/** Ruang dunia ke ruang kenderaan pemain; hanya satu kabin wujud pada satu masa. */
const keKabin = { value: new THREE.Matrix4() };

export function binaKabin(k: Ukuran, nama: string) {
  const { depan, sisi, tiang } = BUKAAN[nama];
  const { kaca } = KABIN[nama];
  const surya = { value: new THREE.Vector3(0, 1, 0) };
  const kusam: THREE.BufferGeometry[] = [];
  const perak: THREE.BufferGeometry[] = [];
  const [x, y, z] = [k.x, k.wheelY, k.wheelZ];
  const separuh = k.edge - 0.1;
  const bibir = { z: z + 0.15, y: y + 0.035 };

  // Badan kereta menyempit di pangkal cermin depan, jadi hujung hadapan pad turut menyempit.
  const sempit = (g: THREE.BufferGeometry) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = THREE.MathUtils.smoothstep(p.getZ(i), bibir.z, tiang[0]);
      const had = THREE.MathUtils.lerp(separuh, Math.min(separuh, depan[2] - 0.01), t);
      p.setX(i, THREE.MathUtils.clamp(p.getX(i), -had, had));
    }
    return g;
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
  perak.push(
    cat(kotak(separuh * 0.86, 0.01, 0.008, 0.003).translate(separuh * 0.5, y - 0.105, z + 0.196), WARNA.perak),
  );
  kusam.push(cat(kotak(0.4, 0.006, 0.01, 0.002).translate(separuh * 0.5, y - 0.2, z + 0.158), WARNA.bolong));

  // Kubah meter: gerbang di atas dua tolok, terbuka ke arah pemandu.
  const gerbang = new THREE.Shape();
  gerbang.absellipse(0, 0, 0.142, 0.1, 0, Math.PI, false);
  gerbang.lineTo(-0.142, -0.05);
  gerbang.lineTo(0.142, -0.05);
  const lubang = new THREE.Path();
  lubang.absellipse(0, 0, 0.126, 0.084, 0, Math.PI, false);
  lubang.lineTo(-0.126, -0.04);
  lubang.lineTo(0.126, -0.04);
  gerbang.holes.push(lubang);
  const kubah = new THREE.ExtrudeGeometry(gerbang, {
    depth: 0.13,
    bevelSize: 0.005,
    bevelThickness: 0.005,
    bevelSegments: 3,
    curveSegments: 20,
  });
  const meter = { y: y + 0.07, z: z + 0.15 };
  kusam.push(
    cat(
      toCreasedNormals(kubah, 0.7)
        .rotateX(-0.2)
        .translate(x, meter.y, meter.z - 0.045),
      WARNA.atas,
    ),
    cat(
      new THREE.CircleGeometry(1, 40)
        .scale(0.13, 0.09, 1)
        .rotateY(Math.PI)
        .rotateX(-0.42)
        .translate(x, meter.y, meter.z + 0.012),
      WARNA.bolong,
    ),
  );

  // Bolong angin tengah dan hujung.
  const muka = z + 0.178;
  for (const b of [
    bolong(x + 0.215, y - 0.052, muka, 0.105, 0.058),
    bolong(x + 0.33, y - 0.052, muka, 0.105, 0.058),
    bolong(separuh - 0.09, y - 0.052, muka, 0.1, 0.058),
    bolong(-separuh + 0.075, y - 0.052, muka, 0.09, 0.058),
  ]) {
    kusam.push(...b.kusam);
    perak.push(...b.perak);
  }
  // Tatal tengah: tiga tombol suhu dan tempat tuil gear.
  kusam.push(
    cat(
      kotak(0.24, 0.1, 0.03, 0.012)
        .rotateX(-0.12)
        .translate(x + 0.272, y - 0.155, z + 0.155),
      WARNA.bolong,
    ),
  );
  for (const s of [-1, 0, 1]) {
    const t = new THREE.Vector3(x + 0.272 + s * 0.068, y - 0.155, z + 0.14);
    perak.push(cat(batang(t, t.clone().add(new THREE.Vector3(0, 0.003, -0.02)), 0.021, 0.019), WARNA.perak));
    kusam.push(cat(batang(t, t.clone().add(new THREE.Vector3(0, 0.0036, -0.024)), 0.016, 0.015), WARNA.atas));
  }
  kusam.push(cat(kotak(0.21, 0.22, 0.62, 0.04).translate(x + 0.37, k.hip - 0.02, z - 0.16), WARNA.bawah));
  const gear = new THREE.Vector3(x + 0.34, k.hip + 0.08, z - 0.06);
  perak.push(cat(batang(gear, gear.clone().add(new THREE.Vector3(0, 0.13, -0.02)), 0.007), WARNA.perak));
  kusam.push(
    cat(
      new THREE.SphereGeometry(0.026, 20, 14).scale(1, 1.25, 1).translate(gear.x, gear.y + 0.14, gear.z - 0.02),
      WARNA.atas,
    ),
  );

  // Sarung radio, berpijak pada papan pemuka; skrinnya dilukis oleh `RadioKenderaan`.
  kusam.push(
    cat(
      kotak(0.196, 0.111, 0.022, 0.009)
        .translate(0, 0, -0.0085)
        .rotateX(-0.3)
        .rotateY(Math.PI + 0.3)
        .translate(x + 0.25, y + 0.1, z + 0.2),
      WARNA.bolong,
    ),
    cat(kotak(0.09, 0.05, 0.04, 0.012).translate(x + 0.245, y + 0.043, z + 0.215), WARNA.atas),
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
          new THREE.Vector3(x + s * 0.155, y + 0.022, z + 0.045),
          0.0065,
          0.0095,
        ),
        WARNA.atas,
      ),
    );

  // Kemasan di keliling pemandu rapat dengan badan kereta, jadi ia hanya wujud dalam pandangan pemandu.
  const dekat: THREE.BufferGeometry[] = [];
  // Tiang depan: menutup tepi bergerigi di antara cermin depan dan tingkap pintu.
  const lebar = (h: number) => THREE.MathUtils.lerp(depan[2], depan[3], (h - depan[0]) / (depan[1] - depan[0]));
  const padaTiang = (h: number, s: number) =>
    new THREE.Vector3(s * (lebar(h) + 0.006), h, tiang[0] + tiang[1] * (h - depan[0]) - 0.02);
  // Hujung atas tiang hanya sejengkal dari mata, jadi ia ditiruskan supaya jalan di sebelah kanan kekal kelihatan.
  const mata = new THREE.Vector3(-Math.abs(x), y + 0.3, k.seatZ + 0.05);
  const tebal = (p: THREE.Vector3) => THREE.MathUtils.clamp(p.distanceTo(mata) * 0.1, 0.034, 0.07);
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
      const p = pintuDalam(k, s, sisi, tiang[0]);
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
