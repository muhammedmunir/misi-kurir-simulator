import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Pembina, kanvas, rawak, suntik } from "./bahan.js";

export const pemuatGltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const MODEL = import.meta.glob("./aset/model/*.glb", { query: "?url", import: "default", eager: true });

/** Salinan berbilang bagi satu nod model; setiap letak = [x, y, z, putaranY, skala]. */
async function salin(scene, nama, nod, letak, ubah) {
  const g = await pemuatGltf.loadAsync(MODEL[`./aset/model/${nama}.glb`]);
  g.scene.updateMatrixWorld(true);
  const o = new THREE.Object3D();
  for (const n of [nod].flat()) {
    const asal = g.scene.getObjectByName(n);
    const pos = asal.position.clone();
    asal.traverse((m) => {
      if (!m.isMesh) return;
      ubah?.(m.material);
      const im = new THREE.InstancedMesh(m.geometry, m.material, letak.length);
      letak.forEach(([x, y, z, r = 0, s = 1], i) => {
        o.position.set(x, y, z);
        o.rotation.set(0, r, 0);
        o.scale.setScalar(s);
        o.updateMatrix();
        const dalam = new THREE.Matrix4()
          .makeTranslation(0, pos.y, 0)
          .multiply(new THREE.Matrix4().makeScale(...asal.scale.toArray()));
        im.setMatrixAt(i, o.matrix.clone().multiply(dalam));
      });
      im.castShadow = im.receiveShadow = true;
      scene.add(im);
    });
  }
}

function tabur(scene, g, bahan, letak, bayang = true) {
  const im = new THREE.InstancedMesh(g, bahan, letak.length);
  const o = new THREE.Object3D();
  letak.forEach(([x, y, z, rx, ry, rz, sx, sy, sz, warna], i) => {
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
    if (warna) im.setColorAt(i, new THREE.Color(warna));
  });
  im.castShadow = bayang;
  im.receiveShadow = true;
  scene.add(im);
  return im;
}

export async function buatBarang(scene, kedai) {
  const { B, LANTAI: L } = kedai;
  const b = new Pembina();
  const r = rawak(88);
  const TAU = Math.PI * 2;
  const keluli = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.95, roughness: 0.28 });
  const plastik = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38 });
  const seramik = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.18, clearcoat: 0.6 });
  const marmar = suntik(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22 }), {
    warna:
      "float um = fbm(vW.xz * 7.0 + fbm(vW.xz * 13.0)); diffuseColor.rgb *= mix(vec3(0.45, 0.46, 0.48), vec3(1.0), smoothstep(0.2, 0.52, abs(um - 0.5) * 4.0 + 0.16));",
  });
  const guni = suntik(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), {
    warna:
      "vec2 tn = vW.xy * 260.0 + vW.z * 190.0; diffuseColor.rgb *= 0.78 + 0.22 * sin(tn.x) * sin(tn.y) + 0.25 * (fbm(vW.xy * 6.0) - 0.4);",
  });
  const kaca = new THREE.MeshPhysicalMaterial({
    color: "#dfeeee",
    roughness: 0.05,
    transparent: true,
    opacity: 0.2,
    vertexColors: true,
  });
  const silinder = (bahan, r1, r2, h, x, y, z, warna, s = 20) =>
    b.tambah(bahan, new THREE.CylinderGeometry(r1, r2, h, s).translate(x, y, z), warna);

  // Meja bulat marmar dan bangku kayu
  const cawan = (x, y, z, warna) => {
    b.tambah(
      seramik,
      new THREE.LatheGeometry(
        [
          [0, 0],
          [0.022, 0],
          [0.034, 0.035],
          [0.04, 0.062],
          [0.036, 0.06],
          [0.03, 0.03],
        ].map(([a, c]) => new THREE.Vector2(a, c)),
        18,
      ).translate(x, y + 0.008, z),
      "#efeae0",
    );
    b.tambah(seramik, new THREE.CylinderGeometry(0.066, 0.045, 0.012, 20).translate(x, y + 0.006, z), warna);
    b.tambah(plastik, new THREE.CylinderGeometry(0.034, 0.034, 0.004, 14).translate(x, y + 0.06, z), "#3a1f10");
    b.tambah(seramik, new THREE.TorusGeometry(0.019, 0.005, 6, 12).translate(x + 0.045, y + 0.038, z), "#efeae0");
  };
  const meja = (x, z, y = L) => {
    b.tambah(marmar, new THREE.CylinderGeometry(0.4, 0.4, 0.028, 36).translate(x, y + 0.74, z), "#e8e4dc");
    b.tambah(
      B.kayu,
      new THREE.TorusGeometry(0.4, 0.018, 8, 36).rotateX(Math.PI / 2).translate(x, y + 0.735, z),
      "#4c2a18",
    );
    silinder(B.kayu, 0.045, 0.06, 0.68, x, y + 0.38, z, "#4c2a18");
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4 + 0.6;
      const g = new THREE.CapsuleGeometry(0.022, 0.32, 4, 8)
        .rotateZ(Math.PI / 2 - 0.28)
        .translate(0.17, 0.07, 0)
        .rotateY(a)
        .translate(x, y, z);
      b.tambah(B.kayu, g, "#4c2a18");
    }
    cawan(x + 0.16, y + 0.755, z + 0.08, "#efeae0");
    cawan(x - 0.12, y + 0.755, z - 0.15, "#d9c9a6");
    // Botol sos dan bekas gula
    silinder(plastik, 0.02, 0.028, 0.15, x - 0.02, y + 0.83, z + 0.03, "#b3261a", 12);
    silinder(plastik, 0.006, 0.018, 0.05, x - 0.02, y + 0.93, z + 0.03, "#e9c24a", 10);
    silinder(keluli, 0.035, 0.035, 0.08, x - 0.1, y + 0.795, z + 0.06, "#c9ccd0", 16);
  };
  const bangku = (x, z, y = L) => {
    b.tambah(B.kayu, new THREE.CylinderGeometry(0.165, 0.155, 0.032, 24).translate(x, y + 0.45, z), "#7a4526");
    for (let i = 0; i < 4; i++) {
      const g = new THREE.CylinderGeometry(0.016, 0.02, 0.45, 8)
        .rotateZ(0.13)
        .translate(0.13, 0.22, 0)
        .rotateY((i * TAU) / 4 + 0.785)
        .translate(x, y, z);
      b.tambah(B.kayu, g, "#633519");
    }
    b.tambah(
      B.kayu,
      new THREE.TorusGeometry(0.135, 0.01, 6, 24).rotateX(Math.PI / 2).translate(x, y + 0.2, z),
      "#633519",
    );
  };
  for (const [x, z] of [
    [-5.75, 7.75],
    [-5.75, 5.0],
    [-8.6, 6.2],
  ]) {
    meja(x, z);
    for (const [dx, dz] of [
      [0.62, 0.12],
      [-0.6, -0.1],
      [0.05, 0.64],
      [-0.08, -0.63],
    ])
      bangku(x + dx, z + dz);
  }

  // Kaunter kopi
  b.kotak(B.kayu, 0.62, 0.95, 2.6, -10.9, L + 0.47, 5.7, "#5d3520");
  b.kotak(marmar, 0.72, 0.04, 2.7, -10.9, L + 0.97, 5.7, "#e4dfd4");
  for (let i = 0; i < 9; i++) {
    silinder(kaca, 0.07, 0.07, 0.2, -10.85, L + 1.1, 4.6 + i * 0.27, "#ffffff", 16);
    silinder(
      plastik,
      0.058,
      0.058,
      0.13,
      -10.85,
      L + 1.065,
      4.6 + i * 0.27,
      ["#b5793a", "#6d3d1d", "#d9b36a", "#8a2d1f"][i % 4],
      14,
    );
    silinder(plastik, 0.073, 0.073, 0.03, -10.85, L + 1.215, 4.6 + i * 0.27, "#c4402b", 16);
  }
  b.tambah(keluli, new THREE.CylinderGeometry(0.16, 0.18, 0.42, 24).translate(-10.9, L + 1.2, 7.15), "#d6d3cc");
  const rak = (x, z, lebar, tingkatRak, tinggi0) => {
    for (let i = 0; i < tingkatRak; i++) b.kotak(B.kayu, 0.34, 0.03, lebar, x, tinggi0 + i * 0.42, z, "#6d4528");
    for (const s of [-1, 0, 1])
      b.kotak(
        B.kayu,
        0.34,
        tingkatRak * 0.42,
        0.03,
        x,
        tinggi0 + ((tingkatRak - 1) * 0.42) / 2,
        z + (s * lebar) / 2,
        "#5a371f",
      );
  };
  rak(-12.0, 5.8, 3.4, 4, 1.4);

  // Barang tin dan kotak pada rak: label ringkas dicetak pada kanvas
  const label = kanvas(256, 256, (c) => {
    c.fillStyle = "#fff";
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = "rgba(20,12,6,.82)";
    c.font = "800 52px Georgia";
    c.textAlign = "center";
    c.fillText("ASLI", 128, 112);
    c.fillRect(30, 140, 196, 10);
    c.font = "600 26px Verdana";
    c.fillText("500 g", 128, 192);
    c.fillStyle = "rgba(255,240,190,.9)";
    c.fillRect(0, 0, 256, 34);
    c.fillRect(0, 222, 256, 34);
  });
  const cetak = new THREE.MeshStandardMaterial({ map: label, roughness: 0.42 });
  const tin = [];
  const kotakKecil = [];
  const warnaBarang = ["#b8321f", "#d9a02a", "#2f6a48", "#27557f", "#e6dcc2", "#7e2f4c", "#c9652a", "#4b8a8f"];
  const isiRak = (x, z, lebar, tingkatRak, tinggi0) => {
    for (let i = 0; i < tingkatRak; i++) {
      let q = z - lebar / 2 + 0.1;
      while (q < z + lebar / 2 - 0.12) {
        const w = warnaBarang[Math.floor(r() * warnaBarang.length)];
        const bulat = r() > 0.5;
        const n = 2 + Math.floor(r() * 4);
        const s = bulat ? 0.075 + r() * 0.03 : 0.09 + r() * 0.05;
        const h = bulat ? s * 1.35 : s * (1.3 + r() * 0.8);
        for (let k = 0; k < n && q < z + lebar / 2 - 0.1; k++) {
          (bulat ? tin : kotakKecil).push([
            x + 0.05 + r() * 0.02,
            tinggi0 + i * 0.42 + 0.016 + h / 2,
            q + s / 2,
            0,
            Math.PI / 2 + (r() - 0.5) * 0.12,
            0,
            s,
            h,
            bulat ? s : s * 0.6,
            w,
          ]);
          q += s + 0.008;
        }
        q += 0.02;
      }
    }
  };
  isiRak(-12.0, 5.8, 3.4, 4, 1.4);

  // Kedai runcit: rak penuh, guni beras, peti buah
  rak(-9.6, 0.65, 4.6, 6, 0.55);
  isiRak(-9.6, 0.65, 4.6, 6, 0.55);
  const guniBentuk = () => {
    const g = new RoundedBoxGeometry(0.44, 0.7, 0.3, 6, 0.13);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const k = 1 + Math.cos(y * 4) * 0.12 + Math.sin(p.getX(i) * 14 + y * 9) * 0.022;
      p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    return g;
  };
  for (const [x, y, z, ry, rz, w] of [
    [-7.0, 0.35, 2.75, 1.4, 0, "#d9cba8"],
    [-6.98, 0.35, 2.28, 1.7, 0, "#e3dcc6"],
    [-7.02, 0.35, 1.82, 1.55, 0, "#cbb88d"],
    [-6.9, 0.84, 2.52, 1.5, 1.5, "#dfd2b0"],
  ])
    b.tambah(
      guni,
      guniBentuk()
        .rotateZ(rz)
        .rotateY(ry)
        .translate(x, L + y, z),
      w,
    );

  const buah = [];
  const petiBuah = (x, z, warna, saiz, ganti = 0) => {
    const [y, cond] = [L + 0.62, 0.34];
    const letak = (g) => g.rotateZ(-cond).translate(x, y, z);
    const kayu = "#a37a4d";
    b.tambah(B.kayu, letak(new THREE.BoxGeometry(0.56, 0.02, 0.5)), kayu);
    for (const s of [-1, 1]) {
      for (const h of [0.05, 0.13]) {
        b.tambah(B.kayu, letak(new THREE.BoxGeometry(0.56, 0.065, 0.016).translate(0, h, s * 0.25)), kayu);
        b.tambah(B.kayu, letak(new THREE.BoxGeometry(0.016, 0.065, 0.5).translate(s * 0.28, h, 0)), kayu);
      }
    }
    const m = new THREE.Matrix4().makeRotationZ(-cond).setPosition(x, y, z);
    const v = new THREE.Vector3();
    for (let lapis = 0; lapis < 3; lapis++) {
      const n = Math.floor(0.52 / saiz);
      const nz = Math.floor(0.46 / saiz);
      for (let i = 0; i < n; i++)
        for (let k = 0; k < nz; k++) {
          if (lapis === 2 && r() > 0.45) continue;
          v.set(
            -0.25 + (i + 0.5 + r() * 0.3) * saiz,
            0.02 + saiz * (0.5 + lapis * 0.72),
            -0.23 + (k + 0.5 + r() * 0.3) * saiz,
          ).applyMatrix4(m);
          const c = new THREE.Color(ganti && r() > 0.72 ? ganti : warna).offsetHSL(
            (r() - 0.5) * 0.02,
            0,
            (r() - 0.5) * 0.08,
          );
          const s = saiz * (0.94 + r() * 0.16);
          buah.push([v.x, v.y, v.z, r() * 6, r() * 6, 0, s, s * 0.92, s, c]);
        }
    }
  };
  [
    ["#c62a18", 0.07],
    ["#7fa32a", 0.062, "#a9b53a"],
    ["#d98a1e", 0.085],
    ["#7d2f3f", 0.06],
    ["#d9b22c", 0.09, "#a9a02a"],
    ["#4f7d2a", 0.1],
    ["#b98a5a", 0.075],
  ].forEach(([w, s, g], i) => petiBuah(-5.05, 3.02 - i * 0.56 - (i > 3 ? 0.62 : 0), w, s, g));
  for (const z of [2.2, 0.2]) {
    b.kotak(B.kayu, 0.5, 0.05, 2.1, -5.05, L + 0.5, z - 0.05, "#7d5a38");
    for (const s of [-1, 1]) b.kotak(B.kayu, 0.05, 0.5, 0.05, -5.05 + 0.18, L + 0.25, z + s * 0.9, "#7d5a38");
    for (const s of [-1, 1]) b.kotak(B.kayu, 0.05, 0.5, 0.05, -5.05 - 0.18, L + 0.25, z + s * 0.9, "#7d5a38");
  }
  const kulitBuah = new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  tabur(scene, new THREE.SphereGeometry(0.5, 14, 10), kulitBuah, buah);

  // Pisang bergantung dan jalur snek
  for (const [z, h] of [
    [2.9, 2.7],
    [2.55, 2.55],
    [-1.2, 2.65],
  ]) {
    silinder(B.kayu, 0.006, 0.006, 0.9, -5.35, L + h + 0.5, z, "#4a3a22", 5);
    for (let k = 0; k < 4; k++)
      for (let i = 0; i < 9; i++) {
        const g = new THREE.TorusGeometry(0.13, 0.021, 7, 9, 1.15)
          .rotateZ(-0.35)
          .translate(-0.05, 0, 0)
          .rotateY((i / 9) * TAU + k * 0.3)
          .translate(-5.35, L + h - k * 0.105, z);
        b.tambah(plastik, g, new THREE.Color("#d8b02c").lerp(new THREE.Color("#8c9b2e"), r() * 0.4));
      }
  }
  for (let q = 0; q < 6; q++) {
    const z = 1.6 - q * 0.42;
    for (let i = 0; i < 7; i++)
      kotakKecil.push([
        -6.6,
        L + 2.75 - i * 0.2,
        z,
        0.1 * (r() - 0.5),
        Math.PI / 2 + (r() - 0.5) * 0.5,
        0,
        0.15,
        0.18,
        0.045,
        warnaBarang[(q * 3 + (i % 2)) % 8],
      ]);
  }
  tabur(scene, new THREE.CylinderGeometry(0.5, 0.5, 1, 18), cetak, tin);
  tabur(scene, new THREE.BoxGeometry(1, 1, 1), cetak, kotakKecil);

  // Kedai jahit: gulungan kain dan pakaian bergantung
  const warnaKain = ["#8d1f3b", "#1f5a6d", "#d49a2c", "#3c6b3a", "#5b2d6b", "#c95b3f", "#e4d6b4", "#274070"];
  const tenun = suntik(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide }),
    {
      warna:
        "vec2 kn = abs(vNW.x) > 0.5 ? vW.zy : vW.xy; float mt = smoothstep(0.62, 0.7, sin(kn.x * 62.0) * sin(kn.y * 62.0)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.7 + 0.05, mt * 0.55) * (0.85 + 0.3 * fbm(kn * 3.0));",
    },
  );
  for (let i = 0; i < 26; i++)
    b.tambah(
      tenun,
      new THREE.CylinderGeometry(0.065, 0.065, 1.1, 14)
        .rotateX(Math.PI / 2)
        .translate(-10.6 + (i % 2) * 0.14, L + 0.5 + Math.floor(i / 13) * 0.95 + (i % 13) * 0.065, -5.05),
      warnaKain[i % 8],
    );
  b.kotak(B.kayu, 0.55, 0.05, 1.25, -8.4, L + 0.76, -4.8, "#6b4326");
  for (const s of [-1, 1]) b.kotak(B.besi, 0.4, 0.74, 0.04, -8.4, L + 0.38, -4.8 + s * 0.5, "#26282b");
  b.kotak(B.cat, 0.13, 0.09, 0.42, -8.4, L + 1.02, -4.75, "#17181a");
  b.kotak(B.cat, 0.11, 0.25, 0.1, -8.4, L + 0.9, -4.95, "#17181a");

  const pakaian = (x, y, z, w, h, warna, benih) => {
    const g = new THREE.PlaneGeometry(w, h, 18, 14);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = 0.5 - p.getY(i) / h;
      p.setZ(i, Math.sin(p.getX(i) * 22 + benih) * 0.035 * t + Math.sin(p.getX(i) * 9 + benih * 2) * 0.05 * t);
      p.setX(i, p.getX(i) * (1 - 0.08 * Math.sin(t * 3)));
    }
    g.computeVertexNormals();
    b.tambah(tenun, g.rotateY(0.25).translate(x, y - h / 2, z), warna, {});
  };
  // Buluh jemuran di tingkat atas kedai jahit
  for (const [z, n] of [
    [-6.7, 0],
    [-3.45, 4],
  ]) {
    b.tambah(
      B.kayu,
      new THREE.CylinderGeometry(0.02, 0.026, 2.5, 8).rotateZ(Math.PI / 2 + 0.07).translate(-3.35, 6.05, z),
      "#b59a58",
    );
    for (let i = 0; i < 4; i++)
      pakaian(-4.05 + i * 0.5, 6.02 - i * 0.034, z, 0.42, 0.62 + r() * 0.35, warnaKain[(i + n) % 8], i * 3 + n);
  }

  // Bengkel basikal: tayar bersusun dan rak alat
  const getah = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
  for (let i = 0; i < 6; i++)
    b.tambah(
      getah,
      new THREE.TorusGeometry(0.3, 0.05, 10, 32)
        .rotateX(Math.PI / 2)
        .translate(-6.85 + r() * 0.03, L + 0.06 + i * 0.095, -8.6 + r() * 0.03),
      "#1b1b1c",
    );
  for (let i = 0; i < 3; i++)
    b.tambah(
      getah,
      new THREE.TorusGeometry(0.31, 0.026, 8, 36)
        .rotateY(Math.PI / 2)
        .translate(-7.12 + 0.02 * i, 2.72, -12.72 + i * 0.72),
      "#1d1d1f",
    );

  // Papan poster pada dinding kaki lima
  const poster = kanvas(512, 340, (c) => {
    const w = [
      ["#d6b44a", "#7a1d14", "PASAR MALAM", "SETIAP SABTU"],
      ["#2d6c70", "#f2e7c8", "KOPI KAW", "SEJAK 1968"],
      ["#c8472f", "#fbeecb", "TAYAR MURAH", "SIAP PASANG"],
      ["#ece3cd", "#24425e", "GOTONG-ROYONG", "AHAD 8 PAGI"],
    ];
    w.forEach(([l, t, a, d], i) => {
      const x = i * 128;
      c.fillStyle = l;
      c.fillRect(x + 6, 8 + (i % 2) * 14, 116, 300);
      c.fillStyle = t;
      c.beginPath();
      c.arc(x + 64, 110, 40, 0, 7);
      c.fill();
      c.textAlign = "center";
      c.font = "800 15px Verdana";
      c.fillText(a, x + 64, 200, 104);
      c.font = "600 12px Verdana";
      c.fillText(d, x + 64, 228, 104);
      c.fillRect(x + 22, 250, 84, 5);
      c.fillRect(x + 22, 262, 60, 5);
    });
  });
  const mp = new THREE.MeshStandardMaterial({ map: poster, roughness: 0.9, transparent: true });
  const pp = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.1), mp);
  pp.position.set(-5.95, 1.95, -7.76);
  pp.receiveShadow = true;
  scene.add(pp);

  // Papan menu kopitiam, cermin dan notis pada dinding pemisah
  const menu = kanvas(512, 700, (c) => {
    c.fillStyle = "#1f2f2a";
    c.fillRect(0, 0, 512, 700);
    c.strokeStyle = "#8a5c33";
    c.lineWidth = 26;
    c.strokeRect(13, 13, 486, 674);
    c.fillStyle = "#f1e7cf";
    c.textAlign = "center";
    c.font = "italic 800 58px Georgia";
    c.fillText("Menu Hari Ini", 256, 104);
    c.fillRect(110, 128, 292, 4);
    c.font = "600 32px Georgia";
    [
      ["Kopi O", "1.80"],
      ["Teh Tarik", "2.20"],
      ["Roti Bakar Kaya", "2.50"],
      ["Telur Separuh", "2.80"],
      ["Nasi Lemak", "3.50"],
      ["Mee Rebus", "6.00"],
      ["Cendol", "4.00"],
      ["Pisang Goreng", "3.00"],
    ].forEach(([n, h], i) => {
      c.textAlign = "left";
      c.fillText(n, 52, 200 + i * 58);
      c.textAlign = "right";
      c.fillText(`RM ${h}`, 462, 200 + i * 58);
    });
  });
  const pm = new THREE.Mesh(
    new RoundedBoxGeometry(0.92, 1.26, 0.04, 2, 0.01),
    new THREE.MeshStandardMaterial({ map: menu, roughness: 0.8 }),
  );
  const um = pm.geometry.attributes.uv;
  const pmp = pm.geometry.attributes.position;
  for (let i = 0; i < um.count; i++) um.setXY(i, pmp.getX(i) / 0.92 + 0.5, pmp.getY(i) / 1.26 + 0.5);
  pm.position.set(-5.55, 1.95, 3.66);
  pm.castShadow = pm.receiveShadow = true;
  scene.add(pm);
  b.tambah(
    B.kayu,
    new THREE.CylinderGeometry(0.2, 0.2, 0.05, 36).rotateX(Math.PI / 2).translate(-6.6, 2.55, 3.65),
    "#4a2a17",
  );
  b.tambah(
    B.cat,
    new THREE.CylinderGeometry(0.165, 0.165, 0.055, 36).rotateX(Math.PI / 2).translate(-6.6, 2.55, 3.652),
    "#efe7d2",
  );
  b.kotak(B.cat, 0.012, 0.1, 0.01, -6.6, 2.59, 3.683, "#1b1b1b");
  b.tambah(B.cat, new THREE.BoxGeometry(0.012, 0.13, 0.01).rotateZ(-1.9).translate(-6.545, 2.53, 3.683), "#1b1b1b");
  const p2 = pp.clone();
  p2.position.set(-5.75, 1.9, -2.06);
  p2.scale.set(0.92, 0.92, 1);
  scene.add(p2);

  // Kabel, kotak meter dan paip pada muka bangunan
  for (const z of [3.5, -2.2, -7.9]) {
    b.kotak(B.cat, 0.1, 0.36, 0.26, -4.17, 2.0, z, "#b9b7ae");
    silinder(B.cat, 0.014, 0.014, 1.9, -4.19, 3.1, z + 0.06, "#8f8d86", 8);
  }

  await gerai(scene, { B, b, r, silinder, keluli, plastik, seramik, cawan, tenun, TAU });

  // Daun gugur di jalan dan laluan
  const daun = [];
  for (let i = 0; i < 900; i++) {
    const dekat = r() < 0.7;
    const x = dekat ? 3.9 + r() * 8 : -3.6 + r() * 7.3;
    const z = dekat ? -13 + r() * 15 : -30 + r() * 42;
    const y = x > 3.75 ? (x > 5.3 && (z < -7.3 || z > 2.1) ? 0.07 : 0.158) : 0.012;
    const s = 0.035 + r() * 0.045;
    daun.push([
      x,
      y,
      z,
      -Math.PI / 2 + (r() - 0.5) * 0.5,
      0,
      r() * TAU,
      s,
      s * 1.7,
      s,
      ["#8a5a20", "#a8842e", "#6b4a22", "#7d8a34", "#b0632a"][Math.floor(r() * 5)],
    ]);
  }
  tabur(
    scene,
    new THREE.CircleGeometry(0.5, 6),
    new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide }),
    daun,
    false,
  );

  b.siap(scene);

  // Model imbasan sebenar
  const hijau = (m) => {
    m.side = THREE.DoubleSide;
  };
  await Promise.all([
    salin(
      scene,
      "potted_plant_02",
      ["potted_plant_02_pot", "potted_plant_02_leaves"],
      [
        [-4.72, L, 3.15, 0.4, 0.95],
        [-4.8, L, -2.55, 2, 1.1],
        [-5.3, L, -2.6, 4, 0.8],
        [-4.75, L, -7.5, 1, 1.15],
        [6.0, 0.14, 1.5, 1, 1.2],
        [-4.75, L, 8.75, 5, 1.05],
      ],
      hijau,
    ),
    salin(
      scene,
      "potted_plant_04",
      ["potted_plant_04_pot", "potted_plant_04_plant", "potted_plant_04_dirt"],
      [
        [-4.3, 5.0, 5.0, 0, 1.2],
        [-4.3, 5.0, 6.2, 2, 1.1],
        [-4.3, 5.0, -4.9, 1, 1.25],
        [-4.3, 5.0, -5.25, 3, 1.1],
        [-4.3, 5.0, 0.6, 3, 1.2],
        [-4.85, L, -3.1, 0, 1.6],
        [-5.15, L, -3.15, 2, 1.3],
        [-4.8, L, -7.05, 0, 1.6],
      ],
      hijau,
    ),
    salin(scene, "plastic_monobloc_chair_01", "plastic_monobloc_chair_01", [
      [7.0, 0.14, 0.2, 1.7, 0.95],
      [8.55, 0.14, 0.25, -1.4, 0.95],
      [7.7, 0.14, 1.25, 3.0, 0.95],
      [10.1, 0.14, 0.7, 1.9, 0.95],
      [11.6, 0.14, 0.5, -1.5, 0.95],
      [-6.9, L, -9.6, 1.5, 0.95],
    ]),
    salin(scene, "cardboard_box_01", "cardboard_box_01", [
      [-5.0, L, -1.5, 0.3, 0.95],
      [-5.05, L + 0.33, -1.48, 0.1, 0.85],
      [-5.55, L, -1.55, 1.7, 0.9],
      [-6.8, L, -0.9, 1.4, 1],
      [-6.8, L + 0.34, -0.92, 1.5, 0.92],
      [11.9, 0.14, -5.6, 0.5, 0.9],
    ]),
    salin(scene, "plastic_crate_02", "plastic_crate_02", [
      [-6.9, L, 8.6, 1.5, 0.95],
      [-6.9, L + 0.25, 8.6, 1.55, 0.95],
      [-6.88, L + 0.5, 8.58, 1.45, 0.95],
      [11.9, 0.14, -4.9, 0.1, 0.95],
      [11.9, 0.39, -4.9, 0.05, 0.95],
      [-5.4, L, -13.1, 0.2, 0.95],
    ]),
    salin(scene, "utility_box_01", "utility_box_01_box", [[5.7, 0.14, -9.0, -1.57, 1]]),
    salin(scene, "exterior_aircon_unit", "exterior_aircon_unit", [
      [-4.2, 5.38, 3.95, 1.57, 0.85],
      [-4.2, 5.38, -7.3, 1.57, 0.85],
    ]),
    salin(scene, "exterior_aircon_unit", "exterior_aircon_unit_rusted", [
      [-4.2, 5.38, -1.75, 1.57, 0.85],
      [-4.2, 5.38, -13.1, 1.57, 0.85],
    ]),
    salin(scene, "metal_trash_can", "metal_trash_can_rust", [[5.0, 0.14, 3.0, 0.4, 0.95]]),
    salin(
      scene,
      "shrub_04",
      "shrub_04",
      Array.from({ length: 14 }, (_, i) => [
        5.9 + r() * 7,
        0.03,
        i % 2 ? 2.7 + r() * 0.8 : -8 - r() * 1.2,
        r() * 6,
        1.6 + r(),
      ]),
      hijau,
    ),
    salin(
      scene,
      "fern_02",
      "fern_02_b",
      Array.from({ length: 46 }, (_, i) =>
        i < 16
          ? [13.6 + Math.cos(i) * (1 + r()), 0.02, -10.5 + Math.sin(i) * (1 + r()), r() * 6, 0.9 + r() * 0.5]
          : [13 + r() * 9, 0.02, 2 - r() * 22, r() * 6, 0.8 + r() * 0.8],
      ),
      hijau,
    ),
    salin(
      scene,
      "fern_02",
      "fern_02_a",
      Array.from({ length: 90 }, () => [
        5.5 + r() * 9,
        0.02,
        r() > 0.5 ? 2.5 + r() * 9 : -8 - r() * 9,
        r() * 6,
        0.6 + r() * 0.6,
      ]),
      hijau,
    ),
  ]);
}

async function gerai(scene, { B, b, r, silinder, keluli, plastik, seramik, cawan, tenun, TAU }) {
  const Y = 0.14;
  const kanvasKain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  // Rangka aluminium dan atap zink
  for (const x of [6.6, 10.4])
    for (const z of [-6.4, -3.2])
      silinder(B.besi, 0.028, 0.028, x < 8 ? 2.55 : 2.95, x, Y + (x < 8 ? 1.27 : 1.47), z, "#a5a7a6", 10);
  const atap = new THREE.PlaneGeometry(4.6, 4.1, 150, 1).rotateX(-Math.PI / 2);
  const p = atap.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, 0);
  atap.rotateZ(0.105).translate(8.5, Y + 2.78, -4.8);
  b.tambah(Object.assign(B.zink, { side: THREE.DoubleSide }), atap, "#c7ccca");
  for (const z of [-6.4, -3.2])
    b.tambah(
      B.besi,
      new THREE.CylinderGeometry(0.022, 0.022, 4.4, 8).rotateZ(Math.PI / 2 + 0.105).translate(8.5, Y + 2.72, z),
      "#a5a7a6",
    );
  // Kain rentang di hadapan
  const rentang = kanvas(1024, 192, (c) => {
    c.fillStyle = "#b3261a";
    c.fillRect(0, 0, 1024, 192);
    c.fillStyle = "#f6d469";
    c.fillRect(0, 0, 1024, 12);
    c.fillRect(0, 180, 1024, 12);
    c.textAlign = "center";
    c.font = "italic 800 92px Georgia";
    c.fillText("Gerai Mak Limah", 512, 104);
    c.fillStyle = "#fff3da";
    c.font = "700 34px Verdana";
    c.fillText("NASI LEMAK · MEE GORENG · TEH TARIK", 512, 156);
  });
  const kain = new THREE.Mesh(
    new THREE.PlaneGeometry(3.7, 0.62, 30, 4),
    new THREE.MeshStandardMaterial({ map: rentang, roughness: 0.75, side: THREE.DoubleSide }),
  );
  const kp = kain.geometry.attributes.position;
  for (let i = 0; i < kp.count; i++) kp.setZ(i, Math.sin(kp.getX(i) * 5) * 0.02 + Math.sin(kp.getX(i) * 2.1) * 0.03);
  kain.geometry.computeVertexNormals();
  kain.position.set(6.42, Y + 2.24, -4.8);
  kain.rotation.y = -Math.PI / 2;
  kain.scale.x = 0.95;
  kain.castShadow = kain.receiveShadow = true;
  scene.add(kain);

  // Kaunter
  b.kotak(B.kayu, 0.7, 0.8, 3.0, 7.1, Y + 0.42, -4.8, "#8c5f36");
  for (let i = 0; i < 12; i++)
    b.kotak(B.kayu, 0.02, 0.78, 0.235, 6.74, Y + 0.42, -6.18 + i * 0.25, i % 2 ? "#9a6b3e" : "#845730");
  b.kotak(keluli, 0.84, 0.035, 3.12, 7.1, Y + 0.84, -4.8, "#cfd2d2");
  // Periuk, kuali dan peti kaca
  const periuk = (x, z, s, h) => {
    b.tambah(keluli, new THREE.CylinderGeometry(s, s, h, 30, 1, true).translate(x, Y + 0.86 + h / 2, z), "#dadcdc");
    b.tambah(
      keluli,
      new THREE.SphereGeometry(s * 1.02, 26, 8, 0, TAU, 0, 0.75)
        .scale(1, 0.55, 1)
        .translate(x, Y + 0.86 + h - s * 0.4, z),
      "#e2e3e2",
    );
    b.tambah(plastik, new THREE.SphereGeometry(0.022, 10, 8).translate(x, Y + 0.88 + h + s * 0.16, z), "#1a1a1a");
    for (const q of [-1, 1])
      b.tambah(
        keluli,
        new THREE.TorusGeometry(0.035, 0.007, 6, 12)
          .rotateX(Math.PI / 2)
          .translate(x, Y + 0.86 + h * 0.75, z + q * (s + 0.02)),
        "#c0c2c2",
      );
  };
  periuk(7.15, -3.75, 0.19, 0.26);
  periuk(7.2, -4.25, 0.15, 0.2);
  b.tambah(
    new THREE.MeshPhysicalMaterial({
      color: "#e4f0ee",
      transparent: true,
      opacity: 0.16,
      roughness: 0.04,
      vertexColors: true,
    }),
    new THREE.BoxGeometry(0.42, 0.42, 1.1).translate(6.98, Y + 1.08, -5.4),
    "#ffffff",
  );
  for (const [dx, dz] of [
    [-0.21, -0.55],
    [0.21, -0.55],
    [-0.21, 0.55],
    [0.21, 0.55],
  ])
    b.kotak(keluli, 0.015, 0.43, 0.015, 6.98 + dx, Y + 1.08, -5.4 + dz, "#b9bcbc");
  b.kotak(keluli, 0.44, 0.015, 1.12, 6.98, Y + 1.29, -5.4, "#cfd2d2");
  for (let i = 0; i < 15; i++) {
    const g = new THREE.ConeGeometry(0.062, 0.1, 4).rotateY(0.78 + r() * 0.3);
    b.tambah(
      plastik,
      g.translate(6.88 + (i % 3) * 0.12, Y + 0.93, -5.85 + Math.floor(i / 3) * 0.2),
      i % 2 ? "#5e7a33" : "#6e8a3c",
    );
  }
  for (let i = 0; i < 5; i++)
    b.tambah(
      seramik,
      new THREE.CylinderGeometry(0.11, 0.07, 0.018, 24).translate(7.3, Y + 0.875 + i * 0.016, -4.75),
      "#dfe6e2",
    );
  // Tong gas dan baldi
  silinder(B.cat, 0.16, 0.16, 0.46, 7.9, Y + 0.25, -6.0, "#c9a51e", 24);
  b.tambah(
    B.cat,
    new THREE.SphereGeometry(0.16, 22, 8, 0, TAU, 0, 1.57).scale(1, 0.5, 1).translate(7.9, Y + 0.48, -6.0),
    "#c9a51e",
  );
  b.tambah(B.cat, new THREE.TorusGeometry(0.08, 0.012, 8, 18).rotateX(1.57).translate(7.9, Y + 0.63, -6.0), "#c9a51e");
  b.tambah(
    plastik,
    new THREE.CylinderGeometry(0.17, 0.13, 0.28, 24, 1, true).translate(8.4, Y + 0.14, -6.1),
    "#2f6fa0",
  );

  // Meja plastik beralas dan payung
  for (const [x, z, w] of [
    [7.75, 0.3, "#b43a2c"],
    [10.85, 0.6, "#2f6a5a"],
  ]) {
    const m = new THREE.PlaneGeometry(1.15, 1.15, 24, 24).rotateX(-Math.PI / 2);
    const q = m.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const [a, c] = [q.getX(i), q.getZ(i)];
      const d = Math.max(Math.abs(a), Math.abs(c)) - 0.42;
      if (d > 0)
        q.setXYZ(
          i,
          Math.sign(a) * Math.min(Math.abs(a), 0.43 + d * 0.12 + Math.sin(c * 24) * d * 0.12),
          -d * 1.25,
          Math.sign(c) * Math.min(Math.abs(c), 0.43 + d * 0.12 + Math.sin(a * 24) * d * 0.12),
        );
    }
    m.computeVertexNormals();
    b.tambah(tenun, m.translate(x, Y + 0.735, z), w);
    for (const [dx, dz] of [
      [-0.36, -0.36],
      [0.36, -0.36],
      [-0.36, 0.36],
      [0.36, 0.36],
    ])
      silinder(plastik, 0.02, 0.026, 0.72, x + dx, Y + 0.36, z + dz, "#e8e6df", 10);
    cawan(x + 0.2, Y + 0.742, z - 0.12, "#e8ddc4");
    cawan(x - 0.18, Y + 0.742, z + 0.16, "#e8ddc4");
    b.tambah(
      seramik,
      new THREE.CylinderGeometry(0.12, 0.08, 0.02, 26).translate(x - 0.02, Y + 0.752, z - 0.02),
      "#e6ebe6",
    );
    b.tambah(
      plastik,
      new THREE.SphereGeometry(0.06, 16, 10, 0, TAU, 0, 1.5).scale(1, 0.8, 1).translate(x - 0.02, Y + 0.76, z - 0.02),
      "#efe9d8",
    );
  }
  silinder(B.besi, 0.022, 0.022, 2.4, 7.75, Y + 1.2, 0.3, "#d5d6d3", 12);
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * TAU;
    const a1 = ((i + 1) / 8) * TAU;
    const g = new THREE.BufferGeometry();
    const titik = [];
    const T = (s, u) => {
      const a = a0 + (a1 - a0) * u;
      const lentur = 1 - Math.sin(u * Math.PI) * 0.045 * s;
      return [
        7.75 + Math.cos(a) * 1.5 * s * lentur,
        Y + 2.52 - s * s * 0.5 - Math.sin(u * Math.PI) * -0.02 * s,
        0.3 + Math.sin(a) * 1.5 * s * lentur,
      ];
    };
    for (let s = 0; s < 6; s++)
      for (let u = 0; u < 5; u++) {
        const [a, c, d, e] = [
          T(s / 6, u / 5),
          T((s + 1) / 6, u / 5),
          T((s + 1) / 6, (u + 1) / 5),
          T(s / 6, (u + 1) / 5),
        ];
        titik.push(...a, ...d, ...c, ...a, ...e, ...d);
      }
    g.setAttribute("position", new THREE.Float32BufferAttribute(titik, 3));
    g.computeVertexNormals();
    b.tambah(kanvasKain, g, i % 2 ? "#d8ccb0" : "#96301f");
  }

  // Mentol bergantung di gerai
  const nyala = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffc46e").multiplyScalar(6) });
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), nyala);
    m.position.set(6.55, Y + 1.86, -6.25 + i * 0.6);
    scene.add(m);
  }
  const l = new THREE.PointLight("#ffb765", 14, 6, 1.8);
  l.position.set(7.3, Y + 2.1, -4.8);
  scene.add(l);
}

/** Wap dari periuk gerai dan cawan. */
export function buatWap(scene) {
  const t = kanvas(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, "rgba(255,255,255,.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  const kepul = [];
  for (let i = 0; i < 22; i++) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: t, color: "#ffe9cc", transparent: true, depthWrite: false, opacity: 0 }),
    );
    s.userData.f = i / 22;
    s.userData.z = i % 2 ? -3.75 : -4.25;
    scene.add(s);
    kepul.push(s);
  }
  return (masa) => {
    for (const s of kepul) {
      const u = (masa * 0.32 + s.userData.f) % 1;
      s.position.set(
        7.15 + Math.sin(masa * 0.8 + s.userData.f * 9) * 0.1 * u + u * 0.18,
        1.32 + u * 1.15,
        s.userData.z + Math.cos(masa * 0.6 + s.userData.f * 7) * 0.09 * u,
      );
      s.scale.setScalar(0.12 + u * 0.55);
      s.material.opacity = Math.sin(u * Math.PI) * 0.15;
    }
  };
}
