/** Hiasan di tiang lampu mengikut musim: satu jejaring, dikongsi oleh kedua-dua rupa. */
import { type Musim, musimKini } from "@/world/musim";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { streetLamps } from "./road-tiles";

const LEBAR = 2.4;
const TINGGI = 1.2;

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

const BENTUK: Partial<Record<Musim, () => { g: THREE.BufferGeometry; bahan: THREE.MeshStandardMaterial }>> = {
  merdeka: bendera,
  raya: ketupat,
  ramadan: sabit,
};

export function HiasanMusim() {
  const mesh = useMemo(() => {
    const musim = musimKini();
    const bina = musim && BENTUK[musim];
    if (!bina) return null;
    const { g, bahan } = bina();
    bahan.side = THREE.DoubleSide;
    const lampu = streetLamps();
    const m = new THREE.InstancedMesh(g, bahan, lampu.length);
    const o = new THREE.Object3D();
    for (const [i, { x, z, rotY }] of lampu.entries()) {
      o.position.set(x, 0, z);
      // Menghadap pemandu dan menjauhi jalan: +x di jalan utara-selatan, -z di jalan timur-barat.
      o.rotation.y = rotY ? 0 : Math.PI / 2;
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.computeBoundingSphere();
    m.name = "hiasan-musim";
    m.userData.noCastShadow = true;
    return m;
  }, []);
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
  return mesh && <primitive object={mesh} />;
}
