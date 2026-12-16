import { assetUrl } from "@/lib/asset-url";
import { zoneById } from "@/lib/delivery-system";
import { liveTraffic } from "@/lib/npc-traffic";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { isRaining } from "@/world/daytime";
import {
  MAX_PEDESTRIANS,
  type Pedestrian,
  createPedestrians,
  pedestrianCount,
  stepPedestrians,
} from "@/world/pedestrians";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { getWorldState, playerState } from "./PlayerController";
import { CHARACTER_SETS } from "./character-style";
import { CLIP_GROUND_SPEED } from "./courier-anim";
import { SHIRT_ATLAS, dressCourier } from "./courier-look-mesh";
import { type PedestrianBake, bakePedestrian } from "./pedestrian-bake";
import { ROAD_LINES, WORLD_RING } from "./road-tiles";

/** Senarai hidup yang dipaparkan; dibaca oleh trafik NPC dan `__mks.pedestrians()`. */
export const livePeds: { current: Pedestrian[] } = { current: [] };

const URLS = [CHARACTER_SETS.mini.urls.receiverF, CHARACTER_SETS.mini.urls.receiverM] as const;
const TEXTURE_WIDTH = 1024;
const MAX_FRAME_DT = 0.1;
const AVOID_RADIUS = 8;
const SIDEWALK_Y = 0.12;
const CURB_EDGE = 4.8;
const WALK_LINE = 5.2;
const SHADOW_LIFT = 0.015;
const BLEND_SECONDS = 0.2;
const WALKING_SPEED = CLIP_GROUND_SPEED.walk;
const MAX_FADE_SCALE = 1e-4;
const LOOK_MODEL_COUNT = 2;
const MODEL_KEYS = ["receiverF", "receiverM"] as const;

const ROAD_LINES_ALL: readonly number[] = [-WORLD_RING, ...ROAD_LINES, WORLD_RING];

/** Model rujukan baju selepas `dressCourier(hijau)`: sel atlas hijau (9:2). */
const SHIRT_BASE_CELL = SHIRT_ATLAS.hijau;
const LOOK_COLOURS = [SHIRT_ATLAS.biru, SHIRT_ATLAS.hijau, SHIRT_ATLAS.merah] as const;
/** Anjakan UV bagi setiap warna baju dari sel hijau: [Δu, Δv]. */
const SHIRT_SHIFTS = LOOK_COLOURS.map(([x, y]): readonly [number, number] => [
  (x - SHIRT_BASE_CELL[0]) / 16,
  (y - SHIRT_BASE_CELL[1]) / 4,
]);

type BuiltModel = {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  texture: THREE.DataTexture;
  pose: THREE.InstancedBufferAttribute;
  mix: THREE.InstancedBufferAttribute;
  shift: THREE.InstancedBufferAttribute;
  clips: PedestrianBake["clips"];
};

type GltfLike = { scene: THREE.Object3D; animations: THREE.AnimationClip[] };

function vertexHead(vertexCount: number): string {
  return `uniform highp sampler2D uPedestrianTex;
attribute vec4 aPose;
attribute vec4 aMix;
attribute vec2 aShirtShift;
attribute float aShirt;
vec3 pedestrianTexel(int frame, int channel) {
  int index = (frame * ${vertexCount} + gl_VertexID) * 2 + channel;
  return texelFetch(uPedestrianTex, ivec2(index % ${TEXTURE_WIDTH}, index / ${TEXTURE_WIDTH}), 0).xyz;
}`;
}

const NORMAL_CHUNK = `vec3 normalIdle = mix(pedestrianTexel(int(aPose.x), 1), pedestrianTexel(int(aPose.y), 1), aMix.x);
vec3 normalWalk = mix(pedestrianTexel(int(aPose.z), 1), pedestrianTexel(int(aPose.w), 1), aMix.y);
vec3 objectNormal = normalize(mix(normalIdle, normalWalk, aMix.z));`;

const POSITION_CHUNK = `vec3 positionIdle = mix(pedestrianTexel(int(aPose.x), 0), pedestrianTexel(int(aPose.y), 0), aMix.x);
vec3 positionWalk = mix(pedestrianTexel(int(aPose.z), 0), pedestrianTexel(int(aPose.w), 0), aMix.y);
vec3 transformed = mix(positionIdle, positionWalk, aMix.z);`;

const UV_CHUNK = `#include <uv_vertex>
#ifdef USE_MAP
  vMapUv += aShirtShift * aShirt;
#endif`;

type MergedVertices = {
  uv: number[];
  indices: number[];
  shirt: number[];
  vertexCount: number;
};

/** Kumpul UV dan indeks setiap bucu yang dirujuk, dalam susunan yang sama dengan `bakePedestrian`. */
function mergeVertices(root: THREE.Object3D): MergedVertices {
  const meshes: THREE.Mesh[] = [];
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh) meshes.push(mesh);
  });
  const uv: number[] = [];
  const indices: number[] = [];
  const shirt: number[] = [];
  let base = 0;
  for (const mesh of meshes) {
    const geometry = mesh.geometry;
    const position = geometry.attributes.position;
    const uvAttr = geometry.attributes.uv;
    const sourceIndex = geometry.index
      ? Array.from(geometry.index.array)
      : Array.from({ length: position.count }, (_, i) => i);
    const unique = [...new Set(sourceIndex)];
    const remap = new Map<number, number>(unique.map((vertex, i) => [vertex, i]));
    for (const vertex of unique) {
      const u = uvAttr.getX(vertex);
      const v = uvAttr.getY(vertex);
      uv.push(u, v);
      const shirtCell = Math.floor(u * 16) === SHIRT_BASE_CELL[0] && Math.floor(v * 4) === SHIRT_BASE_CELL[1];
      shirt.push(shirtCell ? 1 : 0);
    }
    for (const vertex of sourceIndex) indices.push(base + (remap.get(vertex) ?? 0));
    base += unique.length;
  }
  return { uv, indices, shirt, vertexCount: base };
}

/** Normal setiap bingkai dikira daripada kedudukan bingkai itu dengan geometri berindeks kongsi. */
function bakeFrameNormals(positions: Float32Array, vertexCount: number, frameCount: number, indices: number[]) {
  const normals = new Float32Array(vertexCount * frameCount * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  for (let frame = 0; frame < frameCount; frame++) {
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(positions.slice(frame * vertexCount * 3, (frame + 1) * vertexCount * 3), 3),
    );
    geometry.deleteAttribute("normal");
    geometry.computeVertexNormals();
    normals.set(geometry.attributes.normal.array as Float32Array, frame * vertexCount * 3);
  }
  return { normals, geometry };
}

function isFemaleModel(scene: THREE.Object3D, root: THREE.Object3D): boolean {
  return scene.getObjectByName("character-female-a") !== undefined || root.name === "character-female-a";
}

function buildPedestrianModel(asset: GltfLike): BuiltModel {
  const baked = bakePedestrian(asset.scene, asset.animations);
  const uvRoot = clone(asset.scene);
  if (isFemaleModel(asset.scene, uvRoot)) dressCourier(uvRoot, { model: "perempuan", color: "hijau" });
  const merged = mergeVertices(uvRoot);
  const vertexCount = baked.vertexCount;
  if (merged.vertexCount !== vertexCount) {
    throw new Error(`Bucu tidak sepadan: ${merged.vertexCount} lwn ${vertexCount}`);
  }
  const frameCount = baked.clips.idle.frames + baked.clips.walk.frames;
  const { normals, geometry } = bakeFrameNormals(baked.positions, vertexCount, frameCount, merged.indices);
  geometry.deleteAttribute("normal");
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(merged.uv, 2));
  geometry.setAttribute("aShirt", new THREE.BufferAttribute(Float32Array.from(merged.shirt), 1));

  // Dua texel bagi setiap (bingkai, bucu): [0] kedudukan, [1] normal.
  const texels = vertexCount * frameCount * 2;
  const height = Math.max(1, Math.ceil(texels / TEXTURE_WIDTH));
  const pixels = new Float32Array(TEXTURE_WIDTH * height * 4);
  for (let i = 0; i < vertexCount * frameCount; i++) {
    pixels.set(baked.positions.subarray(i * 3, i * 3 + 3), i * 8);
    pixels.set(normals.subarray(i * 3, i * 3 + 3), i * 8 + 4);
  }
  const texture = new THREE.DataTexture(pixels, TEXTURE_WIDTH, height, THREE.RGBAFormat, THREE.FloatType);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;

  const pose = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEDESTRIANS * 4), 4);
  const mix = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEDESTRIANS * 4), 4);
  const shift = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEDESTRIANS * 2), 2);
  geometry.setAttribute("aPose", pose);
  geometry.setAttribute("aMix", mix);
  geometry.setAttribute("aShirtShift", shift);

  const body = uvRoot.getObjectByName("body-mesh") as THREE.Mesh | undefined;
  const sourceMaterial = (body?.material ?? (uvRoot as THREE.Mesh).material) as
    | THREE.MeshStandardMaterial
    | THREE.MeshStandardMaterial[];
  const template = Array.isArray(sourceMaterial) ? sourceMaterial[0] : sourceMaterial;
  const material = template.clone();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPedestrianTex = { value: texture };
    shader.vertexShader = `${vertexHead(vertexCount)}\n${shader.vertexShader}`
      .replace("#include <beginnormal_vertex>", NORMAL_CHUNK)
      .replace("#include <begin_vertex>", POSITION_CHUNK)
      .replace("#include <uv_vertex>", UV_CHUNK);
  };
  material.customProgramCacheKey = () => `pejalan-${vertexCount}-${TEXTURE_WIDTH}`;

  return { geometry, material, texture, pose, mix, shift, clips: baked.clips };
}

/** Jarak sisi terdekat ke mana-mana garis jalan: 5.2 m = kaki lima, ≤ 4.8 m = jalan. */
function lateralToRoad(x: number, z: number): number {
  let nearestX = Number.POSITIVE_INFINITY;
  let nearestZ = Number.POSITIVE_INFINITY;
  for (const line of ROAD_LINES_ALL) {
    nearestX = Math.min(nearestX, Math.abs(x - line));
    nearestZ = Math.min(nearestZ, Math.abs(z - line));
  }
  return Math.min(nearestX, nearestZ);
}

/** Ketinggian kaki: 0.12 m di kaki lima, turun beransur ke aras jalan (0) semasa melintas. */
function groundHeight(x: number, z: number): number {
  const fraction = Math.max(0, Math.min(1, (lateralToRoad(x, z) - CURB_EDGE) / (WALK_LINE - CURB_EDGE)));
  return SIDEWALK_Y * fraction;
}

function wrap01(value: number): number {
  const whole = value - Math.floor(value);
  return whole < 0 ? whole + 1 : whole;
}

export function Pedestrians() {
  const assets = useGLTF(URLS.map(assetUrl));
  const models = useMemo(() => assets.map((asset) => buildPedestrianModel(asset)), [assets]);
  const blobGeometry = useMemo(() => new THREE.CircleGeometry(0.36, 12).rotateX(-Math.PI / 2), []);
  const blobMaterial = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#1a1c20", transparent: true, opacity: 0.28, depthWrite: false }),
    [],
  );
  const meshRefs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const blobRef = useRef<THREE.InstancedMesh | null>(null);
  const list = useRef<Pedestrian[] | null>(null);
  const lastPlayer = useRef({ x: 0, z: 0 });
  const stride = useRef(new Map<string, number>());
  const blend = useRef(new Map<string, number>());
  const clock = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(
    () => () => {
      for (const model of models) {
        model.geometry.dispose();
        model.material.dispose();
        model.texture.dispose();
      }
      blobGeometry.dispose();
      blobMaterial.dispose();
    },
    [models, blobGeometry, blobMaterial],
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, MAX_FRAME_DT);
    const position = playerState.getPosition();
    const game = useGameStateStore.getState();
    const count = pedestrianCount(game.worldMinutes, isRaining(game.settings.rainMode, game.worldMinutes));
    if (!list.current) {
      lastPlayer.current = { x: position.x, z: position.z };
      list.current = createPedestrians(MAX_PEDESTRIANS, position, Math.random);
    }
    const step = Math.max(dt, 1e-3);
    let vx = (position.x - lastPlayer.current.x) / step;
    let vz = (position.z - lastPlayer.current.z) / step;
    if (Math.abs(vx) > 40) vx = 0;
    if (Math.abs(vz) > 40) vz = 0;
    lastPlayer.current = { x: position.x, z: position.z };

    const delivery = useDeliveryStore.getState();
    const handover = delivery.handoverPreview?.handover ?? delivery.session.handover;
    const zone = handover ? zoneById(handover.zoneId) : undefined;
    const avoid = zone ? { x: zone.position.x, z: zone.position.z, r: AVOID_RADIUS } : null;
    const world = getWorldState();
    const parked = world.onFoot ? [{ x: world.motor.x, z: world.motor.z, r: 1 }] : undefined;

    const next = stepPedestrians(list.current, dt, {
      player: { x: position.x, z: position.z, vx, vz, onFoot: playerState.isOnFoot() },
      parked,
      cars: liveTraffic(),
      avoid,
      count,
      rng: Math.random,
    });
    list.current = next;
    livePeds.current = next;
    clock.current += dt;
    const elapsed = clock.current;
    const blendStep = BLEND_SECONDS > 0 ? dt / BLEND_SECONDS : 1;
    const slots = models.map(() => 0);

    for (let i = 0; i < next.length; i++) {
      const p = next[i];
      const modelIndex = p.look % LOOK_MODEL_COUNT;
      const model = models[modelIndex];
      const mesh = meshRefs.current[modelIndex];
      if (!model || !mesh) continue;
      const slot = slots[modelIndex];

      const travelled = (stride.current.get(p.id) ?? 0) + p.speed * dt;
      stride.current.set(p.id, travelled);
      const previousWeight = blend.current.get(p.id) ?? 0;
      const targetWeight = p.speed > 0.08 ? 1 : 0;
      const weight = previousWeight + Math.max(-blendStep, Math.min(blendStep, targetWeight - previousWeight));
      blend.current.set(p.id, weight);

      const { idle, walk } = model.clips;
      const walkPhase = wrap01(travelled / (WALKING_SPEED * walk.duration));
      const walkPos = walkPhase * walk.frames;
      const walkFrame = Math.floor(walkPos) % walk.frames;
      const walkMix = walkPos - Math.floor(walkPos);
      const idlePhase = wrap01(elapsed / idle.duration + i * 0.3);
      const idlePos = idlePhase * idle.frames;
      const idleFrame = Math.floor(idlePos) % idle.frames;
      const idleMix = idlePos - Math.floor(idlePos);

      model.pose.setXYZW(
        slot,
        idle.start + idleFrame,
        idle.start + ((idleFrame + 1) % idle.frames),
        walk.start + walkFrame,
        walk.start + ((walkFrame + 1) % walk.frames),
      );
      model.mix.setXYZW(slot, idleMix, walkMix, weight, 0);
      const shirtShift = SHIRT_SHIFTS[Math.floor(p.look / LOOK_MODEL_COUNT) % SHIRT_SHIFTS.length];
      model.shift.setXY(slot, shirtShift[0], shirtShift[1]);

      const ground = groundHeight(p.x, p.z);
      const scale = Math.max(p.fade, MAX_FADE_SCALE);
      dummy.position.set(p.x, ground, p.z);
      dummy.rotation.set(0, p.heading, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(slot, dummy.matrix);
      slots[modelIndex] = slot + 1;

      if (blobRef.current) {
        dummy.position.set(p.x, ground + SHADOW_LIFT, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        blobRef.current.setMatrixAt(i, dummy.matrix);
      }
    }

    for (let k = 0; k < models.length; k++) {
      const mesh = meshRefs.current[k];
      if (!mesh) continue;
      mesh.count = slots[k];
      mesh.instanceMatrix.needsUpdate = true;
      models[k].pose.needsUpdate = true;
      models[k].mix.needsUpdate = true;
      models[k].shift.needsUpdate = true;
    }
    if (blobRef.current) {
      blobRef.current.count = next.length;
      blobRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group name="pejalan-kaki" userData={{ noShadow: true, noCastShadow: true }}>
      {models.map((model, index) => (
        <instancedMesh
          key={MODEL_KEYS[index]}
          ref={(mesh) => {
            meshRefs.current[index] = mesh;
          }}
          args={[model.geometry, model.material, MAX_PEDESTRIANS]}
          frustumCulled={false}
          castShadow={false}
          userData={{ noShadow: true }}
        />
      ))}
      <instancedMesh
        ref={blobRef}
        args={[blobGeometry, blobMaterial, MAX_PEDESTRIANS]}
        frustumCulled={false}
        castShadow={false}
        userData={{ noShadow: true }}
      />
    </group>
  );
}
