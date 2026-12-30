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

// Space the two footfalls by half a period. During support the contact
// point moves backwards by exactly the distance travelled by the root. The run
// values were fitted to a runner's knee: about 38 deg at contact, 50 in support,
// 14 at push-off and 104 in the swing.
function gait(rig, t, run, style) {
  const { hip, chest, head, limbs } = rig;
  const phase = t * Math.PI * 2;
  const stride = (run ? 2.67 : 1.52) * (1 + style * 0.025);
  const stance = run ? 0.32 : 0.56;
  const swing = Math.cos(phase - 0.1);
  hip.position.set(
    (run ? 0.007 : 0.016) * Math.sin(phase),
    run ? 0.846 + 0.013 * Math.cos(2 * (phase - 2 * Math.PI * 0.366)) : 0.87 - 0.019 * Math.cos(2 * phase - 0.32),
    0,
  );
  hip.rotation.set(0, -(run ? 0.153 : 0.101) * swing, 0.035 * Math.sin(phase));
  chest.rotation.set((run ? 0.16 : 0.047) + style * 0.018, (run ? 0.36 : 0.24) * swing, -hip.rotation.z * 0.85);
  head.rotation.set(-chest.rotation.x * 0.85, -(hip.rotation.y + chest.rotation.y) * 0.9, -hip.rotation.z * 0.15);
  hip.updateMatrixWorld(true);
  for (const { s, arm, elbow, thigh, knee, ankle } of limbs) {
    arm.rotation.x = (run ? 0.38 : 0.06) + (run ? 0.62 : 0.43 + style * 0.035) * swing * s;
    elbow.rotation.x = (run ? -1.56 : -0.36) + 0.14 * Math.cos(phase - 0.6) * s;
    const u = (t + (s < 0 ? 0.5 : 0)) % 1;
    const a = T.MathUtils.clamp((u - stance) / (1 - stance), 0, 1);
    const roll = (run ? 0.7 : 0.34) * T.MathUtils.smoothstep(u / stance, run ? 0.47 : 0.65, 1);
    const pitch =
      roll -
      0.19 * (1 - T.MathUtils.smoothstep(u / stance, 0, 0.22)) +
      0.055 * Math.sin(Math.PI * a) -
      ((run ? 0.7 : 0.34) + 0.19) * T.MathUtils.smoothstep(a, 0.2, 0.86);
    const pivot = pitch < 0 ? -0.076 : 0.198;
    const flight = run ? 0.237 * Math.sin(Math.PI * a ** 0.606) ** 2 : 0.051 * Math.sin(Math.PI * a) ** 2;
    const y = 0.096 * Math.cos(pitch) + pivot * Math.sin(pitch) + flight;
    const z =
      stride * (stance * (run ? 0.313 : 0.46) - u + T.MathUtils.smoothstep(a, 0, 1)) +
      pivot * (1 - Math.cos(pitch)) +
      0.096 * Math.sin(pitch);
    // Solve the bend in the sagittal plane, then swing that plane laterally.
    const delta = new T.Vector3(thigh.position.x, y, z).sub(thigh.getWorldPosition(new T.Vector3()));
    const l = knee.position.length(),
      r = ankle.position.length();
    const bend = Math.max(0.106, Math.acos(T.MathUtils.clamp((delta.lengthSq() - l * l - r * r) / (2 * l * r), -1, 1)));
    const tilt = Math.atan2(delta.x, -delta.y);
    const angle =
      Math.atan2(-delta.z, Math.hypot(delta.x, delta.y)) - Math.atan2(r * Math.sin(bend), l + r * Math.cos(bend));
    const upper = new T.Quaternion().setFromEuler(
      new T.Euler(angle + Math.atan2(knee.position.z, -knee.position.y), 0, tilt, "ZXY"),
    );
    thigh.quaternion.copy(hip.quaternion).invert().multiply(upper);
    knee.rotation.x =
      bend + Math.atan2(ankle.position.z, -ankle.position.y) - Math.atan2(knee.position.z, -knee.position.y);
    ankle.quaternion
      .copy(upper)
      .multiply(knee.quaternion)
      .invert()
      .multiply(new T.Quaternion().setFromEuler(new T.Euler(pitch, 0, 0)));
  }
}

// Standing still for 6.3 s: breathing, weight moving from one leg to the other,
// a look to each side and loose arms. The feet stay where they are.
function stand(rig, t) {
  const a = t * Math.PI * 2;
  const shift = 0.021 * Math.sin(a - 0.5);
  const look = Math.sin(a) ** 3;
  rig.hip.position.x = shift;
  rig.hip.rotation.y = 0.05 * look;
  rig.chest.rotation.y = 0.07 * look;
  rig.chest.rotation.z -= shift * 1.7;
  rig.head.rotation.y = 0.36 * look;
  rig.head.rotation.x += 0.05 * Math.sin(2 * a + 0.6);
  for (const { s, arm, elbow, thigh, ankle } of rig.limbs) {
    thigh.rotation.z = -shift / 0.82;
    ankle.rotation.z = shift / 0.82;
    arm.rotation.x += 0.045 * Math.sin(a + s * 0.7);
    arm.rotation.z += s * 0.012 * Math.sin(3 * a);
    elbow.rotation.x -= 0.07 * (1 + Math.sin(a + s));
  }
}

function animate(rig, name, style, still = false) {
  const { pose, bones, hip, chest, limbs } = rig;
  const run = name === "run";
  const walk = name === "walk" || name === "carryWalk";
  const duration = run
    ? 2.67 / 3.8
    : walk
      ? (1.52 * (1 + style * 0.025)) / 1.46
      : name === "pickup"
        ? 0.85
        : ((Math.PI * 2) / 3) * (still ? 3 : 1);
  const times = [];
  const positions = [];
  const rotations = bones.map(() => []);
  const samples = walk || run || still ? 60 : 24;
  for (let frame = 0; frame <= samples; frame++) {
    const t = frame / samples;
    times.push(t * duration);
    pose(run ? "lari" : walk ? "jalan" : "rehat", t * duration);
    if (name === "idle" && rig.actor.userData.dock) {
      rig.head.rotation.y += 0.39 * Math.sin(2 * Math.PI * t);
      chest.rotation.z += 0.029 * Math.cos(2 * Math.PI * t);
    }
    if (walk || run) gait(rig, t, run, style);
    else hip.position.x = 0;
    if (still) stand(rig, t);
    const lift = name === "pickup" ? Math.sin(Math.PI * t) ** 2 : 0;
    chest.rotation.x += lift * 0.55;
    hip.position.y -= lift * 0.12;
    for (const { arm, elbow, thigh, knee, ankle, s } of limbs) {
      if (["carry", "carryWalk", "take", "pickup", "drive"].includes(name)) {
        arm.rotation.set(name === "take" ? -0.94 : -0.48, 0, s * 0.08);
        elbow.rotation.x = name === "take" ? -0.68 : -1.13;
      }
      if (name === "drive") {
        const fingers = bones.find((b) => b.name === "fingers" + s);
        const tips = bones.find((b) => b.name === "tips" + s);
        fingers.rotation.z = -s * 1.15;
        tips.rotation.z = -s * 1.24;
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
  const rig = buildCharacter(id, false, name === "dock-worker");
  const { actor, bones, shirt } = rig;
  actor.name = "body-mesh";
  actor.userData.shirt = shirt;
  if (name === "dock-worker") actor.userData.dock = true;
  if (lod) simplify(actor.geometry);
  actor.geometry.normalizeNormals();
  const rest = bones.map((b) => b.position.clone());
  const names = lod ? ["idle", "walk"] : ["idle", "walk", "run", "carry", "carryWalk", "pickup", "take", "drive"];
  const animations = names.map((n) =>
    animate(rig, n, lod ? (id - 2.5) / 2.5 : 0, n === "idle" && !lod && name !== "dock-worker"),
  );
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
/** Badan tanpa rambut dan setiap gaya sebagai mesh sendiri. Susunan tulangnya sama dengan `courier.glb`. */
async function exportGaya(name, id) {
  const akar = new T.Group();
  for (const g of buildCharacter(id, false, false, true)) {
    g.normalizeNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true }));
    m.name = g.name;
    akar.add(m);
    if (g.name === "badan" && g.index.count / 3 > 6500) throw Error(name);
  }
  const data = await new GLTFExporter().parseAsync(akar, { binary: true });
  if (data.byteLength > 900000) throw Error(`${name} ${data.byteLength}`);
  await writeFile(new URL(`${name}.glb`, dir), new Uint8Array(data));
}
if (process.argv.includes("--gaya")) {
  await exportGaya("gaya-l", 0);
  await exportGaya("gaya-p", 3);
} else if (isMainThread) {
  await exportModel("dock-worker", 0);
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
