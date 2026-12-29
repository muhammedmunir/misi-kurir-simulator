import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { pasangHuruf } from "../../huruf-muat";
import { rawak, seragam } from "../bahan";
import type { Papan } from "./jenis";
import type { Bangunan } from "./susun-bangunan";

const LAJUR = 4;
const [LEBAR, TINGGI] = [512, 96];
const GAYA = [
  ["#17473f", "#f3dfae"],
  ["#8f2a1c", "#f7e7bd"],
  ["#23415c", "#f1ead6"],
  ["#e7d9b5", "#23415c"],
  ["#f0e2c0", "#7b2f3c"],
  ["#26364a", "#f0e4c6"],
];

/** Semua papan nama dalam satu tekstur dan satu lukisan. */
export function buatPapanNama(senarai: readonly { bangunan: Bangunan; papan: readonly Papan[] }[]) {
  const isi = senarai.flatMap(({ bangunan, papan }) =>
    papan.flatMap((p, i) => (bangunan.nama[i] ? [{ bangunan, p, teks: bangunan.nama[i], i }] : [])),
  );
  const teks = [...new Set(isi.map((s) => s.teks))];
  /** Pemampatan mendatar supaya huruf tidak teregang pada papan yang panjang. */
  const mampat = teks.map((t) => {
    const p = isi.find((s) => s.teks === t)?.p;
    return p ? LEBAR / TINGGI / (p.w / p.h) : 1;
  });
  const baris = Math.ceil(teks.length / LAJUR);
  const kanvas = document.createElement("canvas");
  kanvas.width = LAJUR * LEBAR;
  kanvas.height = THREE.MathUtils.ceilPowerOfTwo(baris * TINGGI);
  const c = kanvas.getContext("2d");
  if (c)
    teks.forEach((t, n) => {
      const [latar, tinta] = GAYA[n % GAYA.length];
      c.save();
      c.translate((n % LAJUR) * LEBAR, Math.floor(n / LAJUR) * TINGGI);
      c.fillStyle = latar;
      c.fillRect(0, 0, LEBAR, TINGGI);
      c.strokeStyle = tinta;
      c.lineWidth = 4;
      c.strokeRect(8, 8, LEBAR - 16, TINGGI - 16);
      c.fillStyle = tinta;
      c.textAlign = "center";
      c.textBaseline = "middle";
      const muat = (LEBAR - 50) / mampat[n];
      pasangHuruf(c, t, 54, muat, (s) => `700 ${s}px "Barlow Condensed", "Arial Narrow", sans-serif`);
      c.save();
      c.translate(LEBAR / 2, TINGGI / 2 + 3);
      c.scale(mampat[n], 1);
      c.fillText(t, 0, 0);
      c.restore();
      const r = rawak(n * 97 + 5);
      for (let i = 0; i < 130; i++) {
        c.globalAlpha = r() * 0.14;
        c.fillStyle = r() > 0.5 ? "#2c241a" : "#d8c9a8";
        c.fillRect(r() * LEBAR, r() * TINGGI, r() * 24, 1 + r() * 3);
      }
      c.restore();
    });
  const peta = new THREE.CanvasTexture(kanvas);
  peta.colorSpace = THREE.SRGBColorSpace;
  peta.anisotropy = 8;
  const bahagian = isi.map(({ bangunan, p, teks: t }) => {
    const n = teks.indexOf(t);
    const g = new THREE.BoxGeometry(p.w, p.h, 0.07).toNonIndexed();
    const uv = g.attributes.uv;
    const normal = g.attributes.normal;
    const u0 = (n % LAJUR) / LAJUR;
    const v0 = 1 - ((Math.floor(n / LAJUR) + 1) * TINGGI) / kanvas.height;
    for (let j = 0; j < uv.count; j++) {
      const muka = normal.getZ(j) > 0.5;
      // Tepi papan mengambil warna latar di penjuru.
      uv.setXY(j, u0 + (muka ? uv.getX(j) : 0.005) / LAJUR, v0 + ((muka ? uv.getY(j) : 0.03) * TINGGI) / kanvas.height);
    }
    g.translate(p.x, p.y + p.h / 2, p.z)
      .rotateY(bangunan.rotY)
      .translate(bangunan.x, 0, bangunan.z);
    g.setAttribute("pudar", new THREE.BufferAttribute(new Float32Array(uv.count), 1));
    return g;
  });
  const geometri = mergeGeometries(bahagian);
  const bahan = new THREE.MeshStandardMaterial({ map: peta, roughness: 0.55, emissive: "#ffffff", emissiveMap: peta });
  bahan.onBeforeCompile = (s) => {
    s.uniforms.lampu = seragam.lampu;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float pudar; varying float vPudar;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPudar = pudar;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float lampu; varying float vPudar;")
      .replace("#include <color_fragment>", "#include <color_fragment>\nif (vPudar > 0.5) discard;")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n// Papan berlatar cerah menyala lebih lembut supaya hurufnya masih terbaca.\ntotalEmissiveRadiance *= lampu * mix(0.85, 0.34, smoothstep(0.15, 0.6, dot(textureLod(emissiveMap, vEmissiveMapUv, 5.0).rgb, vec3(0.3, 0.59, 0.11))));",
      );
  };
  const mesh = new THREE.Mesh(geometri, bahan);
  mesh.name = "papan-nama";
  const pudar = geometri.attributes.pudar as THREE.BufferAttribute;
  const bucu = 36;
  return {
    mesh,
    pudarkan(halangan: ReadonlySet<number>) {
      isi.forEach(({ bangunan }, i) => {
        const v = halangan.has(bangunan.halangan) ? 1 : 0;
        if (pudar.getX(i * bucu) === v) return;
        for (let j = 0; j < bucu; j++) pudar.setX(i * bucu + j, v);
        pudar.needsUpdate = true;
      });
    },
    buang() {
      geometri.dispose();
      bahan.dispose();
      peta.dispose();
    },
  };
}

/** Satu papan nama besar yang menyala pada waktu malam. Muka menghadap +z. */
export function buatPapan(teks: string, w: number, h: number, [latar, tinta]: readonly [string, string]) {
  const kanvas = document.createElement("canvas");
  kanvas.width = 1024;
  kanvas.height = Math.round((1024 * h) / w);
  const c = kanvas.getContext("2d");
  if (c) {
    c.fillStyle = latar;
    c.fillRect(0, 0, kanvas.width, kanvas.height);
    c.fillStyle = tinta;
    c.fillRect(0, 0, 18, kanvas.height);
    c.fillRect(kanvas.width - 18, 0, 18, kanvas.height);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `700 ${Math.round(kanvas.height * 0.68)}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    c.fillText(teks, kanvas.width / 2, kanvas.height * 0.54, kanvas.width - 90);
  }
  const peta = new THREE.CanvasTexture(kanvas);
  peta.colorSpace = THREE.SRGBColorSpace;
  peta.anisotropy = 8;
  const muka = new THREE.MeshStandardMaterial({ map: peta, roughness: 0.5, emissive: "#ffffff", emissiveMap: peta });
  muka.onBeforeCompile = (s) => {
    s.uniforms.lampu = seragam.lampu;
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float lampu;")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= lampu * 0.8;",
      );
  };
  const badan = new THREE.MeshStandardMaterial({ color: tinta, roughness: 0.6 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), [badan, badan, badan, badan, muka, badan]);
  mesh.name = "papan-gudang";
  return {
    mesh,
    buang() {
      mesh.geometry.dispose();
      muka.dispose();
      badan.dispose();
      peta.dispose();
    },
  };
}
