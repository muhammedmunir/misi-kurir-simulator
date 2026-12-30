/** Mercu tanda dibina daripada struktur (kit bangunan dalam rupa realistik) dan seni (warna bucu dalam kedua-dua rupa). */
import { type IdSudut, SUDUT_FOTO, type SudutFoto, sudutIni } from "@/world/sudut-foto";
import * as THREE from "three";
import { bersalji } from "../salji";
import { type Acuan, AcuanRingan } from "./acuan";
import { seniHuruf, strukturHuruf } from "./huruf";
import { jarumJam, seniJam, strukturJam } from "./jam";
import { seniMural, strukturMural } from "./mural";

export const STRUKTUR: Record<IdSudut, (b: Acuan) => void> = {
  jam: strukturJam,
  huruf: strukturHuruf,
  mural: strukturMural,
};
const SENI: Record<IdSudut, (b: AcuanRingan) => void> = { jam: seniJam, huruf: seniHuruf, mural: seniMural };

/** Tapak kaki kuning di tempat berdiri, setempat kepada mercu tanda. */
function tapakKaki(b: AcuanRingan, { x, z, berdiri }: SudutFoto) {
  const rata = (g: THREE.BufferGeometry, px: number, pz: number, y: number) =>
    g.rotateX(-Math.PI / 2).translate(berdiri.x - x + px, y, berdiri.z - z + pz);
  b.cat(rata(new THREE.RingGeometry(0.46, 0.54, 32), 0, 0, 0.06), "#ffc21a");
  for (const s of [-1, 1]) {
    b.cat(rata(new THREE.CircleGeometry(0.075, 14).scale(1, 1.5, 1), s * 0.13, 0.08, 0.06), "#ffc21a");
    b.cat(rata(new THREE.CircleGeometry(0.055, 12), s * 0.13, -0.12, 0.06), "#ffc21a");
  }
}

/** Struktur dan tapak kaki, tanpa mural: mural memerlukan bahan yang tidak menulis kedalaman. */
export function binaSudut(id: IdSudut, denganStruktur: boolean): THREE.BufferGeometry {
  const b = new AcuanRingan();
  if (denganStruktur) STRUKTUR[id](b);
  if (id !== "mural") SENI[id](b);
  tapakKaki(b, sudutIni(id));
  return b.siap();
}
export function binaMural(): THREE.BufferGeometry {
  const b = new AcuanRingan();
  SENI.mural(b);
  return b.siap();
}

function bahanSeni(malam: { value: number }, pilihan: THREE.MeshStandardMaterialParameters = {}) {
  const bahan = bersalji(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, ...pilihan }));
  bahan.onBeforeCompile = (s) => {
    s.uniforms.malamSudut = malam;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float nyala; varying float vNyala;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvNyala = nyala;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float malamSudut; varying float vNyala;")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vec3(1.0, 0.86, 0.62) * vNyala * malamSudut;",
      );
  };
  return bahan;
}

export function buatSudut(denganStruktur: boolean) {
  const malam = { value: 0 };
  const bahan = bahanSeni(malam);
  const cat = bahanSeni(malam, { depthWrite: false });
  const jarum = jarumJam();
  const akar = new THREE.Group();
  akar.name = "sudut-foto";
  const jejaring: THREE.Mesh[] = [];
  const kumpulan = SUDUT_FOTO.map(({ id }) => {
    const g = new THREE.Group();
    const letak = (geometri: THREE.BufferGeometry, b: THREE.Material, bayang: boolean) => {
      const m = new THREE.Mesh(geometri, b);
      m.name = `sudut-${id}`;
      m.castShadow = bayang;
      m.receiveShadow = true;
      jejaring.push(m);
      g.add(m);
      return m;
    };
    letak(binaSudut(id, denganStruktur), bahan, true);
    if (id === "jam") letak(jarum.geometri, bahan, false);
    // Selepas dinding di belakangnya.
    if (id === "mural") letak(binaMural(), cat, false).renderOrder = 1;
    akar.add(g);
    return g;
  });
  return {
    akar,
    kumpulan,
    malam,
    putarJarum: jarum.putar,
    buang() {
      for (const m of jejaring) m.geometry.dispose();
      bahan.dispose();
      cat.dispose();
    },
  };
}
