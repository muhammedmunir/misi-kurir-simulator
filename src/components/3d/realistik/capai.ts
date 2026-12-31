import * as THREE from "three";
import { solveTwoBoneIK } from "../rider-ik";
import type { Watak } from "./orang";

const songsang = new THREE.Quaternion();
const arahLokal = new THREE.Quaternion();
const kutub = new THREE.Vector3();
const q = new THREE.Quaternion();
const qi = new THREE.Quaternion();
const tapak = new THREE.Quaternion();
const sudut = new THREE.Euler();

/** Tangan ke titik dunia; `rx` dan `rz` ialah arah tapak dalam ruang badan, seperti pegangan bungkusan kurier. */
export function capai(
  w: Watak,
  akar: THREE.Object3D,
  sisi: 1 | -1,
  titik: THREE.Vector3,
  rx = -1.45,
  rz = sisi * 0.32,
  arah?: THREE.Quaternion,
) {
  const t = w.tulang;
  const siku = t[`elbow${sisi}`];
  const tangan = t[`wrist${sisi}`];
  akar.localToWorld(kutub.set(sisi * 0.62, 0.55, -0.35));
  solveTwoBoneIK(t[`shoulder${sisi}`], siku, tangan, titik, kutub);
  akar.getWorldQuaternion(q).multiply(arah ?? tapak.setFromEuler(sudut.set(rx, 0, rz)));
  tangan.quaternion.copy(siku.getWorldQuaternion(qi).invert().multiply(q));
}

/** Tangan ke pose dunia yang penuh: kedudukan dan putaran pergelangan. */
export function capaiPose(w: Watak, akar: THREE.Object3D, sisi: 1 | -1, titik: THREE.Vector3, putar: THREE.Quaternion) {
  arahLokal.copy(akar.getWorldQuaternion(songsang).invert()).multiply(putar);
  capai(w, akar, sisi, titik, undefined, undefined, arahLokal);
}
