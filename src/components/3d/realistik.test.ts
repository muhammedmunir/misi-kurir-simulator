import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { expect, it } from "vitest";
import { CHARACTER_SETS } from "./character-style";
import { bindParcelRig } from "./parcel-pose";

const set = CHARACTER_SETS.realistik;

async function load(url: string) {
  const data = readFileSync(`public${url}`);
  expect(data.length).toBeLessThanOrEqual(600000);
  return new GLTFLoader().parseAsync(Uint8Array.from(data).buffer, "");
}

for (const url of [...Object.values(set.urls), "/models/realistik/courier-f.glb"]) {
  it(`${url} mempunyai satu mesh, rangka dan lapan klip`, async () => {
    const { scene, animations } = await load(url);
    const meshes = scene.getObjectsByProperty("isMesh", true) as T.SkinnedMesh[];
    expect(meshes).toHaveLength(1);
    expect(meshes[0].geometry.index?.count / 3).toBeLessThanOrEqual(8000);
    expect(Array.isArray(meshes[0].material)).toBe(false);
    for (const name of Object.values(set.bones)) expect(scene.getObjectByName(name)).toBeInstanceOf(T.Bone);
    expect(animations.map((a) => a.name).sort()).toEqual(Object.values(set.clips).sort());
    const rig = bindParcelRig(scene, "realistik");
    const out = new T.Matrix4();
    for (const pose of ["carry", "take"] as const) {
      expect(rig?.update(scene, out, "box", pose)).toBe(true);
      for (const [side, name] of [
        [1, set.bones.leftHand],
        [-1, set.bones.rightHand],
      ] as const) {
        const target = new T.Vector3(side * 0.21, 0, -set.parcel.palmZ).applyMatrix4(out);
        expect(scene.getObjectByName(name)?.getWorldPosition(new T.Vector3()).distanceTo(target)).toBeLessThan(0.01);
      }
      rig?.reset();
    }
  });
}
