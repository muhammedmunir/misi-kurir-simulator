import * as T from "three";

export function buildMiniCourierRig(worker: T.Object3D) {
  const body = worker.getObjectByName("body-mesh") as T.SkinnedMesh;
  if (!body?.isSkinnedMesh) throw new Error("Mesh badan berangka tiada");
  worker.updateWorldMatrix(true, true);
  const skeleton = body.skeleton;
  const shinHeight = 0.17625;
  const newHip = 0.4;
  const headBase = 0.34325;
  const newHeadBase = 0.555;
  const top = new T.Box3().setFromObject(worker, true).max.y;
  // Bahagikan semula tinggi asal antara kaki, torso dan kepala; tapak dan mercu topi kekal.
  function redistribute(y: number) {
    if (y <= shinHeight) return (y * newHip) / shinHeight;
    if (y <= headBase) return T.MathUtils.mapLinear(y, shinHeight, headBase, newHip, newHeadBase);
    return T.MathUtils.mapLinear(y, headBase, top, newHeadBase, top);
  }
  const skins: T.SkinnedMesh[] = [];
  worker.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return;
    skins.push(o);
    // SkeletonUtils.clone berkongsi tatasusunan inverse bind asal.
    o.skeleton.boneInverses = o.skeleton.boneInverses.slice();
    const geometry = o.geometry.clone();
    const vertices = geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) vertices.setY(i, redistribute(vertices.getY(i)));
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    o.geometry = geometry;
  });
  const restBones = skeleton.bones.map((bone) => ({ bone, y: bone.getWorldPosition(new T.Vector3()).y }));
  for (const { bone, y } of restBones) {
    if (!bone.parent) continue;
    const world = bone.getWorldPosition(new T.Vector3());
    world.y = redistribute(y);
    bone.position.copy(bone.parent.worldToLocal(world));
  }
  worker.updateWorldMatrix(true, true);
  for (const s of skins) s.skeleton.calculateInverses();
  const { position, skinIndex, skinWeight } = body.geometry.attributes;
  const limbs = ["arm-left", "arm-right", "leg-left", "leg-right"].map((name) => {
    const i = skeleton.bones.findIndex((bone) => bone.name === name);
    if (i < 0) throw new Error(`Tulang tiada: ${name}`);
    const upper = skeleton.bones[i];
    const arm = name.startsWith("arm");
    const side = name.endsWith("left") ? 1 : -1;
    const axis = new T.Vector3(arm ? side : 0, arm ? 0 : -1, 0);
    const rest: { i: number; p: T.Vector3 }[] = [];
    for (let v = 0; v < position.count; v++) {
      if (![0, 1, 2, 3].some((j) => skinIndex.getComponent(v, j) === i && skinWeight.getComponent(v, j) > 0)) continue;
      rest.push({ i: v, p: upper.worldToLocal(body.localToWorld(new T.Vector3().fromBufferAttribute(position, v))) });
    }
    if (!arm) {
      // Kekalkan panjang kaki tetapi kurangkan lebar dan unjuran kasut daripada sendi.
      for (const { i: v, p } of rest) {
        p.x *= 0.68;
        p.z *= 0.54;
        const vertex = body.worldToLocal(upper.localToWorld(p.clone()));
        position.setXYZ(v, vertex.x, vertex.y, vertex.z);
      }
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
          if (lowerSlot < 0 && blend < 1) continue;
          if (blend === 1) skinIndex.setComponent(v, upperSlot, index);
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
