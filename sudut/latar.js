import * as THREE from "three";
import { Pembina, pbr, rawak, suntik } from "./bahan.js";

/** Bukit berhutan mengelilingi pekan; puncaknya bergerigi seperti kanopi hutan. */
export function buatBukit(scene) {
  const TAU = Math.PI * 2;
  const profil = (a, b) =>
    0.5 + Math.sin(a * 5 + b) * 0.24 + Math.sin(a * 11 + b * 2.1) * 0.15 + Math.sin(a * 23 + b * 3.7) * 0.07;
  const lapis = [
    { jejari: 125, asas: 5, tinggi: 7, benih: 1.2, warna: "#46622c" },
    { jejari: 235, asas: 12, tinggi: 36, benih: 4.4, warna: "#3f5f38" },
    { jejari: 430, asas: 26, tinggi: 92, benih: 8.1, warna: "#466a50" },
  ];
  const KOL = 1500;
  for (const l of lapis) {
    const g = new THREE.PlaneGeometry(1, 1, KOL, 22);
    const p = g.attributes.position;
    const r = rawak(l.benih * 100);
    const gerigi = Array.from({ length: KOL + 1 }, () => r());
    gerigi[KOL] = gerigi[0];
    for (let i = 0; i < p.count; i++) {
      const kol = i % (KOL + 1);
      const a = (kol / KOL) * TAU;
      const t = p.getY(i) + 0.5;
      const puncak = l.asas + Math.max(0, profil(a, l.benih)) * l.tinggi;
      const bonjol = Math.sin(a * l.jejari * 0.5 + t * 40) * Math.cos(a * l.jejari * 0.31 - t * 61);
      const y =
        t * puncak +
        (t > 0.9
          ? (Math.abs(Math.sin(a * l.jejari * 0.21 + l.benih)) +
              Math.abs(Math.sin(a * l.jejari * 0.37)) +
              gerigi[kol] * 0.25) *
            (0.9 + l.tinggi * 0.012)
          : bonjol * 0.5) -
        1;
      const R = l.jejari + t * puncak * 1.4 + bonjol * 2;
      p.setXYZ(i, Math.sin(a) * R, y, -Math.cos(a) * R);
    }
    g.computeVertexNormals();
    scene.add(
      new THREE.Mesh(
        g,
        suntik(new THREE.MeshStandardMaterial({ color: l.warna, roughness: 1, side: THREE.DoubleSide }), {
          warna: `vec2 bk = vec2(atan(vW.x, vW.z) * ${l.jejari.toFixed(1)}, vW.y * 1.6); float hu = fbm(bk * ${(14 / l.jejari).toFixed(3)}); float hk = fbm(bk * ${(75 / l.jejari).toFixed(3)} + 7.0);
            diffuseColor.rgb *= mix(0.3, 1.75, smoothstep(0.2, 0.75, hu * 0.45 + hk * 0.55));`,
        }),
      ),
    );
  }
}

/** Tiang elektrik konkrit, palang besi, penebat dan wayar yang melendut. */
export function buatTiang(scene, B) {
  const b = new Pembina();
  const kelabu = pbr("concrete_pavement", 3, { metalness: 0 });
  const tiang = [30, 11.6, -9.4, -31, -54, -78].map((z) => [4.0, z]);
  const wayar = [];
  tiang.forEach(([x, z], i) => {
    b.tambah(kelabu, new THREE.CylinderGeometry(0.1, 0.17, 9.4, 14).translate(x, 4.7, z), "#c9c2b4");
    for (const [y, l] of [
      [8.8, 1.9],
      [8.1, 1.5],
    ]) {
      b.kotak(B.besi, l, 0.09, 0.09, x, y, z, "#6f6a62");
      for (const q of [-0.45, -0.18, 0.18, 0.45])
        b.tambah(B.cat, new THREE.CylinderGeometry(0.035, 0.05, 0.16, 10).translate(x + q * l, y + 0.12, z), "#d9d5ca");
    }
    if (i === 2) {
      b.tambah(B.besi, new THREE.CylinderGeometry(0.26, 0.26, 0.85, 18).translate(x + 0.42, 7.1, z), "#8d918c");
      b.kotak(B.besi, 0.5, 0.06, 0.4, x + 0.3, 6.65, z, "#5f5b54");
    }
    // Lengan lampu jalan
    const lengkung = new THREE.CatmullRomCurve3(
      [
        [0, 6.9],
        [-0.7, 7.55],
        [-1.7, 7.75],
      ].map(([a, y]) => new THREE.Vector3(x + a, y, z)),
    );
    b.tambah(B.besi, new THREE.TubeGeometry(lengkung, 14, 0.035, 8), "#77756e");
    b.kotak(B.besi, 0.62, 0.1, 0.24, x - 1.95, 7.74, z, "#a7a8a4");
    if (i > 0) {
      const [x0, z0] = tiang[i - 1];
      for (const [y, l] of [
        [8.93, 1.9],
        [8.23, 1.5],
      ])
        for (const q of [-0.45, -0.18, 0.18, 0.45])
          wayar.push([[x0 + q * l, y, z0], [x + q * l, y, z], 0.55 + Math.abs(q) * 0.4]);
      wayar.push([[x0, 6.4, z0], [x, 6.4, z], 0.9], [[x0, 6.25, z0], [x, 6.25, z], 1.1]);
    }
  });
  // Talian ke kedai
  for (const [z, zz] of [
    [-9.4, -8],
    [-9.4, -2.4],
    [11.6, 6.4],
    [11.6, 8.8],
  ])
    wayar.push([[4.0, 8.1, z], [-4.3, 7.1, zz], 0.6]);
  b.siap(scene);

  const hitam = new THREE.MeshStandardMaterial({ color: "#15161a", roughness: 0.7 });
  const kumpul = new Pembina();
  hitam.vertexColors = true;
  for (const [a, c, juntai] of wayar) {
    const titik = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      titik.push(
        new THREE.Vector3(
          a[0] + (c[0] - a[0]) * t,
          a[1] + (c[1] - a[1]) * t - 4 * juntai * t * (1 - t),
          a[2] + (c[2] - a[2]) * t,
        ),
      );
    }
    kumpul.tambah(hitam, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(titik), 22, 0.014, 4), "#ffffff");
  }
  kumpul.siap(scene, { terima: false });
}
