/** Rupa Dataran bagi setiap acara: satu jejaring dan satu bahan, sama bagi kedua-dua rupa permainan. */
import type { Musim } from "@/world/musim";
import * as THREE from "three";
import { bahanDataran } from "./bahan";
import { CINA } from "./cina";
import { DEEPAVALI } from "./deepavali";
import { GAWAI } from "./gawai";
import { KRISMAS } from "./krismas";
import { MERDEKA } from "./merdeka";
import { PASAR_MALAM } from "./pasar";
import { type RupaDataran, binaDataran } from "./pembina";
import { RAMADAN } from "./ramadan";
import { RAYA } from "./raya";
import { TENGKUJUH } from "./tengkujuh";

/** Pasar Malam memakai Dataran apabila tiada musim. */
export type Binaan = Musim | "pasar";

const RUPA: Readonly<Record<Binaan, RupaDataran>> = {
  krismas: KRISMAS,
  tengkujuh: TENGKUJUH,
  ramadan: RAMADAN,
  raya: RAYA,
  merdeka: MERDEKA,
  cina: CINA,
  gawai: GAWAI,
  deepavali: DEEPAVALI,
  pasar: PASAR_MALAM,
};

export function buatDataran(binaan: Binaan) {
  const rupa = RUPA[binaan];
  const { bahan, seragam } = bahanDataran(rupa.puncak);
  const jejaring = new THREE.Mesh(binaDataran(rupa), bahan);
  jejaring.name = "dataran-acara";
  jejaring.castShadow = jejaring.receiveShadow = true;
  // Percikan keluar daripada kotak asal, jadi sempadannya ditetapkan dengan ruang lebih.
  jejaring.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 9);
  return { jejaring, seragam };
}
