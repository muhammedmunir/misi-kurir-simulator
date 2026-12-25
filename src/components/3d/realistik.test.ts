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

for (const url of [
  ...Object.values(set.urls),
  "/models/realistik/courier-f.glb",
  "/models/realistik/dock-worker.glb",
]) {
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
    const { positions, vertexCount, clips } = bakePedestrian(scene, animations, height, true);
    expect(positions.every(Number.isFinite)).toBe(true);
    const stride = 3 * vertexCount;
    // Kotak sahaja tidak mengesan segi tiga terlipat di dalam badan.
    const triangle = new T.Triangle();
    let area = 0;
    let head = 0;
    for (let j = 0; j < index.count; j += 3) {
      const surface = triangle
        .setFromAttributeAndIndices(
          attributes.position as T.BufferAttribute,
          index.getX(j),
          index.getX(j + 1),
          index.getX(j + 2),
        )
        .getArea();
      area += surface;
      if (attributes.position.getY(index.getX(j)) > 1.5) head += surface;
    }
    expect(head).toBeGreaterThan(0.3);
    expect(area).toBeGreaterThan(2.6);
    for (let f = 0; f < clips.idle.frames + clips.walk.frames; f++) {
      const box = new T.Box3().setFromArray(positions.subarray(f * stride, (f + 1) * stride));
      expect(
        new T.Box3(new T.Vector3(-0.45, -0.09, -0.6), new T.Vector3(0.45, height + 0.001, 0.65)).containsBox(box),
        JSON.stringify(box),
      ).toBe(true);
    }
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

for (const model of ["courier", "courier-f"]) {
  it(`tapak ${model} bergerak paling jauh 2 cm semasa sokongan`, async () => {
    const { scene, animations } = await load(`/models/realistik/${model}.glb`);
    const mixer = new T.AnimationMixer(scene);
    mixer.clipAction(animations[0]).play();
    mixer.update(0);
    const box = new T.Box3().setFromObject(scene, true);
    scene.scale.multiplyScalar(1.75 / (box.max.y - box.min.y));
    for (const clip of animations.filter((c) => ["walk", "carryWalk", "run"].includes(c.name))) {
      mixer.stopAllAction();
      mixer.clipAction(clip).play();
      const run = clip.name === "run";
      for (const side of [1, -1]) {
        const ankle = scene.getObjectByName(`ankle${side}`);
        if (!ankle) throw Error("Tiada buku lali");
        for (const [start, end, z] of [
          // Tumit pelari terangkat pada pertengahan pijakan, lebih awal daripada orang berjalan.
          [0, run ? 0.47 : 0.65, -0.076],
          [0.22, 1, 0.198],
        ]) {
          const bounds = new T.Box3();
          for (let i = 0; i <= 80; i++) {
            const t = (start + ((end - start) * i) / 80) * (run ? 0.32 : 0.56) * clip.duration;
            mixer.setTime(t + (side === 1 ? 0 : clip.duration / 2));
            const point = ankle.localToWorld(new T.Vector3(0, -0.096, z));
            point.z += t * (run ? 3.8 : 1.46);
            bounds.expandByPoint(point);
          }
          expect(bounds.getSize(new T.Vector3()).length(), clip.name).toBeLessThanOrEqual(0.02);
        }
      }
    }
  });
}

for (const url of [set.urls.receiverF, set.urls.receiverM]) {
  it(`semua bucu penerima ${url} kekal dalam jangkauan badan bagi setiap pose`, async () => {
    const { scene, animations } = await load(url);
    const mesh = scene.getObjectByName("body-mesh") as T.SkinnedMesh;
    const mixer = new T.AnimationMixer(scene);
    const point = new T.Vector3();
    const bounds = new T.Box3(new T.Vector3(-1, -0.2, -1), new T.Vector3(1, 2, 1));
    for (const clip of animations) {
      mixer.stopAllAction();
      mixer.clipAction(clip).setLoop(T.LoopOnce, 1).play().clampWhenFinished = true;
      for (const time of clip.tracks[0].times) {
        mixer.setTime(time);
        scene.updateMatrixWorld(true);
        mesh.skeleton.update();
        const box = new T.Box3();
        for (let i = 0; i < mesh.geometry.attributes.position.count; i++)
          box.expandByPoint(mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld));
        expect(bounds.containsBox(box), `${clip.name} ${time} ${JSON.stringify(box)}`).toBe(true);
      }
    }
  });
}
