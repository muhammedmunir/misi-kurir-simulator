import { mkdir, writeFile } from "node:fs/promises";
import { Worker, isMainThread, workerData } from "node:worker_threads";
import { MeshoptSimplifier } from "meshoptimizer";
import * as T from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { buildCharacter, styles } from "../prototaip/character.js";

// GLTFExporter uses the browser FileReader API even for untextured binary output.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};

function animate(rig, name) {
  const { pose, bones, hip, chest, limbs } = rig;
  const run = name === "run";
  const walk = name === "walk" || name === "carryWalk";
  const duration = run ? 1 / 1.46 : walk ? 1 / 0.94 : name === "pickup" ? 0.85 : (Math.PI * 2) / 3;
  const times = [];
  const positions = [];
  const rotations = bones.map(() => []);
  for (let frame = 0; frame <= 24; frame++) {
    const t = frame / 24;
    times.push(t * duration);
    pose(run ? "lari" : walk ? "jalan" : "rehat", t * duration);
    const lift = name === "pickup" ? Math.sin(Math.PI * t) ** 2 : 0;
    chest.rotation.x += lift * 0.55;
    hip.position.y -= lift * 0.12;
    for (const { arm, elbow, thigh, knee, ankle, s } of limbs) {
      if (["carry", "carryWalk", "take", "pickup", "drive"].includes(name)) {
        arm.rotation.set(name === "take" ? -0.94 : -0.48, 0, s * 0.08);
        elbow.rotation.x = name === "take" ? -0.68 : -1.13;
      }
      if (name === "drive") {
        thigh.rotation.x = -1.46;
        knee.rotation.x = 1.12;
        ankle.rotation.x = 0.34;
      } else {
        thigh.rotation.x -= lift * 0.55;
        knee.rotation.x += lift * 1.1;
        ankle.rotation.x -= lift * 0.55;
      }
    }
    positions.push(...hip.position.toArray());
    bones.forEach((b, i) => rotations[i].push(...b.quaternion.toArray()));
  }
  return new T.AnimationClip(name, duration, [
    new T.VectorKeyframeTrack("pelvis.position", times, positions),
    ...bones.map((b, i) => new T.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, rotations[i])),
  ]).optimize();
}

function simplify(g) {
  // compactMesh rewrites only Uint32 indices in place in meshoptimizer 0.18.
  const [indices, error] = MeshoptSimplifier.simplify(
    new Uint32Array(g.index.array),
    g.attributes.position.array,
    3,
    2700 * 3,
    0.05,
  );
  if (error > 0.01) throw Error("Ralat LOD terlalu besar: " + error);
  const [remap, count] = MeshoptSimplifier.compactMesh(indices);
  for (const [key, attr] of Object.entries(g.attributes)) {
    const size = attr.itemSize;
    const data = new attr.array.constructor(count * size);
    remap.forEach((to, from) => {
      if (to < count) data.set(attr.array.subarray(from * size, from * size + size), to * size);
    });
    g.setAttribute(key, new T.BufferAttribute(data, size));
  }
  if (indices.some((i) => i >= count)) throw Error("Indeks LOD melebihi bilangan bucu");
  g.setIndex(new T.Uint16BufferAttribute(indices, 1));
}

const dir = new URL("../public/models/realistik/", import.meta.url);
await mkdir(dir, { recursive: true });
await MeshoptSimplifier.ready;
async function exportModel(name, id, lod = false) {
  const rig = buildCharacter(id);
  const { actor, bones, shirt } = rig;
  actor.name = "body-mesh";
  actor.userData.shirt = shirt;
  if (lod) simplify(actor.geometry);
  actor.geometry.normalizeNormals();
  const rest = bones.map((b) => b.position.clone());
  const names = lod ? ["idle", "walk"] : ["idle", "walk", "run", "carry", "carryWalk", "pickup", "take", "drive"];
  const animations = names.map((n) => animate(rig, n));
  bones.forEach((b, i) => {
    b.position.copy(rest[i]);
    b.quaternion.identity();
    b.userData = {};
  });
  actor.updateMatrixWorld(true);
  const data = await new GLTFExporter().parseAsync(actor, { binary: true, animations });
  const tris = actor.geometry.index.count / 3;
  if (tris > (lod ? 3000 : 8000) || data.byteLength > 600000) throw Error(name);
  await writeFile(new URL(`${name}.glb`, dir), new Uint8Array(data));
}
if (isMainThread) {
  await exportModel("courier", 0);
  await exportModel("courier-f", 3);
  await exportModel("receiver-f", 1);
  await exportModel("receiver-m", 2);
  // Meshoptimizer 0.18.1 menghasilkan indeks berbeza apabila keadaan WASM
  // dikongsi antara rupa (ralat Aina 0.04961 berbanding 0.00351 secara tunggal).
  for (const id of styles.keys())
    await new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: id });
      worker.once("error", reject);
      worker.once("exit", (code) => (code ? reject(Error("LOD " + id)) : resolve()));
    });
} else await exportModel(`ped-${workerData}`, workerData, true);
