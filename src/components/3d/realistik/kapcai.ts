/** Badan kapcai 110: tiada model CC0 yang sesuai, jadi panel dibentuk di atas roda, garpu dan enjin sebenar. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Keratan = [y: number, z: number, separuhLebar: number, separuhTinggi: number];

/** Badan licin melalui keratan elips super yang berserenjang dengan laluannya. */
function sapu(keratan: Keratan[], kuasa = 2.5, langkah = 40, sisi = 28) {
  const titik = keratan.map(([y, z]) => new THREE.Vector3(0, y, z));
  const laluan = new THREE.CatmullRomCurve3(titik, false, "centripetal");
  const ukuran = new THREE.CatmullRomCurve3(
    keratan.map(([, , w, h]) => new THREE.Vector3(w, h, 0)),
    false,
    "centripetal",
  );
  const p: number[] = [];
  const indeks: number[] = [];
  for (let i = 0; i <= langkah; i++) {
    const t = i / langkah;
    const c = laluan.getPoint(t);
    const arah = laluan.getTangent(t);
    const u = ukuran.getPoint(t);
    for (let j = 0; j < sisi; j++) {
      const a = (j / sisi) * Math.PI * 2;
      const [cs, sn] = [Math.cos(a), Math.sin(a)];
      const x = Math.sign(cs) * Math.abs(cs) ** (2 / kuasa) * Math.max(0.002, u.x);
      const n = Math.sign(sn) * Math.abs(sn) ** (2 / kuasa) * Math.max(0.002, u.y);
      // Normal laluan dalam satah yz
      p.push(x, c.y - arah.z * n, c.z + arah.y * n);
    }
  }
  for (let i = 0; i < langkah; i++)
    for (let j = 0; j < sisi; j++) {
      const [a, b] = [i * sisi + j, i * sisi + ((j + 1) % sisi)];
      indeks.push(a, a + sisi, b, b, a + sisi, b + sisi);
    }
  for (const [hujung, balik] of [
    [0, false],
    [langkah, true],
  ] as const) {
    const pusat = p.length / 3;
    const c = laluan.getPoint(hujung / langkah);
    p.push(c.x, c.y, c.z);
    for (let j = 0; j < sisi; j++) {
      const [a, b] = [hujung * sisi + j, hujung * sisi + ((j + 1) % sisi)];
      indeks.push(pusat, balik ? b : a, balik ? a : b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(indeks);
  g.computeVertexNormals();
  return g;
}

/** Helaian melengkung dengan ketebalan; `f(u,v)` memberi titik pada permukaan luar. */
function helaian(f: (u: number, v: number) => THREE.Vector3, tebal: number, nu = 22, nv = 14) {
  const luar: THREE.Vector3[] = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) luar.push(f(i / nu, j / nv));
  const asas = new THREE.BufferGeometry().setFromPoints(luar);
  const indeks: number[] = [];
  const o = (i: number, j: number) => i * (nv + 1) + j;
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++)
      indeks.push(o(i, j), o(i + 1, j), o(i, j + 1), o(i, j + 1), o(i + 1, j), o(i + 1, j + 1));
  asas.setIndex(indeks);
  asas.computeVertexNormals();
  const n = asas.attributes.normal;
  const semua = [
    ...luar,
    ...luar.map((v, i) => v.clone().addScaledVector(new THREE.Vector3().fromBufferAttribute(n, i), -tebal)),
  ];
  const k = luar.length;
  const penuh = [...indeks];
  for (let i = 0; i < indeks.length; i += 3) penuh.push(indeks[i] + k, indeks[i + 2] + k, indeks[i + 1] + k);
  const tepi: number[] = [];
  for (let i = 0; i <= nu; i++) tepi.push(o(i, 0));
  for (let j = 1; j <= nv; j++) tepi.push(o(nu, j));
  for (let i = nu - 1; i >= 0; i--) tepi.push(o(i, nv));
  for (let j = nv - 1; j > 0; j--) tepi.push(o(0, j));
  tepi.forEach((a, i) => {
    const b = tepi[(i + 1) % tepi.length];
    penuh.push(a, a + k, b, b, a + k, b + k);
  });
  const g = new THREE.BufferGeometry().setFromPoints(semua);
  g.setIndex(penuh);
  return g;
}

const cermin = (g: THREE.BufferGeometry) => {
  const h = g.clone().scale(-1, 1, 1);
  const i = h.index;
  if (i)
    for (let t = 0; t < i.count; t += 3) {
      const a = i.getX(t + 1);
      i.setX(t + 1, i.getX(t + 2));
      i.setX(t + 2, a);
    }
  h.computeVertexNormals();
  return h;
};
const licin = (g: THREE.BufferGeometry) => {
  g.computeVertexNormals();
  return g;
};
const satu = (g: THREE.BufferGeometry[]) => {
  const h = mergeGeometries(
    g.map((x) => {
      const y = x.index ? x.toNonIndexed() : x;
      for (const n of Object.keys(y.attributes)) if (n !== "position" && n !== "normal") y.deleteAttribute(n);
      return y;
    }),
  );
  for (const x of g) x.dispose();
  return h;
};

/** Panel tetap pada badan, dan kelongsong yang membelok bersama hendal. */
export function buatKapcai(warna = "#a81117") {
  const cat = new THREE.MeshPhysicalMaterial({ color: warna, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05 });
  const putih = new THREE.MeshPhysicalMaterial({
    color: "#d9d8d2",
    roughness: 0.45,
    clearcoat: 0.7,
    clearcoatRoughness: 0.1,
  });
  const gelap = new THREE.MeshStandardMaterial({ color: "#1b1c1e", roughness: 0.6 });
  const logam = new THREE.MeshStandardMaterial({ color: "#a9adb0", metalness: 1, roughness: 0.38 });

  // Terowong rendah dari leher ke bawah pelana, kemudian panel sisi yang menirus ke lampu belakang.
  const terowong = sapu([
    [0.86, 0.335, 0.05, 0.045],
    [0.74, 0.29, 0.066, 0.066],
    [0.6, 0.21, 0.072, 0.082],
    [0.525, 0.08, 0.072, 0.085],
    [0.535, -0.06, 0.082, 0.09],
    [0.61, -0.2, 0.105, 0.105],
    [0.655, -0.38, 0.118, 0.088],
    [0.695, -0.6, 0.1, 0.062],
    [0.725, -0.79, 0.055, 0.04],
  ]);
  const perisai = helaian((u, v) => {
    // u: atas ke bawah, v: dalam ke luar
    const y = THREE.MathUtils.lerp(0.83, 0.29, u);
    const tengah = THREE.MathUtils.lerp(0.352, 0.185, u ** 1.15);
    const lebar = 0.062 + 0.15 * Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.66)) ** 0.8;
    const x = THREE.MathUtils.lerp(0.045, lebar, v);
    return new THREE.Vector3(x, y - 0.02 * v * v * (1 - u), tengah - 0.085 * v ** 2.2 - 0.02 * u * v);
  }, 0.006);
  const jalur = helaian(
    (u, v) => {
      const y = THREE.MathUtils.lerp(0.73, 0.42, u);
      const uu = (0.83 - y) / 0.54;
      const lebar = 0.062 + 0.15 * Math.sin(Math.PI * Math.min(1, 0.16 + uu * 0.66)) ** 0.8;
      const vv = THREE.MathUtils.lerp(0.3, 0.3 + 0.52 * (1 - u) ** 0.8 + 0.03, v) + 0.34 * u;
      const tengah = THREE.MathUtils.lerp(0.352, 0.185, uu ** 1.15);
      return new THREE.Vector3(
        THREE.MathUtils.lerp(0.045, lebar, vv),
        y - 0.02 * vv * vv * (1 - uu),
        tengah - 0.085 * vv ** 2.2 - 0.02 * uu * vv + 0.0035,
      );
    },
    0.002,
    14,
    5,
  );
  // Hidung pelana menutup potongan model asal.
  const hidung = sapu(
    [
      [0.7, -0.075, 0.03, 0.012],
      [0.735, -0.115, 0.082, 0.034],
      [0.757, -0.2, 0.116, 0.047],
      [0.762, -0.28, 0.126, 0.049],
      [0.745, -0.35, 0.118, 0.034],
    ],
    2.8,
    24,
  );
  // Silinder mendatar enjin kapcai, menghala ke roda hadapan.
  const silinder: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++)
    silinder.push(
      new THREE.CylinderGeometry(0.056, 0.056, 0.0055, 20).rotateX(Math.PI / 2).translate(0, 0.372, 0.075 + i * 0.012),
    );
  silinder.push(
    new THREE.CylinderGeometry(0.041, 0.041, 0.15, 18).rotateX(Math.PI / 2).translate(0, 0.372, 0.11),
    new THREE.CylinderGeometry(0.048, 0.056, 0.045, 18).rotateX(Math.PI / 2).translate(0, 0.372, 0.2),
  );
  // Kunci tangki dan garis bawah panel
  const butiran = [
    new THREE.CylinderGeometry(0.012, 0.012, 0.012, 16).rotateX(0.5).translate(0.04, 0.84, 0.3),
    new THREE.BoxGeometry(0.03, 0.22, 0.05).rotateX(0.35).translate(0, 0.44, 0.17),
  ];
  const tetap = new THREE.Group();
  tetap.name = "badan-kapcai";
  tetap.add(
    new THREE.Mesh(terowong, cat),
    new THREE.Mesh(satu([licin(perisai), cermin(perisai)]), putih),
    new THREE.Mesh(satu([licin(jalur), cermin(jalur)]), cat),
    new THREE.Mesh(satu(silinder), logam),
    new THREE.Mesh(satu([...butiran, hidung]), gelap),
  );

  // Kelongsong hendal: menutup garpu atas dan meter, lampu bulat asal kekal di hadapan.
  const hendal = new THREE.Group();
  const kelongsong = new THREE.SphereGeometry(1, 32, 20).scale(0.112, 0.078, 0.1).translate(0, 0.972, 0.335);
  const muka = sapu(
    [
      [0.98, 0.4, 0.105, 0.03],
      [0.86, 0.43, 0.1, 0.05],
      [0.76, 0.41, 0.075, 0.045],
      [0.69, 0.395, 0.04, 0.02],
    ],
    2.4,
    24,
  );
  hendal.add(new THREE.Mesh(satu([kelongsong, muka]), cat));
  return { tetap, hendal, bahan: [cat, putih, gelap, logam] };
}
