/** Topi keledar mengikut kenderaan: basikal berlubang angin, muka terbuka untuk kapcai dan skuter, penuh untuk motor besar. */
import { KOD_ASAL, gayaTopiDari } from "@/online/gaya-topi";
import * as THREE from "three";
import { HEX_VISOR, pasangCat } from "../cat-topi";
import type { JenisTopi } from "../jenis-topi";
import { helaian, jahit, satu, v3 } from "./bentuk";

/** Cat asal setiap jenis; topi penuh memakai kelabu teksturnya. */
const ASAL: Record<JenisTopi, string> = { basikal: "#ebe7dc", terbuka: "#e0a312", penuh: "#b9bfc3" };

const { degToRad, lerp, smoothstep } = THREE.MathUtils;
/** Titik pada bujur telur; az 0 ialah hadapan muka, el 90 ialah ubun-ubun (darjah). */
const kulit = (az: number, el: number, r: readonly [number, number, number], tambah = 0) => {
  const [a, e] = [degToRad(az), degToRad(el)];
  return v3(
    (r[0] + tambah) * Math.sin(a) * Math.cos(e),
    (r[1] + tambah) * Math.sin(e),
    (r[2] + tambah) * Math.cos(a) * Math.cos(e),
  );
};

/** Bibir topi muka terbuka: tinggi di dahi, turun melepasi telinga ke tengkuk. */
const bibir = (az: number) => lerp(24, -44, smoothstep(Math.abs(((az + 540) % 360) - 180), 48, 84));

function terbuka() {
  const R = [0.127, 0.142, 0.152] as const;
  const cat = new THREE.MeshPhysicalMaterial({
    name: "cat",
    roughness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  });
  const hitam = new THREE.MeshStandardMaterial({ color: "#151617", roughness: 0.7, side: THREE.DoubleSide });
  const visor = new THREE.MeshStandardMaterial({
    name: "visor",
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const titikBibir = Array.from({ length: 73 }, (_, i) => kulit(i * 5, bibir(i * 5), R));
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(
      satu([
        jahit(helaian((u, v) => kulit(-180 + 360 * u, lerp(bibir(-180 + 360 * u), 90, v), R, 0.003), -1e-6, 60, 22)),
      ]),
      cat,
    ),
    new THREE.Mesh(
      satu([
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(titikBibir, true), 140, 0.0052, 8, true),
        helaian((u, v) => kulit(-180 + 360 * u, lerp(bibir(-180 + 360 * u), 88, v), R, -0.011), -0.001, 48, 16),
        ...[1, -1].map((s) =>
          new THREE.CylinderGeometry(0.014, 0.014, 0.008, 20).rotateZ(Math.PI / 2).translate(s * 0.124, 0.014, 0.03),
        ),
        ...[1, -1].map((s) =>
          helaian(
            (u, v) =>
              v3(
                s * lerp(0.098, 0.012, u ** 1.3),
                lerp(-0.075, -0.138, u ** 0.7),
                lerp(0.012, 0.045, u) + (v - 0.5) * 0.016,
              ),
            0.002,
            12,
            2,
          ),
        ),
      ]),
      hitam,
    ),
    new THREE.Mesh(satu([helaian((u, v) => kulit(-66 + 132 * u, lerp(-16, 34, v), R, 0.008), 0.0015, 34, 12)]), visor),
  );
  return g;
}

function basikal() {
  const R = [0.105, 0.132, 0.146] as const;
  const cat = new THREE.MeshPhysicalMaterial({
    name: "cat",
    roughness: 0.38,
    clearcoat: 0.6,
    clearcoatRoughness: 0.2,
  });
  const hitam = new THREE.MeshStandardMaterial({ color: "#191a1b", roughness: 0.8, side: THREE.DoubleSide });
  /** Condong ke belakang: dahi lebih tinggi daripada tengkuk. */
  const tepi = (az: number) => 9 + 9 * Math.cos(degToRad(az));
  // Rusuk memanjang dari dahi ke tengkuk; celah gelap di antaranya ialah lubang angin.
  const rusuk = [-66, -40, -14, 14, 40, 66].map((sudut) =>
    helaian(
      (u, v) => {
        const t = degToRad(lerp(12, 168, u));
        const lebar = 8.2 * (1 - 0.35 * Math.abs(u - 0.5));
        const a = degToRad(sudut * (0.62 + 0.38 * Math.sin(t)) + lerp(-lebar, lebar, v));
        const bulat = 0.012 * Math.sin(Math.PI * v) ** 0.6 + 0.004;
        return v3(
          (R[0] + bulat) * Math.sin(a),
          (R[1] + bulat) * Math.cos(a) * Math.sin(t),
          (R[2] + bulat) * Math.cos(t) * Math.cos(a * 0.6),
        );
      },
      0.004,
      30,
      8,
    ),
  );
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(
      satu([
        ...rusuk,
        helaian(
          (u, v) =>
            kulit(-180 + 360 * u, tepi(-180 + 360 * u) + lerp(-7, 9, v), R, 0.009 + 0.005 * Math.sin(Math.PI * v)),
          -0.004,
          64,
          6,
        ),
      ]),
      cat,
    ),
    new THREE.Mesh(
      satu([
        helaian((u, v) => kulit(-180 + 360 * u, lerp(tepi(-180 + 360 * u) - 6, 90, v), R, 0.001), -0.002, 48, 14),
        ...[1, -1].flatMap((s) => [
          helaian(
            (u, v) =>
              v3(
                s * lerp(0.106, 0.014, u ** 1.5),
                lerp(0.01, -0.136, u ** 0.75),
                lerp(0.036, 0.046, u) + (v - 0.5) * 0.013,
              ),
            0.002,
            14,
            2,
          ),
          helaian(
            (u, v) => v3(s * lerp(0.104, 0.09, u), lerp(0.008, -0.07, u), lerp(-0.045, 0.04, u) + (v - 0.5) * 0.013),
            0.002,
            8,
            2,
          ),
        ]),
      ]),
      hitam,
    ),
  );
  return g;
}

/** Bentuk asas setiap jenis, dan salinan yang sudah dicat bagi setiap gaya. */
const bentuk = new Map<JenisTopi, THREE.Object3D>();
const siap = new Map<string, THREE.Object3D>();

/** Terima model topi penuh yang sudah dimuat; dipanggil sebelum penunggang pertama dibina. */
export function sediaTopi(adegan: THREE.Object3D) {
  if (bentuk.has("penuh")) return;
  const penuh = adegan.clone();
  penuh.position.set(0, 0.098, 0.012);
  penuh.rotation.x = 0.05;
  bentuk.set("penuh", penuh);
}

function warnakan(asas: THREE.Object3D, jenis: JenisTopi, kod: string): THREE.Object3D {
  const topi = asas.clone();
  const visor = HEX_VISOR[gayaTopiDari(kod).visor];
  topi.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const bahan = m.material as THREE.MeshStandardMaterial;
    if (bahan.name === "visor") {
      const v = bahan.clone();
      v.color.set(visor.warna);
      v.opacity = visor.legap;
      v.metalness = visor.logam;
      v.roughness = visor.kasar;
      m.material = v;
    } else if (bahan.name === "cat" || jenis === "penuh") {
      const c = bahan.clone();
      pasangCat(c, kod, ASAL[jenis], jenis === "penuh" ? "penuh" : "semua");
      m.material = c;
    }
  });
  return topi;
}

/** Topi yang sedia dipasang pada tulang kepala; geometri dan bahan dikongsi semua penunggang yang memakai gaya sama. */
export function buatTopi(jenis: JenisTopi, gaya: string = KOD_ASAL): THREE.Object3D {
  const kunci = `${jenis}:${gaya}`;
  if (!bentuk.has(jenis) && jenis !== "penuh") {
    const t = jenis === "basikal" ? basikal() : terbuka();
    t.position.set(0, 0.108, 0.006);
    t.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
    bentuk.set(jenis, t);
  }
  const asas = bentuk.get(jenis);
  if (asas && !siap.has(kunci)) siap.set(kunci, warnakan(asas, jenis, gaya));
  const topi = siap.get(kunci)?.clone() ?? new THREE.Group();
  topi.name = "topi";
  return topi;
}

/** Semua jenis topi pemain, supaya shadernya disusun di belakang skrin muat dan bukan ketika kali pertama naik kenderaan. */
export function contohTopi(gaya: string): THREE.Object3D {
  const kumpulan = new THREE.Group();
  for (const jenis of ["basikal", "terbuka", "penuh"] as const) kumpulan.add(buatTopi(jenis, gaya));
  return kumpulan;
}
