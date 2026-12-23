/** Lampu siling gudang pada orang. Dinding gudang dilukis berpancar, jadi orang di dalamnya perlu bahagiannya sendiri. */
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import * as THREE from "three";
import { seragam } from "./bahan";

const TEPI = 1.5;
const KUAT = 0.34;
const titik = new THREE.Vector3();

/** 1 di dalam gudang, menurun ke 0 dalam jarak `TEPI` di luar dinding atau pintunya. */
export function dalamGudang(x: number, z: number) {
  const { center, width, depth } = WAREHOUSE;
  const luar = Math.max(Math.abs(x - center.x) - width / 2, Math.abs(z - center.z) - depth / 2);
  return 1 - THREE.MathUtils.smoothstep(luar, 0, TEPI);
}

export function terangGudang(warna: THREE.Color, benda: THREE.Object3D) {
  benda.getWorldPosition(titik);
  warna.setRGB(1, 0.93, 0.8).multiplyScalar(KUAT * seragam.lampu.value * dalamGudang(titik.x, titik.z));
}
