/** Pokok Krismas di Dataran: satu jejaring dan satu bahan bagi kedua-dua rupa, termasuk hadiah, bintang dan percikannya. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rawakTetap } from "./rawak-tetap";
import { bersalji } from "./salji";

/** Satu tingkat dahan dan lampu bagi setiap alamat. */
export const TINGKAT = 9;
const PUNCAK = 8.5;
/** Percikan disimpan sekecil ini di bintang, jadi ia tidak kelihatan dan tidak berbayang sehingga bintang dinyalakan. */
const KECIL = 0.002;
const JENIS = { biasa: 0, lampu: 1, dahan: 2, bintang: 3, percik: 4, lantai: 5 } as const;

/** Teras di celah dahan tidak menyimpan salji. */
const TERAS = new THREE.Vector3(1, 0, 0);

const jejari = (i: number) => 2.45 * (1 - i / (TINGKAT + 0.7)) + 0.12;
const aras = (i: number) => 1.35 + i * 0.76;

function bina() {
  const r = rawakTetap(2026);
  const bahagian: THREE.BufferGeometry[] = [];
  const tambah = (
    asal: THREE.BufferGeometry,
    warna: string,
    jenis: number = JENIS.biasa,
    tingkat = 0,
    hujung?: string,
    arah?: THREE.Vector3,
  ) => {
    const g = asal.index ? asal.toNonIndexed() : asal;
    const n = g.attributes.position.count;
    const uv = g.attributes.uv;
    const [a, b, c] = [new THREE.Color(warna), new THREE.Color(hujung ?? warna), new THREE.Color()];
    const cat = new Float32Array(n * 3);
    const tanda = new Float32Array(n * 2);
    const gerak = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      c.copy(a)
        .lerp(b, hujung && uv ? uv.getY(i) : 0)
        .toArray(cat, i * 3);
      tanda.set([jenis, tingkat], i * 2);
      arah?.toArray(gerak, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(cat, 3));
    g.setAttribute("tanda", new THREE.BufferAttribute(tanda, 2));
    g.setAttribute("gerak", new THREE.BufferAttribute(gerak, 3));
    g.deleteAttribute("uv");
    bahagian.push(g);
  };

  // Dataran berturap dan tapak batu tempat hadiah disusun.
  tambah(new THREE.CylinderGeometry(4.2, 4.25, 0.05, 40).translate(0, 0.025, 0), "#8f877b", JENIS.lantai);
  tambah(new THREE.CylinderGeometry(3.1, 3.1, 0.02, 36).translate(0, 0.06, 0), "#a39a8c", JENIS.lantai);
  tambah(new THREE.CylinderGeometry(2.0, 2.08, 0.34, 28).translate(0, 0.2, 0), "#7d766c");
  tambah(new THREE.CylinderGeometry(2.1, 2.1, 0.08, 28).translate(0, 0.4, 0), "#a8a094");
  tambah(new THREE.CylinderGeometry(0.17, 0.24, 1.6, 9).translate(0, 1.1, 0), "#5a4030");

  for (let i = 0; i < TINGKAT; i++) {
    const [R, y] = [jejari(i), aras(i)];
    // Teras gelap menutup celah di antara dahan.
    tambah(
      new THREE.ConeGeometry(R * 0.72, 1.35, 12, 1, true).translate(0, y + 0.42, 0),
      "#12301b",
      JENIS.dahan,
      i,
      "#1b4527",
      TERAS,
    );
    for (const lapis of [0, 1, 2]) {
      const n = Math.round((40 - i * 3.1) * (1 - lapis * 0.12));
      const panjang = R * (0.76 - lapis * 0.09);
      for (let k = 0; k < n; k++) {
        const a = ((k + lapis * 0.37 + r() * 0.5) / n) * Math.PI * 2;
        const L = panjang * (0.84 + r() * 0.24);
        const g = new THREE.ConeGeometry(0.055 + R * 0.044, L, 4, 1, true);
        g.translate(0, L / 2, 0);
        g.scale(1.25, 1, 0.5);
        // Dahan keluar mendatar dan jatuh di hujungnya.
        g.rotateX(Math.PI / 2 + 0.36 - lapis * 0.24 + (r() - 0.5) * 0.18);
        g.translate(0, y + 0.14 + lapis * 0.24, R * 0.26);
        g.rotateY(a);
        tambah(g, "#1a4526", JENIS.dahan, i, ["#3f7d45", "#35703d", "#4a8a4e"][k % 3]);
      }
    }
    // Rantai emas dan lampu alamat ini.
    tambah(
      new THREE.TorusGeometry(R * 0.9, 0.022, 4, 36).rotateX(Math.PI / 2).translate(0, y + 0.02, 0),
      "#c9992f",
      JENIS.dahan,
      i,
    );
    const lampu = 20 - i * 1.5;
    for (let k = 0; k < lampu; k++) {
      const a = (k / lampu) * Math.PI * 2 + i * 0.4;
      tambah(
        new THREE.OctahedronGeometry(0.075).translate(
          Math.cos(a) * R * 0.95,
          y + (k % 2 ? 0.1 : -0.02),
          Math.sin(a) * R * 0.95,
        ),
        ["#ffd27a", "#ff7a5c", "#ffe9b8", "#8fc8ff"][k % 4],
        JENIS.lampu,
        i,
      );
    }
    const bebola = Math.max(3, 8 - i);
    for (let k = 0; k < bebola; k++) {
      const a = ((k + 0.5) / bebola) * Math.PI * 2 + i;
      tambah(
        new THREE.SphereGeometry(0.13 - i * 0.004, 9, 7).translate(
          Math.cos(a) * R * 0.93,
          y - 0.14,
          Math.sin(a) * R * 0.93,
        ),
        ["#b3202a", "#d2a03a", "#dfe3e6"][(k + i) % 3],
      );
    }
  }

  // Hadiah di atas tapak, dibalut seperti yang dibawa kurier.
  const balut = ["#b3202a", "#1f5b46", "#e6e0d2", "#234f7d", "#c98a1c"];
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2 + 0.2;
    const [w, h, d] = [0.4 + r() * 0.24, 0.26 + r() * 0.3, 0.36 + r() * 0.2];
    const letak = (g: THREE.BufferGeometry) =>
      g.rotateY(-a + r() * 0.02).translate(Math.cos(a) * 1.55, 0.44 + h / 2, Math.sin(a) * 1.55);
    const reben = k % 5 === 2 ? "#b3202a" : "#f1d9a0";
    tambah(letak(new THREE.BoxGeometry(w, h, d)), balut[k % 5]);
    tambah(letak(new THREE.BoxGeometry(w + 0.012, h + 0.012, 0.07)), reben);
    tambah(letak(new THREE.BoxGeometry(0.07, h + 0.012, d + 0.012)), reben);
  }

  const bentuk = new THREE.Shape(
    Array.from({ length: 10 }, (_, i) => {
      const [s, j] = [(i * Math.PI) / 5 + Math.PI / 2, i % 2 ? 0.27 : 0.62];
      return new THREE.Vector2(Math.cos(s) * j, Math.sin(s) * j);
    }),
  );
  const bintang = new THREE.ExtrudeGeometry(bentuk, {
    depth: 0.06,
    bevelSize: 0.05,
    bevelThickness: 0.09,
    bevelSegments: 1,
  });
  tambah(bintang.translate(0, PUNCAK, -0.03), "#e0b040", JENIS.bintang);
  for (let k = 0; k < 150; k++) {
    const a = r() * Math.PI * 2;
    const naik = 0.15 + r() * 0.95;
    const laju = 2.2 + r() * 2.6;
    tambah(
      new THREE.OctahedronGeometry(KECIL).translate(0, PUNCAK, 0),
      ["#ffd27a", "#fff3d0", "#ff9a6a"][k % 3],
      JENIS.percik,
      k % 3,
      undefined,
      new THREE.Vector3(Math.cos(a) * laju, naik * laju, Math.sin(a) * laju),
    );
  }
  const g = mergeGeometries(bahagian);
  for (const b of bahagian) b.dispose();
  return g;
}

export function buatPokok() {
  const seragam = {
    /** Bilangan tingkat yang menyala, 0 hingga 9. */
    nyala: { value: 0 },
    bintang: { value: 0 },
    /** 0 apabila tiada percikan, 0 hingga 1 semasa bintang dinyalakan. */
    percik: { value: 0 },
    masa: { value: 0 },
    malam: { value: 0 },
  };
  const bahan = bersalji(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide }),
    {
      tutup: "mix(0.5, 1.0, vTeras)",
    },
  );
  bahan.onBeforeCompile = (s) => {
    s.uniforms.nyalaPokok = seragam.nyala;
    s.uniforms.bintangPokok = seragam.bintang;
    s.uniforms.percikPokok = seragam.percik;
    s.uniforms.masaPokok = seragam.masa;
    s.uniforms.malamPokok = seragam.malam;
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec2 tanda; attribute vec3 gerak;
        uniform float percikPokok;
        varying vec2 vTanda; varying float vJauh; varying float vTeras;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vTanda = tanda; vTeras = tanda.x < 2.5 ? gerak.x : 0.0; vJauh = length(position.xz);
        if (tanda.x > 3.5 && tanda.x < 4.5) {
          // Tiga letupan bertindih, setiap satu jatuh dan mengecil.
          float t = clamp(percikPokok * 1.9 - tanda.y * 0.42, 0.0, 1.0);
          vec3 titik = vec3(0.0, ${PUNCAK.toFixed(2)}, 0.0);
          vec3 bucu = (position - titik) * ${(0.07 / KECIL).toFixed(1)};
          float saiz = percikPokok > 0.0 ? smoothstep(0.0, 0.05, t) * (1.0 - t) : 0.0;
          transformed = titik + bucu * saiz + gerak * (1.0 - pow(1.0 - t, 2.5)) - vec3(0.0, 3.2 * t * t, 0.0);
        }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float nyalaPokok, bintangPokok, masaPokok, malamPokok;
        varying vec2 vTanda; varying float vJauh; varying float vTeras;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          float hidup = clamp(nyalaPokok - vTanda.y, 0.0, 1.0);
          float cahaya = mix(0.55, 1.0, malamPokok);
          if (vTanda.x > 4.5) {
            float kilau = exp(-vJauh * vJauh * 0.09) * malamPokok;
            totalEmissiveRadiance += vec3(1.0, 0.62, 0.28) * diffuseColor.rgb * kilau * (nyalaPokok / 9.0 * 0.9 + bintangPokok * 0.5);
          } else if (vTanda.x > 3.5) totalEmissiveRadiance += vColor.rgb * 3.0;
          else if (vTanda.x > 2.5) totalEmissiveRadiance += vec3(1.0, 0.78, 0.36) * bintangPokok * 2.4;
          else if (vTanda.x > 1.5) totalEmissiveRadiance += vec3(1.0, 0.7, 0.34) * diffuseColor.rgb * hidup * malamPokok * 0.34;
          else if (vTanda.x > 0.5) {
            diffuseColor.rgb = mix(diffuseColor.rgb * 0.35, diffuseColor.rgb, hidup);
            totalEmissiveRadiance += vColor.rgb * hidup * cahaya * (2.0 + 0.5 * sin(masaPokok * 1.6 + vTanda.y * 2.1 + vJauh * 9.0));
          }
        }`,
      );
  };
  const jejaring = new THREE.Mesh(bina(), bahan);
  jejaring.name = "pokok-acara";
  jejaring.castShadow = jejaring.receiveShadow = true;
  // Percikan keluar daripada kotak asal, jadi sempadannya ditetapkan dengan ruang lebih.
  jejaring.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 9);
  return { jejaring, seragam };
}
