/**
 * Jatuh dan bangun bagi watak rupa ringan (Pelan 019), yang tiada klip jatuh.
 *
 * Seluruh badan direbahkan ke belakang dari tapak kaki; IK mengekalkan tapak itu di tempatnya, jadi lutut
 * membengkok semasa rebah dan mencangkung semasa bangun.
 */
import { JATUH, rebah } from "@/world/hentaman";
import { MathUtils, type Object3D, type Quaternion, Vector3 } from "three";
import { solveTwoBoneIK } from "../rider-ik";
import { findRiderRig } from "./rider-pose";
import { playerMutable } from "./state";

export const SUDUT_BARING = 1.5;
export const TEBAL_BADAN = 0.13;

let rig: { akar: Object3D; tulang: ReturnType<typeof findRiderRig> } | null = null;
let asal: [Object3D, Quaternion][] = [];
const kakiAsal = [new Vector3(), new Vector3()];
const sasar = new Vector3();
const kutub = new Vector3();

/** Sebelum klip dikira: tulang yang tidak digerakkan klip tidak menyimpan pose lama. */
export function pulihJatuhRingan(): void {
  for (const [t, q] of asal) t.quaternion.copy(q);
  asal = [];
}

export function poseJatuhRingan(akar: Object3D): void {
  if (akar.userData.watak) return;
  const t = playerMutable.jatuh?.t ?? 0;
  const r = playerMutable.jatuh ? rebah(t) : 0;
  akar.rotation.x = -SUDUT_BARING * r;
  akar.position.set(0, 0, 0);
  if (!r) return;
  if (rig?.akar !== akar) rig = { akar, tulang: findRiderRig(akar) };
  const { tulang } = rig;
  const induk = akar.parent;
  if (!tulang || !induk) {
    akar.position.y = TEBAL_BADAN * r;
    return;
  }
  asal = tulang.baseRotations.map(([b]) => [b, b.quaternion.clone()]);
  const kaki = [tulang.leftLeg, tulang.rightLeg] as const;
  const tangan = [tulang.leftArm, tulang.rightArm] as const;
  akar.updateWorldMatrix(true, true);
  kaki.forEach((k, i) => akar.worldToLocal(k[2].getWorldPosition(kakiAsal[i])));

  const rendah = Math.sin(Math.PI * MathUtils.clamp(t / 0.6, 0, 1));
  const bangun = Math.sin(Math.PI * MathUtils.clamp((t - JATUH.baring) / (JATUH.tamat - JATUH.baring), 0, 1));
  const pendek = 0.05 * r + 0.16 * rendah + 0.36 * bangun;
  const a = SUDUT_BARING * r;
  akar.position.set(0, TEBAL_BADAN * r - Math.cos(a) * pendek, Math.sin(a) * pendek);
  tulang.spine.rotateX(0.55 * bangun);
  akar.updateWorldMatrix(true, true);
  kaki.forEach((k, i) => {
    induk.localToWorld(sasar.copy(kakiAsal[i]));
    // Lutut ke hadapan dan ke atas, sebelah kaki lebih bengkok.
    induk.localToWorld(kutub.copy(kakiAsal[i]).add({ x: (i ? -0.15 : 0.15) * r, y: 1.1, z: 0.9 }));
    solveTwoBoneIK(k[0], k[1], k[2], sasar, kutub);
  });
  tangan.forEach((l, i) => {
    const sisi = Math.sign(akar.worldToLocal(l[0].getWorldPosition(kutub)).x) || (i ? -1 : 1);
    const lebar = kutub.clone();
    // Terbentang semasa baring; menolak jalan di belakang badan semasa bangun.
    lebar.add({ x: sisi * (0.42 - 0.2 * bangun), y: i ? -0.12 : -0.3, z: -0.05 - 0.25 * bangun });
    const siku = akar.localToWorld(kutub.add({ x: sisi * 0.4, y: -0.3, z: -0.3 }));
    l[2].getWorldPosition(sasar).lerp(akar.localToWorld(lebar), Math.min(1, r * 1.4));
    solveTwoBoneIK(l[0], l[1], l[2], sasar, siku);
  });
}
