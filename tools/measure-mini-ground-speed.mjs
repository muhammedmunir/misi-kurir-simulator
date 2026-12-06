// Ukuran mentah laju langkah klip Mini Characters (Kenney, CC0).
//
// Kesimpulan ukuran (2026-12-06): klip Mini adalah in-place sepenuhnya — pinggul z kekal 0.0000
// sepanjang klip walk (0.667 s) dan sprint (0.500 s). Berbeza dengan Quaternius, di mana kaki
// menolak ke belakang semasa fasa sentuhan (292 daripada 330 sampel sentuhan bergerak ke belakang),
// kaki Mini berayun dua hala (66 ke belakang, 49 ke depan). Oleh itu tiada "laju langkah" sebenar
// yang boleh diukur bagi Mini dengan kaedah tools/measure-courier-ground-speed.mjs.
//
// Skrip ini mencetak ketiga-tiga ukuran supaya keputusan itu boleh disemak semula:
//   backwardOnly — purata anjakan ke belakang semasa fasa sentuhan (kaedah Quaternius)
//   swingTotal   — jumlah anjakan kaki relatif pinggul (kaedah set asal/Mixamo)
//   net          — backwardOnly, termasuk sampel yang bergerak ke depan (bernilai negatif)
//
// courier-anim.ts TIDAK memakai angka di sini: ia menetapkan laju Mini sama dengan Quaternius
// (kedua-dua watak disamakan ketinggiannya kepada 1.75 m), kerana angka ukuran Mini berada di
// luar julat yang boleh dipadankan tanpa gelinciran oleh kontrak 026 dan 008.
import { readFileSync } from "node:fs";
import { AnimationMixer, Box3, LoopOnce, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { buildMiniCourierRig } from "../src/components/3d/mini-courier-rig.ts";

const path = process.argv[2] ?? new URL("../public/models/mini-characters/character-worker.glb", import.meta.url);
const asset = readFileSync(path);
const loader = new GLTFLoader().register(() => ({
  name: "measurement-no-textures",
  loadTexture: () => Promise.resolve(new Texture()),
}));
const { scene, animations } = await loader.parseAsync(
  asset.buffer.slice(asset.byteOffset, asset.byteOffset + asset.byteLength),
  "",
);
const idle = animations.find((clip) => clip.name === "idle");
if (!idle) throw new Error("Klip idle tidak ditemui");
const idleMixer = new AnimationMixer(scene);
idleMixer.clipAction(idle).play();
idleMixer.update(0);
scene.updateMatrixWorld(true);
const box = new Box3().setFromObject(scene, true);
idleMixer.stopAllAction();
const scale = 1.75 / (box.max.y - box.min.y);
scene.scale.multiplyScalar(scale);
scene.position.y = -box.min.y * scale;
buildMiniCourierRig(scene);
scene.updateMatrixWorld(true);

const hips = scene.getObjectByName("root");
const feet = ["kasut-1", "kasut--1"].map((name) => scene.getObjectByName(name));
if (!hips || feet.some((foot) => !foot)) throw new Error("Rangka pinggul atau kaki tidak ditemui");

const samples = 600;
const contactHeight = 0.015;
const measurements = {};
for (const [name, source] of Object.entries({ walk: "walk", run: "sprint" })) {
  const clip = animations.find((c) => c.name === source);
  if (!clip) throw new Error(`Klip ${name} (${source}) tidak ditemui`);
  const mixer = new AnimationMixer(scene);
  const action = mixer.clipAction(clip).setLoop(LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  const dt = clip.duration / samples;
  const poses = Array.from({ length: samples + 1 }, (_, i) => {
    mixer.setTime(Math.min(clip.duration, i * dt));
    const hip = hips.getWorldPosition(new Vector3());
    return { hip, feet: feet.map((foot) => foot.getWorldPosition(new Vector3())) };
  });
  mixer.stopAllAction();

  let backward = 0;
  let forward = 0;
  let swing = 0;
  let contactIntervals = 0;
  let hipRange = 0;
  for (const i of feet.keys()) {
    const floor = Math.min(...poses.map((p) => p.feet[i].y)) + contactHeight;
    for (let j = 1; j < poses.length; j++) {
      const prev = poses[j - 1];
      const next = poses[j];
      if (prev.feet[i].y > floor || next.feet[i].y > floor) continue;
      const dz = next.feet[i].z - next.hip.z - (prev.feet[i].z - prev.hip.z);
      const dx = next.feet[i].x - next.hip.x - (prev.feet[i].x - prev.hip.x);
      if (dz < 0) backward += -dz;
      else forward += dz;
      swing += Math.hypot(dx, dz);
      contactIntervals++;
    }
  }
  const hipZ = poses.map((p) => p.hip.z);
  hipRange = Math.max(...hipZ) - Math.min(...hipZ);
  if (!contactIntervals) throw new Error(`Tiada fasa sentuhan dikesan untuk ${name}`);
  measurements[name] = {
    durationSeconds: Number(clip.duration.toFixed(3)),
    hipZRange: Number(hipRange.toFixed(4)),
    backwardOnly: Number((backward / (contactIntervals * dt)).toFixed(6)),
    net: Number(((backward - forward) / (contactIntervals * dt)).toFixed(6)),
    swingTotal: Number((swing / (contactIntervals * dt)).toFixed(6)),
    contactIntervals,
  };
  if (backward > 0) measurements[name].backwardSamples = "lihat net/backwardOnly di bawah";
}
process.stdout.write(
  `${JSON.stringify({ samplesPerCycle: samples, contactHeightMeters: contactHeight, measurements }, null, 2)}\n`,
);
