/** Rupa ringan bagi kurier bergaya: bahagian yang dipilih dicantum menjadi satu mesh, jadi bilangan arahan lukis tidak bertambah. */
import type { CourierLook, Gaya } from "@/data/courier-look";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { letakRehat } from "./corak-baju";
import { WARNA_KULIT, warnaBaju, warnaRambut } from "./warna-gaya";

export type LookBergaya = CourierLook & { gaya: Gaya };

export const failGaya = (model: CourierLook["model"]) =>
  `/models/realistik/gaya-${model === "perempuan" ? "p" : "l"}.glb`;

export const WARNA_SERAGAM: Record<CourierLook["color"], number> = { biru: 0x235ca1, hijau: 0x116356, merah: 0xb52c38 };

export function bahagianGaya({ model, gaya }: LookBergaya): string[] {
  const tudung = gaya.rambut === "tudung";
  return [
    "badan",
    `rambut-${gaya.rambut}`,
    tudung ? "lengan-panjang" : "lengan-pendek",
    ...(tudung ? [] : ["telinga"]),
    ...(model === "lelaki" && gaya.janggut !== "tiada" ? [`janggut-${gaya.janggut}`] : []),
    ...(gaya.kaca ? ["kaca"] : []),
  ];
}

/** `peranan` ditulis oleh `prototaip/character.js`: 0 bermakna warna asal dikekalkan. */
function palet(look: LookBergaya): (THREE.Color | null)[] {
  const { gaya } = look;
  const kulit = new THREE.Color(WARNA_KULIT[gaya.kulit]);
  const rambut = new THREE.Color(warnaRambut(gaya));
  const baju = new THREE.Color(warnaBaju(look));
  return [
    null,
    kulit,
    rambut,
    baju,
    baju.clone().multiplyScalar(0.34),
    kulit.clone().lerp(new THREE.Color(0x8a3a3a), 0.45),
    rambut.clone().multiplyScalar(1.5),
  ];
}

/** Geometri baharu milik pemanggil; `sumber` ialah adegan `failGaya`. */
export function geometriGaya(sumber: THREE.Object3D, look: LookBergaya): THREE.BufferGeometry {
  const kepingan = bahagianGaya(look).map((nama) => {
    const mesh = sumber.getObjectByName(nama);
    if (!(mesh instanceof THREE.Mesh)) throw new Error(`Bahagian ${nama} tiada`);
    return mesh.geometry as THREE.BufferGeometry;
  });
  const g = mergeGeometries(kepingan);
  if (!g) throw new Error("Bahagian kurier tidak sepadan");
  const warna = palet(look);
  const { color, _peranan } = g.attributes;
  for (let i = 0; i < color.count; i++) {
    const c = warna[Math.round(_peranan.getX(i))];
    if (c) color.setXYZ(i, c.r, c.g, c.b);
  }
  if (look.gaya.corak) {
    const kain = Float32Array.from({ length: color.count }, (_, i) => Number(Math.round(_peranan.getX(i)) === 3));
    g.setAttribute("kainBaju", new THREE.BufferAttribute(kain, 1));
    g.setAttribute("letakKain", letakRehat(g, null));
  }
  g.deleteAttribute("_peranan");
  // Kepala sebenar tanpa rambut atau kain, supaya saiz topi keledar sama bagi semua gaya.
  g.userData.kepala = new THREE.Box3(new THREE.Vector3(-0.1, 1.49, -0.115), new THREE.Vector3(0.1, 1.768, 0.122));
  return g;
}
