import { MathUtils, type Matrix4, type Object3D, Quaternion, Vector3 } from "three";
import { CHARACTER_SETS, type CharacterSet } from "./character-style";
import { solveTwoBoneIK } from "./rider-ik";

export const BULK_BOX_SIZE = [0.66, 0.43, 0.44] as const;
/** Ketinggian lubang pemegang di sisi kotak pukal, dari tengah kotak (m). */
export const LUBANG_PUKAL = 0.05;

export function sackSize(count: number) {
  const growth = Math.min(1.26, Math.cbrt(Math.max(4, count) / 4));
  return { width: 0.66 * growth, height: 0.66 * growth, depth: 0.57 * growth };
}

/** Rupa baharu: saiz parsel, dan perjalanan parsel antara badan dan peti kenderaan. */
export interface Letak {
  skala: number;
  peti: Object3D | null;
  /** 0 di badan, 1 di dalam peti. */
  p: number;
  pegang: boolean;
}
/** Bukaan peti di atas tapaknya (m). */
const BIBIR_PETI = 0.4;
/** Timbunan di tangan: kotak besar di bawah, yang kecil di atas, supaya muka kurier tidak terlindung. */
export const TIMBUNAN: readonly { y: number; putar: number; skala: [number, number, number] }[] = [
  { y: 0, putar: 0, skala: [1, 1, 1] },
  { y: 0.231, putar: 0.05, skala: [0.9, 0.75, 0.9] },
  { y: 0.41, putar: -0.09, skala: [0.72, 0.6, 0.78] },
];
/** Tinggi sendi bahu kurier lelaki (m), rujukan bagi kedudukan barang di tangan. */
const BAHU_LELAKI = 1.41;
const paksi = new Vector3();
const bahagian = new Quaternion();
/**
 * Arah tangan dalam ruang badan: jari ke hadapan, `masuk` rad ke arah tengah badan, dan tapak digulung `naik` rad
 * daripada menghadap sisi (0) kepada menghadap ke atas (π/2).
 */
export function tapakTangan(side: number, naik: number, masuk: number, out: Quaternion): Quaternion {
  return out
    .setFromAxisAngle(paksi.set(0, 1, 0), -side * masuk)
    .multiply(bahagian.setFromAxisAngle(paksi.set(1, 0, 0), -1.5))
    .multiply(bahagian.setFromAxisAngle(paksi.set(0, 1, 0), side * naik));
}
/** Pergelangan pada kotak lebar 2×`separuh` yang ditampung dari bawah; bakul dipegang pada pemegang sisinya. */
export const PEGANG = {
  kotak: { naik: 1.2, masuk: 0.75, genggam: 0.06, luar: 0.012, bawah: 0.03, belakang: 0.075 },
  bakul: { naik: 0.3, masuk: 0.1, genggam: 0.7, luar: 0.03, bawah: 0.055, belakang: 0.09 },
  pukal: { naik: 0.3, masuk: 0.1, genggam: 0.7, luar: 0.025, bawah: 0, belakang: 0.1 },
} as const;
/** Separuh lebar dan ketinggian pemegang bakul, sebagai pecahan saiz `sackSize`. */
export const PEMEGANG_BAKUL = { x: 0.445, y: 0.0 };
const lembut = (x: number, a: number, b: number) => MathUtils.smootherstep(x, a, b);

export function chestParcelPose(chest: Vector3, offset: Vector3, scale: Vector3, out: Matrix4): void {
  out.makeScale(scale.x, scale.y, scale.z);
  out.setPosition(chest.x + offset.x, chest.y + offset.y, chest.z + offset.z);
}

export function bindParcelRig(root: Object3D, set: CharacterSet) {
  const { bones, parcel } = CHARACTER_SETS[set];
  const joints = root.getObjectsByProperty("type", "Bone");
  const find = (name: string) => joints.find((o) => o.name.replace(/^mixamorig\d*:?/, "") === name);
  const chest = find(bones.spine1);
  const left = find(bones.leftArm);
  const right = find(bones.rightArm);
  if (!chest || !left || !right) return null;
  const arms = [
    [left, find(bones.leftForeArm), find(bones.leftHand)],
    [right, find(bones.rightForeArm), find(bones.rightHand)],
  ] as const;
  const offset = new Vector3(...parcel.offset);
  const scale = new Vector3(1, parcel.height, parcel.depth);
  const center = new Vector3();
  const target = new Vector3();
  const pole = new Vector3();
  const from = new Vector3();
  const to = new Vector3();
  const joint = new Vector3();
  const carryAnchor = new Vector3(0, 1.074, -0.088);
  const turn = new Quaternion();
  const inverse = new Quaternion();
  const base = arms
    .flatMap(([upper, lower]) => (lower ? [upper, lower] : [upper]))
    .map((bone) => ({ bone, rotation: bone.quaternion.clone() }));
  // Watak rupa baharu mempunyai jari: tapak menampung kotak dari bawah.
  const person = root.userData.watak as
    | { genggam: [number | null, number | null]; kananBebas: boolean; tunduk: number }
    | undefined;
  const peti = new Vector3();
  let rata = 0;
  let saiz = 0;
  let lengan = 0;
  const palm = new Quaternion();
  let posed = false;
  return {
    reset() {
      if (person) person.genggam.fill(null);
      if (!posed) return;
      for (const { bone, rotation } of base) bone.quaternion.copy(rotation);
      posed = false;
    },
    update(
      parent: Object3D,
      out: Matrix4,
      kind: "box" | "stack" | "sack" | "bulk",
      pose: "carry" | "take" = "carry",
      liftPhase = 1,
      count = 4,
      extension = pose === "take" ? 1 : 0,
      dt = 0,
      letak: Letak = { skala: 1, peti: null, p: 0, pegang: true },
    ) {
      for (const { bone, rotation } of base) rotation.copy(bone.quaternion);
      posed = true;
      parent.worldToLocal(chest.getWorldPosition(center));
      // Kekalkan sebahagian ayunan dada tanpa memindahkan seluruh beban pada setiap langkah.
      if (set === "quaternius") center.lerp(carryAnchor, kind === "sack" ? 0.55 : 0.7);
      if (set === "realistik") {
        const lift = Math.sin(Math.PI * liftPhase) ** 2;
        // Beban mengikut sebahagian hayunan badan; tapak parsel separas pinggang, rapat ke perut.
        rata = rata ? MathUtils.damp(rata, center.y, 2, dt) : center.y;
        const goyang = MathUtils.clamp((center.y - rata) * 0.6, -0.02, 0.02);
        const k = kind === "bulk" ? 1 : letak.skala;
        // Tindanan dipegang lebih rendah supaya kotak teratas tidak menutup muka.
        const rendah = kind === "stack" ? 0.03 * (count - 1) : 0;
        // Watak yang lebih kecil memegang lebih rendah dan lebih rapat, supaya tangannya sampai ke dasar kotak.
        saiz ||= parent.worldToLocal(left.getWorldPosition(joint)).y / BAHU_LELAKI;
        center.set(
          0,
          (0.95 + 0.13 * k - rendah) * saiz + goyang - 0.22 * lift,
          0.175 - 1.4 * (1 - saiz) + 0.16 * k + 0.07 * extension + 0.11 * lift,
        );
      }
      if (set === "mini") {
        const lift = Math.sin(Math.PI * liftPhase) ** 2;
        if (liftPhase < 1)
          center.set(0, 0.87 - 0.23 * lift + 0.04 * Math.sin(2 * Math.PI * liftPhase) ** 2, 0.49 + 0.13 * lift);
        else if (pose === "take") center.set(0, 0.93, 0.5);
        else center.set(0, 0.88, 0.42);
      }
      const sack = kind === "sack" ? sackSize(count) : null;
      if (sack) {
        center.add(offset);
        if (set === "mini") center.set(0, 0.39, 0.4);
        else center.setZ(Math.max(0.28, center.z));
        out.makeTranslation(center.x, center.y, center.z);
      } else if (kind === "bulk") {
        if (set === "mini") center.set(0, 0.385, 0.39);
        else
          center
            .add(offset)
            .setY(center.y - 0.1)
            .setZ(center.z + (person ? 0.01 : 0.05));
        out.makeTranslation(center.x, center.y, center.z);
      } else {
        chestParcelPose(center, offset, scale, out);
      }
      if (person && kind !== "bulk") {
        const k = letak.skala * (sack && letak.skala < 1 ? 0.58 / sack.width : 1);
        if (letak.peti) {
          const separuh = (sack ? sack.height * 0.41 : 0.13) * k;
          const tindan = kind === "stack" ? TIMBUNAN[Math.min(count, 3) - 1].y * k : 0;
          parent.worldToLocal(letak.peti.getWorldPosition(peti));
          const bibir = peti.y + BIBIR_PETI;
          // Naik melepasi bibir dahulu, kemudian ke tengah peti, kemudian turun ke dalamnya.
          const u = lembut(letak.p, 0.1, 0.55);
          const turun = lembut(letak.p, 0.52, 1);
          center.x += (peti.x - center.x) * u;
          center.z += (peti.z - center.z) * u;
          center.y += (bibir + separuh + 0.04 - center.y) * lembut(letak.p, 0, 0.36);
          center.y += (bibir - 0.03 - tindan - separuh - center.y) * turun;
          person.tunduk = u;
        }
        const [, siku, tangan] = arms[0];
        if (!sack && !letak.peti && siku && tangan) {
          // Angkat kotak setakat panjang lengan, supaya tapak tangan sampai ke bawahnya dan jari tidak menembusinya.
          if (!lengan) {
            siku.getWorldPosition(from);
            lengan = left.getWorldPosition(joint).distanceTo(from) + tangan.getWorldPosition(to).distanceTo(from);
          }
          parent.worldToLocal(left.getWorldPosition(joint));
          const g = PEGANG.kotak;
          const datar = Math.hypot(0.21 * k + g.luar - joint.x, center.z - g.belakang - joint.z);
          const capaian = Math.sqrt(Math.max(0, (0.97 * lengan) ** 2 - datar ** 2));
          center.y = Math.max(center.y, joint.y - capaian + 0.13 * k + g.bawah);
        }
        out.makeScale(k, k, k).setPosition(center);
      }
      for (const [i, [upper, lower, hand]] of arms.entries()) {
        const side = i === 0 ? 1 : -1;
        if ((side === -1 && person?.kananBebas) || (person && !letak.pegang)) continue;
        const palmZ = lower ? parcel.palmZ : 0;
        if (kind === "bulk") {
          parent.localToWorld(target.set((side * BULK_BOX_SIZE[0]) / 2, LUBANG_PUKAL, -0.12).applyMatrix4(out));
          parent.localToWorld(pole.set(side * 0.7, 0.55, -0.4));
        } else if (sack) {
          parent.localToWorld(target.set(side * sack.width * 0.4, -0.045, -sack.depth * 0.24).applyMatrix4(out));
          parent.localToWorld(pole.set(side * 0.7, 0.8, -0.4));
        } else if (set === "mini" && lower && hand) {
          parent.localToWorld(target.set(side * 0.23, -0.11, -0.155).applyMatrix4(out));
          parent.localToWorld(pole.set(side * 0.7, 0.8, -0.4));
        } else {
          parent.localToWorld(target.set(side * 0.21, 0, -palmZ / scale.z).applyMatrix4(out));
          parent.localToWorld(pole.set(side * 0.55, -0.25, -0.2).applyMatrix4(out));
        }
        if (lower && hand) {
          const g = PEGANG[kind === "sack" ? "bakul" : kind === "bulk" ? "pukal" : "kotak"];
          if (person) {
            const separuh = sack ? sack.width * PEMEGANG_BAKUL.x : kind === "bulk" ? BULK_BOX_SIZE[0] / 2 : 0.21;
            const dasar = sack ? sack.height * PEMEGANG_BAKUL.y : kind === "bulk" ? LUBANG_PUKAL : -0.13;
            target.set(side * separuh, dasar, 0).applyMatrix4(out);
            target.x += side * g.luar;
            target.y -= g.bawah;
            target.z -= g.belakang;
            pole.set(side * 0.5, 0.75, -0.35);
            parent.localToWorld(pole);
            // Tangan berhenti di bibir peti; ia tidak menembusi dinding untuk mengikut parsel ke bawah.
            if (letak.peti && letak.p > 0.5) target.y = Math.max(target.y, peti.y + BIBIR_PETI + 0.03);
            parent.localToWorld(target);
          }
          solveTwoBoneIK(upper, lower, hand, target, pole);
          if (person) {
            parent.getWorldQuaternion(turn).multiply(tapakTangan(side, g.naik, g.masuk, palm));
            hand.quaternion.copy(lower.getWorldQuaternion(inverse).invert().multiply(turn));
            person.genggam[i] = g.genggam;
          }
        } else if (upper.parent) {
          upper.localToWorld(from.set(side * parcel.palmX, 0, parcel.palmZ));
          upper.getWorldPosition(joint);
          turn.setFromUnitVectors(from.sub(joint).normalize(), to.copy(target).sub(joint).normalize());
          upper.parent.getWorldQuaternion(inverse).invert();
          upper.quaternion.premultiply(turn.premultiply(inverse).multiply(inverse.invert()));
        }
      }
      return true;
    },
  };
}
