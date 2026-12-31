import * as THREE from "three";
import { TELEFON } from "../rupa";
import { rawak, suntik } from "./bahan";
import { LEMBAH } from "./mercu-negara";
import { pecah } from "./ringkas";

/** Banjaran jauh di belakang lereng hutan; puncaknya bergerigi seperti kanopi. */
export function buatBanjaran(): THREE.Group {
  const kumpulan = new THREE.Group();
  kumpulan.name = "banjaran";
  const TAU = Math.PI * 2;
  const profil = (a: number, b: number) =>
    0.5 + Math.sin(a * 4 + b) * 0.26 + Math.sin(a * 9 + b * 2.1) * 0.17 + Math.sin(a * 21 + b * 3.7) * 0.07;
  const KOL = TELEFON ? 600 : 1200;
  const BARIS = TELEFON ? 9 : 14;
  for (const l of [
    { jejari: 500, asas: 26, tinggi: 74, benih: 4.4, warna: "#33502c" },
    { jejari: 820, asas: 70, tinggi: 190, benih: 8.1, warna: "#3d5f49" },
  ]) {
    const g = new THREE.PlaneGeometry(1, 1, KOL, BARIS);
    const p = g.attributes.position;
    const r = rawak(l.benih * 100);
    const gerigi = Array.from({ length: KOL + 1 }, () => r());
    gerigi[KOL] = gerigi[0];
    for (let i = 0; i < p.count; i++) {
      const kol = i % (KOL + 1);
      const a = (kol / KOL) * TAU;
      const t = p.getY(i) + 0.5;
      // Lembah di utara membuka pandangan ke Kuala Lumpur; hanya lereng dekat yang merendah.
      const beza = Math.atan2(Math.sin(a - LEMBAH), Math.cos(a - LEMBAH));
      const lembah = l.jejari < 600 ? 1 - 0.8 * Math.exp(-((beza / 0.42) ** 4)) : 1;
      const puncak = (l.asas + Math.max(0, profil(a, l.benih)) * l.tinggi) * lembah;
      const lurah = Math.sin(a * 37 + l.benih) * Math.sin(a * 13) * (1 - t) * l.tinggi * 0.24;
      const bonjol = Math.sin(a * l.jejari * 0.5 + t * 40) * Math.cos(a * l.jejari * 0.31 - t * 61);
      const y = t * puncak + (t > 0.9 ? gerigi[kol] * 2.4 : bonjol * 0.8) - 4;
      const R = l.jejari + t * puncak * 1.5 + bonjol * 3 + lurah;
      p.setXYZ(i, 70 + Math.sin(a) * R * 1.12, y, -Math.cos(a) * R);
    }
    g.computeVertexNormals();
    const bahan = suntik(new THREE.MeshStandardMaterial({ color: l.warna, roughness: 1, side: THREE.DoubleSide }), {
      seragam: { jejari: { value: l.jejari } },
      atas: "uniform float jejari;",
      warna: `vec2 bk = vec2(atan(vW.x - 70.0, vW.z) * jejari, vW.y * 1.5);
          float hu = fbm(bk * 0.032), hk = fbm(bk * 0.16 + 7.0);
          diffuseColor.rgb *= mix(0.34, 1.65, smoothstep(0.22, 0.75, hu * 0.45 + hk * 0.55));`,
    });
    for (const petak of pecah(g, 420)) {
      const m = new THREE.Mesh(petak, bahan);
      m.userData.noShadow = true;
      kumpulan.add(m);
    }
  }
  return kumpulan;
}
