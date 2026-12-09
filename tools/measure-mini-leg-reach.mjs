// Ukuran jangkauan kaki rig Mini (Pelan 041d): panjang骨 pinggul→lutut→kasut
// pada kadar GLB asal, dan pada skala 1.45 m (CHARACTER_SETS.mini.height).
//
// Diukur dengan GLTFLoader three + buildMiniCourierRig (tulang kasut-* ialah
// titik sentuhan yang digunakan IK dan ujian pedalGap e2e).
//   node tools/measure-mini-leg-reach.mjs [path-glb]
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
const { scene } = await loader.parseAsync(
  asset.buffer.slice(asset.byteOffset, asset.byteOffset + asset.byteLength),
  "",
);
scene.updateMatrixWorld(true);
const box = new Box3().setFromObject(scene, true);
const idleHeight = box.max.y - box.min.y;
const scale = 1.45 / idleHeight;
scene.scale.multiplyScalar(scale);
scene.position.y = -box.min.y * scale;
buildMiniCourierRig(scene);
scene.updateMatrixWorld(true);

const v = new Vector3();
const d = (a, b) => a.getWorldPosition(new Vector3()).distanceTo(b.getWorldPosition(new Vector3()));
for (const side of [1, -1]) {
  const hip = scene.getObjectByName(`leg-${side === 1 ? "left" : "right"}`);
  const knee = scene.getObjectByName(`lutut-${side}`);
  const foot = scene.getObjectByName(`kasut-${side}`);
  if (!hip || !knee || !foot) throw new Error(`Tulang leg/lutut/kasut ${side} tidak ditemui`);
  const thigh = d(hip, knee);
  const shin = d(knee, foot);
  console.log(
    `${String(path).split(/[\\/]/).pop()} side=${side}: pinggul→lutut ${thigh.toFixed(4)} m, lutut→kasut ${shin.toFixed(4)} m, jangkauan (u+l) ${(thigh + shin).toFixed(4)} m, |u−l| ${Math.abs(thigh - shin).toFixed(4)} m`,
  );
}
console.log(`tinggi idle GLB ${idleHeight.toFixed(4)} m, skala ke 1.45 m = ${scale.toFixed(4)}`);
