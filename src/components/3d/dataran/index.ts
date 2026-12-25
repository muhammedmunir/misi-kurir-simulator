/** Rupa Dataran bagi setiap acara: satu jejaring dan satu bahan, sama bagi kedua-dua rupa permainan. */
import type { Musim } from "@/world/musim";
import * as THREE from "three";
import { bahanDataran } from "./bahan";
import { KRISMAS } from "./krismas";
import { MERDEKA } from "./merdeka";
import { type RupaDataran, binaDataran } from "./pembina";
import { RAMADAN } from "./ramadan";
import { RAYA } from "./raya";
import { TENGKUJUH } from "./tengkujuh";

const RUPA: Readonly<Record<Musim, RupaDataran>> = {
  krismas: KRISMAS,
  tengkujuh: TENGKUJUH,
  ramadan: RAMADAN,
  raya: RAYA,
  merdeka: MERDEKA,
};

export function buatDataran(musim: Musim) {
  const rupa = RUPA[musim];
  const { bahan, seragam } = bahanDataran(rupa.puncak);
  const jejaring = new THREE.Mesh(binaDataran(rupa), bahan);
  jejaring.name = "dataran-acara";
  jejaring.castShadow = jejaring.receiveShadow = true;
  // Percikan keluar daripada kotak asal, jadi sempadannya ditetapkan dengan ruang lebih.
  jejaring.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 9);
  return { jejaring, seragam };
}
