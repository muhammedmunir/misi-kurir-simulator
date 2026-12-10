import { type Matrix4, type Object3D, Quaternion, Vector3 } from "three";
import { CHARACTER_SETS, type CharacterSet } from "./character-style";
import { solveTwoBoneIK } from "./rider-ik";

export const BULK_BOX_SIZE = [0.66, 0.43, 0.44] as const;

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
  const palm = new Vector3();
  const carryAnchor = new Vector3(0, 1.074, -0.088);
  const turn = new Quaternion();
  const inverse = new Quaternion();
  const base = arms
    .flatMap(([upper, lower]) => (lower ? [upper, lower] : [upper]))
    .map((bone) => ({ bone, rotation: bone.quaternion.clone() }));
  let posed = false;
  return {
    reset() {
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
    ) {
      for (const { bone, rotation } of base) rotation.copy(bone.quaternion);
      posed = true;
      parent.worldToLocal(chest.getWorldPosition(center));
      // Kekalkan sebahagian ayunan dada tanpa memindahkan seluruh beban pada setiap langkah.
      if (set === "quaternius") center.lerp(carryAnchor, kind === "sack" ? 0.55 : 0.7);
      if (set === "mini") {
        const lift = Math.sin(Math.PI * liftPhase) ** 2;
        if (liftPhase < 1)
          center.set(0, 0.87 - 0.23 * lift + 0.04 * Math.sin(2 * Math.PI * liftPhase) ** 2, 0.49 + 0.13 * lift);
        else if (pose === "take") center.set(0, 0.93, 0.5);
        else center.set(0, 0.88, 0.42);
      }
      if (kind === "bulk") {
        if (set === "mini") center.set(0, 0.385, 0.39);
        else
          center
            .add(offset)
            .setY(center.y - 0.1)
            .setZ(center.z + 0.05);
        out.makeTranslation(center.x, center.y, center.z);
      } else {
        chestParcelPose(center, offset, scale, out);
      }
      for (const [i, [upper, lower, hand]] of arms.entries()) {
        const side = i === 0 ? 1 : -1;
        const palmZ = lower ? parcel.palmZ : 0;
        if (kind === "bulk") {
          parent.localToWorld(target.set((side * BULK_BOX_SIZE[0]) / 2, 0.16, -0.16).applyMatrix4(out));
          parent.localToWorld(pole.set(side * 0.7, 0.55, -0.4));
        } else {
          // Pada guni, tapak tangan memegang sisi belakang, bukan hujung sisi kotak.
          const gripX = kind === "sack" ? (lower ? 0.15 : 0.21) : 0.21;
          const gripZ = kind === "sack" && lower ? -0.09 : 0;
          parent.localToWorld(target.set(side * gripX, 0, gripZ - palmZ / scale.z).applyMatrix4(out));
          parent.localToWorld(pole.set(side * 0.55, -0.25, -0.2).applyMatrix4(out));
        }
        if (set === "mini" && lower && hand && kind !== "bulk") {
          const x = kind === "sack" ? 0.17 : 0.23;
          parent.localToWorld(
            target.set(side * x, kind === "sack" ? -0.03 : -0.11, kind === "sack" ? -0.08 : -0.155).applyMatrix4(out),
          );
          parent.localToWorld(pole.set(side * 0.7, 0.8, -0.4));
          solveTwoBoneIK(upper, lower, hand, target, pole);
        } else if (lower && hand) {
          if (set === "quaternius" && kind === "sack") {
            // Sentuh sisi belakang guni; sasaran IK ialah pergelangan, bukan tapak tangan.
            const z = -0.12;
            const x = 0.21 * Math.sqrt(1 - (z / (0.34 * 0.5 * 0.85)) ** 2);
            parent.localToWorld(palm.set(side * x, 0, z).applyMatrix4(out));
            for (let pass = 0; pass < 2; pass++) {
              hand.getWorldPosition(from);
              lower.getWorldPosition(joint);
              target.copy(palm).addScaledVector(from.sub(joint).normalize(), -palmZ);
              solveTwoBoneIK(upper, lower, hand, target, pole);
            }
          } else {
            solveTwoBoneIK(upper, lower, hand, target, pole);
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
