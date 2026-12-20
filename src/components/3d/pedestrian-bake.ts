import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { dressCourier } from "./courier-look-mesh";

type BakedClip = { start: number; frames: number; duration: number };

export type PedestrianBake = {
  vertexCount: number;
  positions: Float32Array;
  clips: Record<"idle" | "walk", BakedClip>;
};

const CLIP_ORDER = ["idle", "walk"] as const;
const FRAME_COUNTS = { idle: 8, walk: 12 } as const;
const TARGET_HEIGHT = 1.45;

/** Bucu yang masih dirujuk oleh indeks, dalam susunan indeks. */
function referencedVertices(mesh: THREE.Mesh): number[] {
  const index = mesh.geometry.index;
  if (!index) return Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => i);
  return [...new Set(Array.from(index.array))];
}

function isFemaleModel(scene: THREE.Object3D, root: THREE.Object3D): boolean {
  return scene.getObjectByName("character-female-a") !== undefined || root.name === "character-female-a";
}

/**
 * Bakar animasi `idle` dan `walk` watak menjadi kuplet kedudukan bucu
 * (xyz setiap bucu, bingkai demi bingkai) dalam meter, kaki di y = 0, hadapan
 * +z. Bingkai terakhir setiap klip ialah satu langkah sebelum bingkai pertama.
 */
export function bakePedestrian(
  scene: THREE.Object3D,
  animations: THREE.AnimationClip[],
  height = TARGET_HEIGHT,
  seated = false,
): PedestrianBake {
  const root = clone(scene);
  if (isFemaleModel(scene, root)) dressCourier(root, { model: "perempuan", color: "hijau" });
  root.updateMatrixWorld(true);

  const meshes: THREE.Mesh[] = [];
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh) meshes.push(mesh);
  });
  const vertexLists = meshes.map(referencedVertices);
  const vertexCount = vertexLists.reduce((sum, list) => sum + list.length, 0);

  const mixer = new THREE.AnimationMixer(root);
  const positions: number[] = [];
  const clips = {} as Record<"idle" | "walk", BakedClip>;
  const point = new THREE.Vector3();
  let start = 0;

  for (const name of CLIP_ORDER) {
    const clip = animations.find((animation) => animation.name === name);
    if (!clip) throw new Error(`Klip ${name} tiada`);
    mixer.stopAllAction();
    mixer.clipAction(clip).play();
    const frames = FRAME_COUNTS[name];
    clips[name] = { start, frames, duration: clip.duration };
    for (let frame = 0; frame < frames; frame++) {
      mixer.setTime((clip.duration * frame) / frames);
      if (seated && name === "idle" && frame === frames - 1) {
        const pelvis = root.getObjectByName("pelvis");
        if (pelvis) pelvis.position.y = 0.56;
        for (const side of [-1, 1]) {
          for (const [joint, pitch] of [
            ["hip", -1.43],
            ["knee", 1.34],
            ["ankle", 0.15],
            ["shoulder", -0.45],
            ["elbow", -0.94],
          ] as const) {
            const bone = root.getObjectByName(joint + side);
            if (bone) bone.rotation.x = pitch;
          }
        }
      }
      root.updateMatrixWorld(true);
      for (let m = 0; m < meshes.length; m++) {
        const mesh = meshes[m];
        if (mesh instanceof THREE.SkinnedMesh) mesh.skeleton.update();
        for (const vertex of vertexLists[m]) {
          mesh.getVertexPosition(vertex, point).applyMatrix4(mesh.matrixWorld);
          positions.push(point.x, point.y, point.z);
        }
      }
    }
    start += frames;
  }

  let highest = Number.NEGATIVE_INFINITY;
  for (let i = 1; i < positions.length; i += 3) highest = Math.max(highest, positions[i]);
  const scale = height / highest;
  return {
    vertexCount,
    positions: Float32Array.from(positions, (value) => value * scale),
    clips,
  };
}
