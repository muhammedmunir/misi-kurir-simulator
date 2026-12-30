import { readFileSync } from "node:fs";
import * as THREE from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { type GLTF, GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { expect, it } from "vitest";

const muat = (jantina: string) =>
  new Promise<GLTF>((ya, tidak) => {
    const fail = Uint8Array.from(readFileSync(`public/aset/orang/gerak-${jantina}.glb`));
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(fail.buffer, "", ya, tidak);
  });

it.each(["l", "p"])("lutut hanya melipat ke belakang dalam semua klip, termasuk semasa terbaring: %s", async (j) => {
  const { animations } = await muat(j);
  const lipat = new THREE.Vector3();
  const q = new THREE.Quaternion();
  let diperiksa = 0;
  for (const klip of animations)
    for (const trek of klip.tracks) {
      if (!/^knee-?1\.quaternion$/.test(trek.name)) continue;
      for (let i = 0; i < trek.values.length; i += 4) {
        // Betis dalam rangka paha: hadapan paha ialah +z, jadi betis yang melipat betul menuju ke −z.
        lipat.set(0, -1, 0).applyQuaternion(q.fromArray(trek.values, i));
        expect(lipat.z, `${klip.name} ${trek.name} kunci ${i / 4}`).toBeLessThan(0.12);
        diperiksa++;
      }
    }
  expect(diperiksa).toBeGreaterThan(100);
});
