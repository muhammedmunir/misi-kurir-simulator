import * as T from "three";

const ARM_LENGTH_SCALE = 0.87;

/**
 * Tulang IK tambahan untuk rig Mini Characters (Pelan 041b C).
 *
 * Lengan dipendekkan sepanjang paksi bahu sebelum bind supaya kulit dan titik
 * sentuh IK berubah bersama. Panjang kaki kekal supaya picak boleh dicapai.
 */
export function buildMiniCourierRig(worker: T.Object3D) {
  const body = worker.getObjectByName("body-mesh") as T.SkinnedMesh;
  if (!body?.isSkinnedMesh) throw new Error("Mesh badan berangka tiada");
  worker.updateWorldMatrix(true, true);
  const skeleton = body.skeleton;
  // SkeletonUtils.clone berkongsi tatasusunan inverse bind asal.
  const skins: T.SkinnedMesh[] = [];
  worker.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return;
    skins.push(o);
    o.skeleton.boneInverses = o.skeleton.boneInverses.slice();
    // SkeletonUtils.clone berkongsi geometry antara clone; salin sebelum diubah
    // supaya panggilan kedua pada sumber yang sama tidak melihat data separuh diikat.
    const geometry = o.geometry.clone();
    o.geometry = geometry;
  });
  const { position, skinIndex, skinWeight } = body.geometry.attributes;
  const drawn = body.geometry.index
    ? [...new Set(Array.from({ length: body.geometry.index.count }, (_, i) => body.geometry.index?.getX(i) ?? i))]
    : Array.from({ length: position.count }, (_, i) => i);
  const uv = body.geometry.attributes.uv;
  const limbs = ["arm-left", "arm-right", "leg-left", "leg-right"].map((name) => {
    const i = skeleton.bones.findIndex((bone) => bone.name === name);
    if (i < 0) throw new Error(`Tulang tiada: ${name}`);
    const upper = skeleton.bones[i];
    const arm = name.startsWith("arm");
    const side = name.endsWith("left") ? 1 : -1;
    const axis = new T.Vector3(arm ? side : 0, arm ? 0 : -1, 0);
    const rest: { i: number; p: T.Vector3 }[] = [];
    for (const v of drawn) {
      if (![0, 1, 2, 3].some((j) => skinIndex.getComponent(v, j) === i && skinWeight.getComponent(v, j) > 0)) continue;
      const p = upper.worldToLocal(body.localToWorld(new T.Vector3().fromBufferAttribute(position, v)));
      if (arm) {
        p.addScaledVector(axis, axis.dot(p) * (ARM_LENGTH_SCALE - 1));
        const shortened = body.worldToLocal(upper.localToWorld(p.clone()));
        position.setXYZ(v, shortened.x, shortened.y, shortened.z);
      }
      rest.push({ i: v, p });
    }
    const length = Math.max(...rest.map(({ p }) => axis.dot(p)));
    const distal = rest.filter(({ p }) => axis.dot(p) > length * 0.93);
    if (!distal.length) throw new Error(`Hujung anggota tidak ditemui: ${name}`);
    const contact = new T.Box3().setFromPoints(distal.map(({ p }) => p)).getCenter(new T.Vector3());
    const lower = new T.Bone();
    lower.name = `${arm ? "siku" : "lutut"}-${side}`;
    lower.position.copy(axis).multiplyScalar(length * 0.5);
    upper.add(lower);
    const tip = new T.Bone();
    tip.name = `${arm ? "tangan" : "kasut"}-${side}`;
    tip.position.copy(contact).sub(lower.position);
    lower.add(tip);
    lower.updateWorldMatrix(true, true);
    const index = skeleton.bones.length;
    skeleton.bones.push(lower);
    skeleton.boneInverses.push(lower.matrixWorld.clone().invert());
    const tipIndex = skeleton.bones.length;
    if (!arm) {
      skeleton.bones.push(tip);
      skeleton.boneInverses.push(tip.matrixWorld.clone().invert());
    }
    let affected = 0;
    let blended = 0;
    return {
      upper,
      lower,
      tip,
      arm,
      side,
      bind: () => {
        for (const { i: v, p } of rest) {
          const blend = T.MathUtils.smoothstep(axis.dot(p) / length, 0.35, 0.65);
          if (!blend) continue;
          const ids = [0, 1, 2, 3].map((j) => skinIndex.getComponent(v, j));
          const weights = [0, 1, 2, 3].map((j) => skinWeight.getComponent(v, j));
          const upperSlot = ids.findIndex((id, j) => id === i && weights[j] > 0);
          if (upperSlot < 0) continue;
          const lowerSlot = weights.findIndex((w) => w === 0);
          const shoe = !arm && [2, 3].includes(Math.floor(uv.getY(v) * 4));
          if (lowerSlot < 0 && blend < 1 && !shoe) continue;
          if (shoe || blend === 1) skinIndex.setComponent(v, upperSlot, shoe ? tipIndex : index);
          else {
            skinIndex.setComponent(v, lowerSlot, index);
            skinWeight.setComponent(v, lowerSlot, weights[upperSlot] * blend);
            skinWeight.setComponent(v, upperSlot, weights[upperSlot] * (1 - blend));
            blended++;
          }
          affected++;
        }
        return { name: lower.name, affected, blended };
      },
    };
  });
  const skin = limbs.map((limb) => limb.bind());
  body.geometry.computeVertexNormals();
  body.geometry.computeBoundingBox();
  body.geometry.computeBoundingSphere();
  body.bind(new T.Skeleton(skeleton.bones, skeleton.boneInverses), body.bindMatrix);
  body.frustumCulled = false;
  return { limbs, skins, skin };
}
