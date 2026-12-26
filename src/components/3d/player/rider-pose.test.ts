import { Bone, Group, Vector3 } from "three";
import { expect, it } from "vitest";
import { leanToGrip } from "./rider-pose";

/** Penunggang ringkas: pinggul, tulang belakang dan dua lengan sepanjang `lengan` meter. */
function penunggang(lengan: number) {
  const motor = new Group();
  const akar = new Group();
  const tulang = (induk: Group | Bone, x: number, y: number, z = 0) => {
    const b = new Bone();
    b.position.set(x, y, z);
    induk.add(b);
    return b;
  };
  motor.add(akar);
  const spine = tulang(akar, 0, 0.85, -0.2);
  const spine1 = tulang(spine, 0, 0.2);
  const rantai = (sisi: number) => {
    const bahu = tulang(spine1, sisi * 0.17, 0.25);
    const siku = tulang(bahu, 0, -lengan / 2);
    return [bahu, siku, tulang(siku, 0, -lengan / 2)] as const;
  };
  const rig = { spine, spine1, head: undefined, leftArm: rantai(1), rightArm: rantai(-1) };
  motor.updateMatrixWorld(true);
  return { motor, akar, rig };
}

const jarak = (bahu: Bone, tangan: Vector3) =>
  bahu.getWorldPosition(new Vector3()).distanceTo(tangan.clone().add(new Vector3(0, 0.045, -0.084)));

it("lengan pendek sampai ke hendal yang membelok dengan duduk lebih ke hadapan", () => {
  const { motor, akar, rig } = penunggang(0.49);
  const [kiri, kanan] = [new Vector3(0.33, 0.95, 0.36), new Vector3(-0.33, 0.95, 0.5)];
  leanToGrip(rig, motor, kiri, kanan, akar, 0.22);
  expect(jarak(rig.leftArm[0], kiri)).toBeLessThan(0.49);
  expect(jarak(rig.rightArm[0], kanan)).toBeLessThan(0.49);
  expect(akar.position.z).toBeGreaterThan(0);
  expect(akar.position.z).toBeLessThanOrEqual(0.12);
});

it("lengan yang sudah sampai tidak mengubah tempat duduk", () => {
  const { motor, akar, rig } = penunggang(0.7);
  leanToGrip(rig, motor, new Vector3(0.33, 0.95, 0.25), new Vector3(-0.33, 0.95, 0.25), akar);
  expect(akar.position.z).toBe(0);
  expect(rig.spine.rotation.x).toBeCloseTo(0, 5);
});
