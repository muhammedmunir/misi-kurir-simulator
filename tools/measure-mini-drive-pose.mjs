// Ukuran pose "drive" rig Mini pada skala 1.45 m (Pelan 041d): jarak
// pinggul→lutut→kasut dalam pose klip (bukan rest), kerana poseRider hanya
// menyelesaikan IK daripada pose klip — jika klip meregangkan kaki melebihi
// panjang tulang, sasaran pedal di luar jangkauan dan pedalGap gagal.
//   node tools/measure-mini-drive-pose.mjs [path-glb]
import { readFileSync } from "node:fs";
import { Box3, Texture, Vector3 } from "three";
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
const idleHeight = new Box3().setFromObject(scene, true).max.y;
const scale = 1.45 / idleHeight;
scene.scale.multiplyScalar(scale);
scene.position.y = 0;
buildMiniCourierRig(scene);
scene.updateMatrixWorld(true);

const { AnimationMixer } = await import("three");
const mixer = new AnimationMixer(scene);
const d = (a, b) => a.getWorldPosition(new Vector3()).distanceTo(b.getWorldPosition(new Vector3()));
const clip = animations.find((c) => c.name === "drive");
if (!clip) throw new Error("Klip drive tiada");
const action = mixer.clipAction(clip);
action.play();
for (let i = 0; i < 8; i++) {
  mixer.update(clip.duration * (i / 8));
  scene.updateMatrixWorld(true);
  const rows = [];
  for (const side of [1, -1]) {
    const hip = scene.getObjectByName(`leg-${side === 1 ? "left" : "right"}`);
    const knee = scene.getObjectByName(`lutut-${side}`);
    const foot = scene.getObjectByName(`kasut-${side}`);
    rows.push(
      `side=${side}: pinggul→lutut ${d(hip, knee).toFixed(4)}, lutut→kasut ${d(knee, foot).toFixed(4)}, jarak hip→kasut ${d(hip, foot).toFixed(4)}`,
    );
  }
  console.log(`t=${(clip.duration * (i / 8)).toFixed(2)}s | ${rows.join(" | ")}`);
}
