import { readFileSync } from "node:fs";
import { AnimationMixer, Box3, LoopOnce, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const path = process.argv[2] ?? new URL("../public/models/mixamo/courier.glb", import.meta.url);
const set = process.argv[3] ?? "asal";
const kenney = set === "kenney";
const quaternius = set === "quaternius";
const asset = readFileSync(path);
// Tekstur tidak mempengaruhi ukuran rangka, dan tidak perlu dinyahkod dalam Node.
const loader = new GLTFLoader().register(() => ({
  name: "measurement-no-textures",
  loadTexture: () => Promise.resolve(new Texture()),
}));
const { scene, animations } = await loader.parseAsync(
  asset.buffer.slice(asset.byteOffset, asset.byteOffset + asset.byteLength),
  "",
);
const idle = animations.find((clip) => clip.name === (quaternius ? "Idle_Loop" : "idle"));
if (!idle) throw new Error("Klip idle tidak ditemui");
const idleMixer = new AnimationMixer(scene);
idleMixer.clipAction(idle).play();
idleMixer.update(0);
scene.updateMatrixWorld(true);
const box = new Box3().setFromObject(scene, true);
idleMixer.stopAllAction();
// CharacterGLB menormalkan kurier kepada 1.75 m menggunakan bingkai pertama idle.
const scale = 1.75 / (box.max.y - box.min.y);
scene.scale.multiplyScalar(scale);
scene.position.y = -box.min.y * scale;

const hips = scene.getObjectByName(kenney ? "root" : quaternius ? "pelvis" : "mixamorigHips");
const names = kenney
  ? ["leg-left", "leg-right"]
  : quaternius
    ? ["foot_l", "foot_r"]
    : ["mixamorigLeftFoot", "mixamorigRightFoot"];
const feet = names.map((name) => hips?.getObjectByName(name));
if (!hips || feet.some((foot) => !foot)) throw new Error("Rangka pinggul atau kaki tidak ditemui");

// Kenney tiada buku lali; gunakan hujung kaki, bukan pangkal paha.
const offsets = feet.map((foot) => new Vector3(0, kenney ? -foot.getWorldPosition(new Vector3()).y / scale : 0, 0));

const samples = 600;
const contactHeight = 0.015;
const measurements = {};
const clipNames = quaternius
  ? { walk: "Walk_Loop", run: "Jog_Fwd_Loop", carryWalk: "Walk_Carry_Loop" }
  : { walk: "walk", run: kenney ? "sprint" : "run" };
for (const [name, source] of Object.entries(clipNames)) {
  const clip = animations.find((clip) => clip.name === source);
  if (!clip) throw new Error(`Klip ${name} tidak ditemui`);
  const mixer = new AnimationMixer(scene);
  const action = mixer.clipAction(clip).setLoop(LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  const dt = clip.duration / samples;
  const poses = Array.from({ length: samples + 1 }, (_, i) => {
    mixer.setTime(Math.min(clip.duration, i * dt));
    const hip = hips.getWorldPosition(new Vector3());
    return { hip, feet: feet.map((foot, i) => foot.localToWorld(offsets[i].clone())) };
  });
  mixer.stopAllAction();

  let distance = 0;
  let contactIntervals = 0;
  for (const i of feet.keys()) {
    const floor = Math.min(...poses.map((p) => p.feet[i].y)) + contactHeight;
    for (let j = 1; j < poses.length; j++) {
      const prev = poses[j - 1];
      const next = poses[j];
      if (prev.feet[i].y > floor || next.feet[i].y > floor) continue;
      const dx = next.feet[i].x - next.hip.x - (prev.feet[i].x - prev.hip.x);
      const dz = next.feet[i].z - next.hip.z - (prev.feet[i].z - prev.hip.z);
      // Watak Quaternius menghadap +Z: ukur komponen yang mengimbangi anjakan badan ke hadapan.
      distance += quaternius ? prev.feet[i].z - next.feet[i].z : Math.hypot(dx, dz);
      contactIntervals++;
    }
  }
  if (!contactIntervals) throw new Error(`Tiada fasa sentuhan dikesan untuk ${name}`);
  const hipDelta = poses.at(-1).hip.clone().sub(poses[0].hip);
  measurements[name] = {
    speed: distance / (contactIntervals * dt),
    hipsEndDeltaXZ: [hipDelta.x, hipDelta.z],
    contactIntervals,
  };
}
// layeredClip menggunakan semua trek pinggul dan kaki walk tanpa perubahan.
if (!quaternius) measurements.carryWalk = measurements.walk;
process.stdout.write(
  `${JSON.stringify({ samplesPerCycle: samples, contactHeightMeters: contactHeight, measurements }, null, 2)}\n`,
);
