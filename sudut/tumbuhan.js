import * as THREE from "three";
import { Tree } from "../src/components/3d/realistik/vendor/ez-tree.js";
import { rawak, suntik } from "./bahan.js";
import { ARAH_MATAHARI } from "./cahaya.js";

export const angin = { masa: { value: 0 }, kuat: { value: 1 } };
const M = ARAH_MATAHARI;
const ARAH = `vec3(${M.x}, ${M.y}, ${M.z})`;

/** Cahaya matahari yang menembusi daun apabila dilihat menghala ke matahari. */
const TEMBUS = (warna, kuat) => `{
  vec3 mv = normalize((viewMatrix * vec4(${ARAH}, 0.0)).xyz);
  float lihat = pow(max(dot(normalize(vViewPosition), -mv), 0.0), 2.0);
  totalEmissiveRadiance += diffuseColor.rgb * ${warna} * (0.14 + lihat * 0.95) * ${kuat};
}`;

function bahanDaun(asal, tinta, kuat = "1.0") {
  return suntik(
    new THREE.MeshStandardMaterial({
      map: asal.map,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.62,
      color: tinta,
    }),
    {
      seragam: { masaAngin: angin.masa },
      bucuAtas: "uniform float masaAngin;",
      bucu: `{ float f = position.x * 0.21 + position.z * 0.17;
        transformed += normal * 0.0;
        transformed.x += (sin(masaAngin * 1.3 + f) + 0.5 * sin(masaAngin * 3.1 + f * 3.0)) * 0.32;
        transformed.y += sin(masaAngin * 2.3 + f * 2.0) * 0.16; }`,
      warna:
        "float dv = fbm(vW.xz * 0.9 + vW.y); diffuseColor.rgb *= mix(vec3(0.62, 0.72, 0.55), vec3(1.25, 1.16, 0.85), dv);",
      normal: "normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.35));",
      pancar: TEMBUS("vec3(1.5, 1.25, 0.5)", kuat),
      tajam: true,
    },
  );
}

function pokok(pratetap, benih, ubah) {
  const t = new Tree();
  t.loadPreset(pratetap);
  t.options.seed = benih;
  ubah?.(t.options);
  t.generate();
  return t;
}

/** Tepi hutan jauh: gambar pokok sebenar pada satah yang sentiasa menghadap kamera. */
function buatHutan(scene, t, renderer) {
  const s = new THREE.Scene();
  const daun = new THREE.MeshBasicMaterial({
    map: t.leavesMesh.material.map,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    color: "#c3cc90",
  });
  const batang = new THREE.MeshBasicMaterial({ map: t.branchesMesh.material.map, color: "#6d6250" });
  s.add(new THREE.Mesh(t.leavesMesh.geometry, daun), new THREE.Mesh(t.branchesMesh.geometry, batang));
  const kotak = new THREE.Box3().setFromObject(s);
  const saiz = kotak.getSize(new THREE.Vector3());
  const lebar = Math.max(saiz.x, saiz.z) * 1.04;
  const kam = new THREE.OrthographicCamera(-lebar / 2, lebar / 2, saiz.y, 0, 0.1, 400);
  kam.position.set(0, 0, 200);
  const rt = new THREE.WebGLRenderTarget(512, 512, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    samples: 4,
  });
  const [tm, warnaLama] = [renderer.toneMapping, renderer.getClearAlpha()];
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor("#2c3a16", 0);
  renderer.setRenderTarget(rt);
  renderer.clear();
  renderer.render(s, kam);
  renderer.setRenderTarget(null);
  renderer.setClearColor("#000000", warnaLama);
  renderer.toneMapping = tm;

  const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const bahan = suntik(new THREE.MeshStandardMaterial({ map: rt.texture, alphaTest: 0.45, roughness: 1 }), {
    bucu: "{ vec3 c = instanceMatrix[3].xyz; vec2 d = normalize(cameraPosition.xz - c.xz); transformed = vec3(position.x * d.y, position.y, -position.x * d.x); }",
    warna: "diffuseColor.rgb *= mix(0.5, 1.45, fbm(vW.xy * 0.35 + vW.z)) * mix(0.45, 1.1, smoothstep(0.0, 6.0, vW.y));",
    normal:
      "normal = normalize((viewMatrix * vec4(normalize(vec3(cameraPosition.x - vW.x, 9.0, cameraPosition.z - vW.z) * vec3(0.02, 0.1, 0.02)), 0.0)).xyz);",
  });
  const r = rawak(404);
  const N = 2300;
  const im = new THREE.InstancedMesh(g, bahan, N);
  const o = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const u = r() * r();
    const a = r() * Math.PI * 2;
    // Bentuk lonjong mengikut jalan: x ±44, z dari -100 ke 56
    const k = 1 + u * 0.85;
    o.position.set(Math.sin(a) * 50 * k + (r() - 0.5) * 6, 0.2, -22 - Math.cos(a) * 82 * k);
    // Satu pertiga menjadi semak samun: batangnya terbenam supaya tepi hutan tidak seperti pagar
    const semak = i % 3 === 0;
    const h = semak ? 6 + r() * 5 : 8 + r() * 7;
    if (semak) {
      o.position.y = -h * 0.42;
      o.position.x *= 0.955;
      o.position.z = -22 + (o.position.z + 22) * 0.965;
    }
    o.scale.set((h * lebar) / saiz.y, h, (h * lebar) / saiz.y);
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
  }
  im.frustumCulled = false;
  scene.add(im);
}

export function buatPokok(scene, renderer) {
  const hasil = [];
  // Daun majmuk "ash" paling hampir dengan pokok hujan dan angsana.
  const tropika = (o, saiz, bil) => {
    o.leaves.type = "ash";
    o.leaves.size = saiz;
    o.leaves.count = bil;
    o.leaves.sizeVariance = 0.5;
    o.leaves.start = 0.05;
  };
  const besar = pokok("Oak Large", 4127, (o) => {
    Object.assign(o.branch.length, { 0: 36, 1: 40, 2: 22, 3: 9 });
    Object.assign(o.branch.children, { 0: 11, 1: 7, 2: 5 });
    o.branch.angle[1] = 62;
    o.branch.radius[0] = 3.4;
    tropika(o, 4.6, 11);
  });
  const sederhana = pokok("Ash Medium", 911, (o) => tropika(o, 4.2, 20));
  const jauh = pokok("Oak Medium", 77, (o) => tropika(o, 6.4, 9));
  const kulit = (asal, t) =>
    suntik(new THREE.MeshStandardMaterial({ map: asal.map, normalMap: asal.normalMap, roughness: 0.95, color: t }), {
      warna:
        "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.14, 0.05), smoothstep(0.5, 0.75, fbm(vW.xz * 2.0 + vW.y * 1.4)) * 0.55 * smoothstep(5.0, 0.5, vW.y));",
    });

  const letak = (t, tinta, senarai, kuat, bayang = true) => {
    const bahan = [kulit(t.branchesMesh.material, "#b8a893"), bahanDaun(t.leavesMesh.material, tinta, kuat)];
    [t.branchesMesh, t.leavesMesh].forEach((m, i) => {
      const im = new THREE.InstancedMesh(m.geometry, bahan[i], senarai.length);
      const o = new THREE.Object3D();
      senarai.forEach(([x, z, s, rot], n) => {
        o.position.set(x, 0, z);
        o.rotation.y = rot;
        o.scale.setScalar(s);
        o.updateMatrix();
        im.setMatrixAt(n, o.matrix);
      });
      im.castShadow = bayang;
      im.receiveShadow = true;
      im.frustumCulled = false;
      scene.add(im);
      hasil.push(im);
    });
  };
  letak(besar, "#c3cf86", [[13.6, -10.5, 0.15, 0.4]], "1.0");
  letak(
    sederhana,
    "#c9d28c",
    [
      [7.2, 13.5, 0.17, 2.1],
      [6.6, -27, 0.17, 0.6],
      [-6.4, -21.5, 0.13, 4.0],
    ],
    "1.0",
  );
  const r = rawak(31);
  const latar = [];
  for (let i = 0; i < 46; i++) {
    const kanan = r() > 0.42;
    const z = -34 - r() * 75;
    const x = kanan ? 9 + r() * 48 : -17 - r() * 45;
    latar.push([x, z, 0.12 + r() * 0.09, r() * 6.28]);
  }
  for (let i = 0; i < 16; i++) latar.push([22 + r() * 26, 22 - r() * 58, 0.12 + r() * 0.08, r() * 6.28]);
  letak(jauh, "#b3bf78", latar, "0.8", false);
  buatHutan(scene, jauh, renderer);
  return hasil;
}

/** Bunga liar kecil di tepi laluan dan padang. */
export function buatBunga(scene) {
  const r = rawak(63);
  const pos = [];
  const c = [];
  const kelopak = 6;
  for (let i = 0; i < kelopak; i++) {
    const [a, d] = [(i / kelopak) * 6.283, 0.42];
    const T = (s, q, y) => [Math.cos(a + q) * s, y, Math.sin(a + q) * s];
    pos.push(
      ...T(0.12, 0, 0),
      ...T(0.8, d, 0.16),
      ...T(0.8, -d, 0.16),
      ...T(0.8, -d, 0.16),
      ...T(0.8, d, 0.16),
      ...T(1, 0, 0.1),
    );
    pos.push(...T(0.24, 0, 0.09), ...T(0.24, -1.05, 0.09), 0, 0.14, 0);
    for (let k = 0; k < 6; k++) c.push(1, 1, 1);
    for (let k = 0; k < 3; k++) c.push(1, 0.55, 0.05);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  const bahan = suntik(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), {
    seragam: { masaAngin: angin.masa },
    bucuAtas: "uniform float masaAngin;",
    bucu: "transformed.x += sin(masaAngin * 1.7 + instanceMatrix[3][0] * 0.5 + instanceMatrix[3][2] * 0.35) * 1.3;",
    pancar: TEMBUS("vec3(1.0)", "0.8"),
  });
  const N = 1500;
  const im = new THREE.InstancedMesh(g, bahan, N);
  const o = new THREE.Object3D();
  const warna = ["#ffffff", "#fff3c4", "#ffd23e", "#f59ac0", "#c9a4f0"].map((w) => new THREE.Color(w));
  for (let i = 0; i < N; i++) {
    // Berkelompok, bukan rata
    const k = Math.floor(r() * 46);
    const b = rawak(k * 71 + 5);
    const [kx, kz] = [5.6 + b() * b() * 14, b() > 0.5 ? 2.6 + b() * 14 : -8.2 - b() * 22];
    const x = Math.max(5.42, kx + (r() + r() - 1) * 1.3);
    const z = kz + (r() + r() - 1) * 1.5;
    const s = 0.026 + r() * 0.024;
    o.position.set(x, 0.3 + r() * 0.26, kz > 0 ? Math.max(z, 2.35) : Math.min(z, -7.6));
    o.rotation.set((r() - 0.5) * 0.9, r() * 6, (r() - 0.5) * 0.9);
    o.scale.setScalar(s);
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, warna[k % 5]);
  }
  im.receiveShadow = true;
  im.frustumCulled = false;
  scene.add(im);
}

/** Rumpun rumput berhelai dengan warna dan lentur sendiri. */
export function buatRumput(scene) {
  const r = rawak(19);
  const pos = [];
  const t = [];
  const normal = [];
  const HELAI = 11;
  for (let h = 0; h < HELAI; h++) {
    const a = r() * 6.28;
    const cx = (r() - 0.5) * 0.16;
    const cz = (r() - 0.5) * 0.16;
    const tinggi = 0.55 + r() * 0.55;
    const condong = 0.12 + r() * 0.4;
    const lebar = 0.007 + r() * 0.006;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const di = (s, sisi) => [
      cx + dx * condong * s * s - dz * lebar * sisi * (1 - s * 0.9),
      tinggi * s * (1 - 0.16 * s * condong),
      cz + dz * condong * s * s + dx * lebar * sisi * (1 - s * 0.9),
    ];
    for (let k = 0; k < 3; k++) {
      const [s0, s1] = [k / 3, (k + 1) / 3];
      const v = [di(s0, -1), di(s0, 1), di(s1, 1), di(s0, -1), di(s1, 1), di(s1, -1)];
      const st = [s0, s0, s1, s0, s1, s1];
      v.forEach((q, i) => {
        pos.push(...q);
        t.push(st[i], h / HELAI);
        normal.push(dx * 0.25, 1, dz * 0.25);
      });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(t, 2));
  const bahan = suntik(
    new THREE.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 0.75,
      side: THREE.DoubleSide,
      defines: { USE_UV: "" },
    }),
    {
      seragam: { masaAngin: angin.masa },
      bucuAtas: "uniform float masaAngin;",
      bucu: `{ vec2 a = vec2(instanceMatrix[3][0], instanceMatrix[3][2]); float k = uv.x * uv.x;
      float g1 = sin(masaAngin * 1.7 + a.x * 0.5 + a.y * 0.35) * 0.5 + 0.5; float g2 = sin(masaAngin * 4.3 + a.x * 2.7 + uv.y * 9.0);
      transformed.x += k * (g1 * 0.2 + g2 * 0.035); transformed.z += k * g1 * 0.08; }`,
      warna: `float lebat = fbm(vW.xz * 0.55); vec3 bw = mix(vec3(0.03, 0.055, 0.012), vec3(0.05, 0.075, 0.016), vUv.y);
      vec3 hj = mix(vec3(0.1, 0.21, 0.025), vec3(0.27, 0.32, 0.06), smoothstep(0.4, 0.78, lebat + (vUv.y - 0.5) * 0.4));
      diffuseColor.rgb = mix(bw, hj, pow(vUv.x, 0.8));`,
      pancar: TEMBUS("vec3(0.95, 1.25, 0.3)", "vUv.x * 0.85"),
    },
  );

  const titik = [];
  const tolak = (x, z) => (x > 5.0 && x < 12.9 && z > -7.6 && z < 2.4) || (x < 5.35 && x > -8.6);
  const tabur = (n, x0, x1, z0, z1, s0, s1) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + r() * (x1 - x0);
      const z = z0 + r() * (z1 - z0);
      if (!tolak(x, z)) titik.push([x, z, s0 + r() * r() * (s1 - s0)]);
    }
  };
  tabur(26000, 5.3, 16, -34, 20, 0.2, 0.62);
  tabur(9000, 5.3, 10, 2.1, 12, 0.18, 0.5);
  tabur(9000, 12.9, 34, -44, 20, 0.4, 1.1);
  tabur(9000, 30, 62, -80, 50, 0.9, 1.7);
  tabur(4000, 5.4, 30, -86, -40, 0.8, 1.5);
  tabur(4000, 5.4, 34, 20, 50, 0.7, 1.4);
  tabur(5000, 5.4, 6.2, -34, 20, 0.2, 0.6);
  tabur(2600, -8, -4.3, -44, -14, 0.3, 0.9);
  tabur(5000, -30, -8.6, -50, -14.5, 0.4, 1.1);
  // Rumput liar di celah batu dan kaki gerai
  for (let i = 0; i < 900; i++) {
    const sisi = Math.floor(r() * 3);
    const [x, z] =
      sisi === 0
        ? [5.3 + r() * 0.12, 20 - r() * 54]
        : sisi === 1
          ? [5.3 + r() * 7.5, 2.05 + r() * 0.3]
          : [12.65 + r() * 0.3, -7.4 + r() * 9.6];
    titik.push([x, z, 0.15 + r() * 0.4]);
  }
  const im = new THREE.InstancedMesh(g, bahan, titik.length);
  const o = new THREE.Object3D();
  titik.forEach(([x, z, s], i) => {
    o.position.set(x, 0.03, z);
    o.rotation.y = r() * 6.28;
    o.scale.set(s * 1.1, s, s * 1.1);
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
  });
  im.receiveShadow = true;
  im.castShadow = false;
  im.frustumCulled = false;
  scene.add(im);
  return im;
}
