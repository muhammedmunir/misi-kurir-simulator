import { readFileSync } from 'node:fs';
import { AnimationMixer, Box3, Group, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bicycleTargets, riderTargets } from '../../src/components/3d/rider-ik';
import { BICYCLE_SEAT } from '../../src/components/3d/bicycle-motion';

const raw = readFileSync(process.argv[2]);
const jsonLength = raw.readUInt32LE(12);
const doc = JSON.parse(raw.subarray(20, 20 + jsonLength).toString());
// Gugurkan tekstur untuk audit geometri dalam Node; GLB asal tidak diubah.
for (const mesh of doc.meshes) for (const primitive of mesh.primitives) delete primitive.material;
for (const key of ['materials', 'textures', 'images', 'samplers']) delete doc[key];
const bin = raw.subarray(20 + jsonLength);
const json = Buffer.from(JSON.stringify(doc));
const padded = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 0x20)]);
const header = Buffer.from(raw.subarray(0, 20));
header.writeUInt32LE(header.length + padded.length + bin.length, 8);
header.writeUInt32LE(padded.length, 12);
const bytes = Uint8Array.from(Buffer.concat([header, padded, bin]));
const { scene, animations } = await new GLTFLoader().parseAsync(bytes.buffer, '');
const mount = new Group();
mount.add(scene);
const mixer = new AnimationMixer(scene);
const sample = (name: string, fraction: number) => {
  mixer.stopAllAction();
  const clip = animations.find((clip) => clip.name === name);
  if (!clip) throw new Error(`Klip tiada: ${name}`);
  mixer.clipAction(clip).reset().play();
  mixer.setTime(fraction * clip.duration);
  mount.updateMatrixWorld(true);
};
sample('idle', 0);
const box = new Box3().setFromObject(scene, true);
const scale = 1.75 / (box.max.y - box.min.y);
mount.scale.setScalar(scale);
const limbNames = ['arm-left', 'arm-right', 'leg-left', 'leg-right'];
const body = scene.getObjectByName('body-mesh');
if (!body?.isSkinnedMesh) throw new Error('Mesh badan berangka tidak ditemui');
const limbs = limbNames.map((name) => {
  const boneIndex = body.skeleton.bones.findIndex((bone) => bone.name === name);
  if (boneIndex < 0) throw new Error(`Tulang tiada: ${name}`);
  const { skinIndex, skinWeight, position } = body.geometry.attributes;
  const vertices: number[] = [];
  for (let i = 0; i < position.count; i++) {
    if ([0, 1, 2, 3].some((j) => skinIndex.getComponent(i, j) === boneIndex && skinWeight.getComponent(i, j) > 0.99)) vertices.push(i);
  }
  if (!vertices.length) throw new Error(`Verteks anggota tiada: ${name}`);
  return { bone: body.skeleton.bones[boneIndex], vertices };
});
const point = (i: number) => body.localToWorld(body.getVertexPosition(i, new Vector3()));
const centi = (metres: number) => (metres * 100).toFixed(1);
const stats = () => limbs.map(({ bone, vertices }) => {
  const joint = bone.getWorldPosition(new Vector3());
  const meshPoints = vertices.map(point);
  const radius = Math.max(...meshPoints.map((pos) => pos.distanceTo(joint)));
  const distal = meshPoints.filter((p) => p.distanceTo(joint) > radius * 0.85);
  return { joint, distal, tip: new Box3().setFromPoints(distal).getCenter(new Vector3()) };
});
for (const clip of ['pick-up', 'holding-both', 'interact-right']) {
  const handBoxes = [0, 0.25, 0.5, 0.75].map((f) => {
    sample(clip, f);
    const ends = stats().slice(0, 2).map(({ tip }) => tip);
    return centi(ends[0].distanceTo(ends[1]));
  });
  console.log(`${clip}: jarak proksi hujung lengan (cm) = ${handBoxes.join(', ')}`);
}
for (const mode of ['motor', 'basikal']) {
  // Kedudukan pemasangan Quaternius produksi sebagai rujukan tetap, bukan cadangan akhir.
  mount.position.set(0, mode === 'motor' ? 0.29 : 0.29 + BICYCLE_SEAT.y - 0.86,
    mode === 'motor' ? 0.155 : 0.155 + BICYCLE_SEAT.z + 0.04);
  for (const steer of [0, -1, 1]) {
    const gaps: number[][][] = [];
    for (const fraction of [0, 0.25, 0.5, 0.75]) {
      sample('drive', fraction);
      const targets = mode === 'motor' ? riderTargets(steer, true) : bicycleTargets(steer, fraction * Math.PI * 2, true);
      const model = stats();
      const order = model[0].joint.x > model[1].joint.x ? [0, 1, 2, 3] : [1, 0, 3, 2];
      gaps.push([targets.leftHand, targets.rightHand, targets.leftFoot, targets.rightFoot].map((target, i) => {
        const { joint, tip } = model[order[i]];
        return [target.distanceTo(tip), Math.abs(target.distanceTo(joint) - tip.distanceTo(joint))];
      }));
    }
    const worst = (metric: number) => gaps[0].map((_, i) => centi(Math.max(...gaps.map((g) => g[i][metric])))).join(', ');
    console.log(`${mode} stereng=${steer}: jurang maksimum sampel (cm, tangan K/Ka, kaki K/Ka), asal [${worst(0)}], had teori putaran satu tulang [${worst(1)}]`);
  }
}
