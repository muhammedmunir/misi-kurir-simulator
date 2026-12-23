/** Lampu siling gudang pada orang. Dinding gudang dilukis berpancar, jadi orang di dalamnya perlu bahagiannya sendiri. */
import { dalamGudang } from "@/warehouse/dalam-gudang";
import * as THREE from "three";
import { seragam } from "./bahan";

const KUAT = 0.34;
const titik = new THREE.Vector3();

export function terangGudang(warna: THREE.Color, benda: THREE.Object3D) {
  benda.getWorldPosition(titik);
  warna.setRGB(1, 0.93, 0.8).multiplyScalar(KUAT * seragam.lampu.value * dalamGudang(titik.x, titik.z));
}
