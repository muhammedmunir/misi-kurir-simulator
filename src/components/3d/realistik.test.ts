import { readFileSync } from "node:fs";
import { LOOK_COUNT } from "@/world/pedestrians";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { expect, it } from "vitest";
import { CHARACTER_SETS } from "./character-style";
import { bindParcelRig } from "./parcel-pose";
import { bakePedestrian } from "./pedestrian-bake";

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
    expect(meshes[0].geometry.index?.count).toBeLessThanOrEqual(24000);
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

for (let i = 0; i < LOOK_COUNT; i++) {
  it(`LOD ${i} mempunyai indeks sah dan animasi berjalan di tanah`, async () => {
    const { scene, animations } = await load(`/models/realistik/ped-${i}.glb`);
    const mesh = scene.getObjectByName("body-mesh") as T.SkinnedMesh;
    const { index, attributes } = mesh.geometry;
    if (!index) throw Error("Indeks tiada");
    expect(index.count / 3).toBeLessThanOrEqual(3000);
    expect(Math.max(...index.array)).toBeLessThan(attributes.position.count);
    const height = i % 2 ? 1.66 : 1.75;
    const { positions, vertexCount, clips } = bakePedestrian(scene, animations, height);
    expect(positions.every(Number.isFinite)).toBe(true);
    const stride = 3 * vertexCount;
    const { start, frames } = clips.walk;
    let swing = 0;
    for (let frame = start; frame < start + frames; frame++) {
      let ground = Number.POSITIVE_INFINITY;
      for (let v = 0; v < stride; v += 3) {
        const offset = frame * stride + v;
        ground = Math.min(ground, positions[offset + 1]);
        swing = Math.max(swing, Math.abs(positions[offset + 2] - positions[start * stride + v + 2]));
      }
      expect(Math.abs(ground)).toBeLessThan(0.09);
    }
    expect(swing).toBeGreaterThan(0.2);
  });
}
