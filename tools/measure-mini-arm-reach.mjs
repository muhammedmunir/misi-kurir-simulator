// Ukuran jangkauan lengan rig Mini (Pelan 041d): panjang骨 bahu→siku→tangan
// pada skala 1.45 m. Corak sama dengan measure-mini-leg-reach.mjs.
//   node tools/measure-mini-arm-reach.mjs [path-glb]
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
const scale = 1.45 / (box.max.y - box.min.y);
scene.scale.multiplyScalar(scale);
scene.position.y = -box.min.y * scale;
buildMiniCourierRig(scene);
scene.updateMatrixWorld(true);

const d = (a, b) => a.getWorldPosition(new Vector3()).distanceTo(b.getWorldPosition(new Vector3()));
for (const side of [1, -1]) {
  const arm = scene.getObjectByName(`arm-${side === 1 ? "left" : "right"}`);
  const elbow = scene.getObjectByName(`siku-${side}`);
  const hand = scene.getObjectByName(`tangan-${side}`);
  if (!arm || !elbow || !hand) throw new Error(`Tulang arm/siku/tangan ${side} tidak ditemui`);
  console.log(
    `side=${side}: bahu→siku ${d(arm, elbow).toFixed(4)} m, siku→tangan ${d(elbow, hand).toFixed(4)} m, jangkauan (u+l) ${(d(arm, elbow) + d(elbow, hand)).toFixed(4)} m`,
  );
}
