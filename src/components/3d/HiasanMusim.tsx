/** Hiasan di tiang lampu mengikut musim: satu jejaring, dikongsi oleh kedua-dua rupa. */
import { type Musim, musimKini } from "@/world/musim";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { streetLamps } from "./road-tiles";

const LEBAR = 2.4;
const TINGGI = 1.2;
/** Hiasan yang lebih jauh daripada ini (m) hanya beberapa piksel, jadi tidak dilukis. */
const JARAK_LUKIS = 95;
/** Senarai hiasan berdekatan disusun semula selepas kamera beralih sejauh ini (m). */
const LANGKAH = 6;
/** Susun semula selepas kamera berpusing 5°; pandangan 75° ke setiap sisi merangkumi skrin telefon yang lebar. */
const KOS_PUSING = Math.cos(Math.PI / 36);
const KOS_PANDANG = Math.cos((75 * Math.PI) / 180);

/** Bintang dengan `n` bucu berpusat di (x, y), bucu pertama ke atas. */
function bintang(n: number, x: number, y: number, luar: number, dalam: number): [number, number][] {
  return Array.from({ length: n * 2 }, (_, i) => {
    const r = i % 2 ? dalam : luar;
    const s = (i * Math.PI) / n - Math.PI / 2;
    return [x + Math.cos(s) * r, y + Math.sin(s) * r];
  });
}

/** Jalur Gemilang mengikut perkadaran rasmi: 28 × 14 unit, 14 jalur, kanton 14 × 8. */
function lukisBendera(c: CanvasRenderingContext2D, w: number, h: number) {
  const u = h / 14;
  for (let i = 0; i < 14; i++) {
    c.fillStyle = i % 2 ? "#ffffff" : "#cc0001";
    c.fillRect(0, i * u, w, u + 1);
  }
  c.fillStyle = "#010066";
  c.fillRect(0, 0, 14 * u, 8 * u);
  c.fillStyle = "#ffcc00";
  c.beginPath();
  c.arc(5.4 * u, 4 * u, 3 * u, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#010066";
  c.beginPath();
  c.arc(6.4 * u, 4 * u, 2.6 * u, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#ffcc00";
  c.beginPath();
  for (const [x, y] of bintang(14, 8.9 * u, 4 * u, 2.2 * u, 1.2 * u)) c.lineTo(x, y);
  c.fill();
}

function tekstur(w: number, h: number, lukis: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const kanvas = document.createElement("canvas");
  kanvas.width = w;
  kanvas.height = h;
  const c = kanvas.getContext("2d");
  if (c) lukis(c, w, h);
  const t = new THREE.CanvasTexture(kanvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Bendera tergantung di sisi tiang, dengan lipatan kain yang tetap. */
function bendera() {
  const g = new THREE.PlaneGeometry(LEBAR, TINGGI, 16, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i) / LEBAR + 0.5;
    p.setXYZ(i, s * LEBAR + 0.08, p.getY(i) + 4 - s * s * 0.22, Math.sin(s * 7) * 0.12 * s);
  }
  g.computeVertexNormals();
  return { g, bahan: new THREE.MeshStandardMaterial({ map: tekstur(512, 256, lukisBendera), roughness: 0.85 }) };
}

/** Anyaman ketupat: daun kelapa bersilang atas dan bawah, dengan bayang di setiap lipatan. */
function lukisAnyaman(c: CanvasRenderingContext2D, w: number) {
  const n = 8;
  const s = w / n;
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++) {
      const tegak = (x + y) % 2 === 0;
      const g = tegak
        ? c.createLinearGradient(0, y * s, 0, (y + 1) * s)
        : c.createLinearGradient(x * s, 0, (x + 1) * s, 0);
      const [gelap, cerah] = tegak ? ["#4c7a26", "#86b046"] : ["#6f9434", "#b9c866"];
      g.addColorStop(0, gelap);
      g.addColorStop(0.5, cerah);
      g.addColorStop(1, gelap);
      c.fillStyle = g;
      c.fillRect(x * s, y * s, s, s);
    }
}

function ketupat() {
  const badan = new THREE.BoxGeometry(1, 1, 1, 8, 8, 1);
  const p = badan.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i) * 2, p.getY(i) * 2];
    // Tebal di tengah, nipis di tepi, dan sisinya melengkung sedikit ke dalam seperti anyaman yang berisi.
    const tebal = 0.06 + 0.34 * Math.sqrt((1 - x * x * 0.96) * (1 - y * y * 0.96));
    p.setXYZ(
      i,
      x * 0.42 * (1 - 0.08 * (1 - y * y)),
      y * 0.42 * (1 - 0.08 * (1 - x * x)),
      Math.sign(p.getZ(i)) * tebal * 0.62,
    );
  }
  badan.rotateZ(Math.PI / 4);
  const jalur = (lebar: number, panjang: number, x: number, y: number, condong: number) => {
    const g = new THREE.BoxGeometry(lebar, panjang, 0.015);
    g.translate(0, -panjang / 2, 0);
    g.rotateZ(condong);
    g.translate(x, y, 0);
    return g;
  };
  const g = mergeGeometries([
    badan,
    jalur(0.03, 0.6, 0, 1.15, 0),
    jalur(0.06, 0.62, -0.02, -0.5, -0.24),
    jalur(0.06, 0.5, 0.02, -0.5, 0.2),
    // Dahan kecil yang memegang tali pada tiang.
    jalur(0.04, 0.72, 0.02, 1.14, -Math.PI / 2),
  ]);
  g.translate(0.68, 3.75, 0);
  g.computeVertexNormals();
  return { g, bahan: new THREE.MeshStandardMaterial({ map: tekstur(256, 256, lukisAnyaman), roughness: 0.75 }) };
}

/** Bulan sabit dan bintang yang menyala pada waktu malam. */
function sabit() {
  const bulan = new THREE.Shape();
  bulan.absarc(0, 0, 0.48, 0.65, Math.PI * 2 - 0.65, false);
  bulan.absarc(0.2, 0, 0.352, Math.PI * 2 - 0.97, 0.97, true);
  const bin = new THREE.Shape(bintang(5, 0.3, 0, 0.2, 0.085).map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry([bulan, bin], { depth: 0.05, bevelEnabled: false, curveSegments: 20 });
  g.scale(1.5, 1.5, 1);
  g.translate(0.95, 3.9, -0.025);
  return {
    g,
    bahan: new THREE.MeshStandardMaterial({ color: "#f2c230", emissive: "#d99a10", emissiveIntensity: 0.55 }),
  };
}

/** Kumpul bahagian berwarna menjadi satu geometri. Warna yang salurannya penuh (`ff`) menyala seperti lampu. */
function himpun() {
  const bahagian: THREE.BufferGeometry[] = [];
  const cat = (g: THREE.BufferGeometry, warna: string) => {
    const h = g.index ? g.toNonIndexed() : g;
    const c = new THREE.Color(warna);
    const p = h.attributes.position;
    const w = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) c.toArray(w, i * 3);
    h.setAttribute("color", new THREE.BufferAttribute(w, 3));
    h.deleteAttribute("uv");
    bahagian.push(h);
  };
  const siap = () => {
    const g = mergeGeometries(bahagian);
    for (const x of bahagian) x.dispose();
    const bahan = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    bahan.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
      totalEmissiveRadiance += vColor.rgb * step(0.98, max(vColor.r, max(vColor.g, vColor.b))) * 1.3;`,
      );
    };
    return { g, bahan };
  };
  return { cat, siap };
}

/** Kalungan daun pain dengan bebola, reben merah dan lampu kecil yang melilit tiang. */
function kalungan() {
  const { cat, siap } = himpun();
  const [cx, cy, r] = [0.78, 3.55, 0.46];
  // Ranting pendek yang bertindih memberi tepi berbulu, bukan gelang licin.
  for (let i = 0; i < 84; i++) {
    const a = (i / 84) * Math.PI * 2;
    const g = new THREE.ConeGeometry(0.055, 0.34, 4, 1, true);
    g.rotateX(((i % 3) - 1) * 0.75);
    g.rotateZ(a + (i % 2 ? 0.62 : -0.62));
    g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r, ((i % 3) - 1) * 0.05);
    cat(g, ["#1f4a26", "#2c6132", "#173a1f"][i % 3]);
  }
  const bebola = ["#c81e1e", "#e8b53a", "#d8dde2"];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    for (const s of [-1, 1])
      cat(
        new THREE.SphereGeometry(0.054, 6, 3).translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r, s * 0.11),
        bebola[i % 3],
      );
  }
  for (const s of [-1, 1]) {
    cat(new THREE.TorusGeometry(0.11, 0.032, 4, 9).scale(1.3, 0.8, 1.4).translate(cx + s * 0.14, cy - r, 0), "#b51616");
    cat(
      new THREE.BoxGeometry(0.075, 0.36, 0.05).rotateZ(s * 0.35).translate(cx + s * 0.08, cy - r - 0.2, 0),
      "#b51616",
    );
  }
  // Dahan kecil yang memegang kalungan pada tiang.
  cat(new THREE.BoxGeometry(cx - r, 0.05, 0.05).translate((cx - r) / 2, cy, 0), "#3a3f42");
  const lampu = ["#ffd98a", "#ff5a4a", "#7dffa0", "#7ac4ff"];
  for (let i = 0; i < 36; i++) {
    const a = i * 0.87;
    cat(
      new THREE.OctahedronGeometry(0.038).translate(Math.cos(a) * 0.13, 0.9 + i * 0.075, Math.sin(a) * 0.13),
      lampu[i % 4],
    );
  }
  return siap();
}

type Cat = ReturnType<typeof himpun>["cat"];
/** Dahan mendatar yang memegang hiasan pada tiang, sejauh `x` dan setinggi `y`. */
const dahan = (cat: Cat, x: number, y: number) =>
  cat(new THREE.BoxGeometry(x, 0.05, 0.05).translate(x / 2, y, 0), "#3a3f42");

/** Dua tanglung merah bertulang emas dengan jambul. */
function tanglung() {
  const { cat, siap } = himpun();
  dahan(cat, 0.86, 4.28);
  for (const [y, r] of [
    [3.72, 0.34],
    [2.94, 0.25],
  ]) {
    const x = 0.72;
    cat(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 4).translate(x, y + r + 0.12, 0), "#c99a35");
    cat(new THREE.SphereGeometry(r, 14, 9).scale(1, 0.82, 1).translate(x, y, 0), "#ff2f1f");
    for (let k = 0; k < 7; k++)
      cat(
        new THREE.TorusGeometry(r * 1.005, 0.008, 3, 18, Math.PI)
          .rotateZ(-Math.PI / 2)
          .scale(1, 0.82, 1)
          .rotateY((k / 7) * Math.PI * 2)
          .translate(x, y, 0),
        "#d9a63c",
      );
    for (const s of [-1, 1])
      cat(new THREE.CylinderGeometry(r * 0.46, r * 0.46, 0.07, 12).translate(x, y + s * r * 0.82, 0), "#d9a63c");
    cat(new THREE.CylinderGeometry(0.018, 0.045, 0.34, 6).translate(x, y - r * 0.82 - 0.2, 0), "#d9a63c");
  }
  return siap();
}

/** Ikatan padi masak dengan reben manik. */
function padi() {
  const { cat, siap } = himpun();
  dahan(cat, 0.8, 4.2);
  const [x, y] = [0.66, 3.62];
  cat(new THREE.CylinderGeometry(0.012, 0.012, 0.56, 4).translate(x, 3.92, 0), "#7a5230");
  for (let k = 0; k < 34; k++) {
    const a = k * 2.4;
    const luar = 0.1 + ((k * 7) % 11) * 0.026;
    const [cx, cz] = [Math.cos(a) * luar, Math.sin(a) * luar];
    const panjang = 0.72 + ((k * 5) % 7) * 0.03;
    // Batang diikat di atas dan terbuka ke bawah; tangkai padinya melentur keluar di hujung.
    const condong = Math.atan2(luar, panjang);
    const letak = (g: THREE.BufferGeometry) =>
      g
        .rotateZ(condong)
        .rotateY(-a)
        .translate(x + cx * 0.08, y, cz * 0.08);
    cat(
      letak(new THREE.CylinderGeometry(0.009, 0.011, panjang, 4).translate(0, -panjang / 2, 0)),
      k % 2 ? "#b79a4a" : "#c9ab56",
    );
    cat(
      letak(new THREE.ConeGeometry(0.042, 0.32, 5).rotateX(Math.PI).translate(0, -panjang - 0.08, 0)),
      ["#dcae3e", "#e8c25a", "#cf9c30"][k % 3],
    );
  }
  cat(new THREE.ConeGeometry(0.13, 0.24, 9).translate(x, y + 0.1, 0), "#b79a4a");
  for (const [dy, warna] of [
    [-0.06, "#b3202a"],
    [-0.11, "#f2ede0"],
    [-0.16, "#17191c"],
    [-0.21, "#e0a02a"],
  ] as const)
    cat(new THREE.TorusGeometry(0.085, 0.032, 5, 14).rotateX(Math.PI / 2).translate(x, y + dy, 0), warna);
  return siap();
}

/** Pelita gangsa gantung dengan kalungan bunga dan daun mempelam. */
function pelitaGantung() {
  const { cat, siap } = himpun();
  dahan(cat, 1.28, 4.25);
  const x = 0.7;
  cat(new THREE.CylinderGeometry(0.014, 0.014, 0.72, 5).translate(x, 3.88, 0), "#c9952f");
  const badan = [
    [0.02, -0.16],
    [0.09, -0.1],
    [0.05, -0.04],
    [0.22, 0.02],
    [0.29, 0.1],
    [0.27, 0.12],
    [0.1, 0.07],
    [0.05, 0.2],
    [0.09, 0.28],
    [0.02, 0.36],
  ].map(([a, b]) => new THREE.Vector2(a, b));
  cat(new THREE.LatheGeometry(badan, 16).translate(x, 3.18, 0), "#d3a03a");
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    cat(
      new THREE.SphereGeometry(0.05, 6, 5).scale(1, 1.9, 1).translate(x + Math.cos(a) * 0.23, 3.37, Math.sin(a) * 0.23),
      "#ffb84a",
    );
  }
  // Kalungan dari tiang ke hujung dahan.
  for (let k = 0; k <= 15; k++) {
    const t = k / 15;
    const [px, py] = [0.1 + t * 1.14, 4.2 - Math.sin(Math.PI * t) * 0.44];
    for (const z of [-0.13, 0.13])
      cat(new THREE.IcosahedronGeometry(0.06, 0).translate(px, py, z), k % 2 ? "#f0a41e" : "#e0591a");
    if (k % 3 === 1)
      cat(new THREE.SphereGeometry(0.1, 6, 4).scale(0.4, 1.4, 0.15).translate(px, py - 0.18, 0.13), "#2f7a3a");
  }
  return siap();
}

const BENTUK: Partial<Record<Musim, () => { g: THREE.BufferGeometry; bahan: THREE.MeshStandardMaterial }>> = {
  merdeka: bendera,
  raya: ketupat,
  ramadan: sabit,
  krismas: kalungan,
  cina: tanglung,
  gawai: padi,
  deepavali: pelitaGantung,
};

export function HiasanMusim() {
  const hiasan = useMemo(() => {
    const musim = musimKini();
    const bina = musim && BENTUK[musim];
    if (!bina) return null;
    const { g, bahan } = bina();
    bahan.side = THREE.DoubleSide;
    const lampu = streetLamps();
    const m = new THREE.InstancedMesh(g, bahan, lampu.length);
    const o = new THREE.Object3D();
    const tiang = lampu.map(({ x, z, rotY }) => {
      o.position.set(x, 0, z);
      // Menghadap pemandu dan menjauhi jalan: +x di jalan utara-selatan, -z di jalan timur-barat.
      o.rotation.y = rotY ? 0 : Math.PI / 2;
      o.updateMatrix();
      return { x, z, matriks: o.matrix.clone() };
    });
    m.count = 0;
    m.frustumCulled = false;
    const tadi = new THREE.Vector2(Number.POSITIVE_INFINITY, 0);
    const arah = new THREE.Vector3();
    const arahTadi = new THREE.Vector3();
    const susun = (kamera: THREE.Camera) => {
      const { x, z } = kamera.position;
      kamera.getWorldDirection(arah).setY(0).normalize();
      if (Math.hypot(x - tadi.x, z - tadi.y) < LANGKAH && arah.dot(arahTadi) > KOS_PUSING) return;
      tadi.set(x, z);
      arahTadi.copy(arah);
      m.count = 0;
      for (const t of tiang) {
        const [dx, dz] = [t.x - x, t.z - z];
        const jarak = Math.hypot(dx, dz);
        // Tiang di belakang kamera tidak dilukis; yang dekat kekal kerana ia boleh masuk dari tepi skrin.
        if (jarak < JARAK_LUKIS && (jarak < 16 || dx * arah.x + dz * arah.z > jarak * KOS_PANDANG))
          m.setMatrixAt(m.count++, t.matriks);
      }
      m.instanceMatrix.needsUpdate = true;
    };
    m.name = "hiasan-musim";
    m.userData.noCastShadow = true;
    return { m, susun };
  }, []);
  useFrame(({ camera }) => hiasan?.susun(camera));
  const mesh = hiasan?.m;
  useEffect(
    () => () => {
      if (!mesh) return;
      mesh.geometry.dispose();
      const bahan = mesh.material as THREE.MeshStandardMaterial;
      bahan.map?.dispose();
      bahan.dispose();
      mesh.dispose();
    },
    [mesh],
  );
  return mesh ? <primitive object={mesh} /> : null;
}
