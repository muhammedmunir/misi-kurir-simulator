import { assetUrl } from "@/lib/asset-url";
import { zoneById } from "@/lib/delivery-system";
import { liveTraffic } from "@/lib/npc-traffic";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { isRaining } from "@/world/daytime";
import {
  LOOK_COUNT,
  MAX_PEDESTRIANS,
  type Pedestrian,
  createPedestrians,
  pedestrianCount,
  stepPedestrians,
} from "@/world/pedestrians";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { getWorldState, playerState } from "./PlayerController";
import { CHARACTER_SETS } from "./character-style";
import { streetProps } from "./city-blocks";
import { CLIP_GROUND_SPEED } from "./courier-anim";
import { dressCourier } from "./courier-look-mesh";
import { type PedestrianBake, bakePedestrian } from "./pedestrian-bake";
import { groundHeight } from "./pedestrian-ground";
import { SHIRT_BASE_CELL, pedestrianLook } from "./pedestrian-look";

/** Senarai hidup yang dipaparkan; dibaca oleh trafik NPC dan `__mks.pedestrians()`. */
export const livePeds: { current: Pedestrian[] } = { current: [] };

const URLS = [CHARACTER_SETS.mini.urls.receiverF, CHARACTER_SETS.mini.urls.receiverM] as const;
const REALISTIC_URLS = Array.from({ length: LOOK_COUNT }, (_, i) => `/models/realistik/ped-${i}.glb`);
const TEXTURE_WIDTH = 1024;
const MAX_FRAME_DT = 0.1;
const AVOID_RADIUS = 8;
const SHADOW_LIFT = 0.015;
const BLEND_SECONDS = 0.2;
const WALKING_SPEED = CLIP_GROUND_SPEED.walk;
const benches = streetProps().filter((p) => p.model.endsWith("/road-sign-street"));
const MODEL_KEYS = ["receiverF", "receiverM"] as const;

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

function vertexHead(vertexCount: number, corners = 0): string {
  return `uniform highp sampler2D uPedestrianTex;
varying float vFade;
attribute vec4 aPose;
attribute vec4 aMix;
attribute vec2 aShirtShift;
attribute float aShirt;
${
  corners
    ? `vec4 pedestrianCorner;
vec4 readCorner(){
 int i=int(aShirtShift.x)*${corners}+gl_VertexID;
 return texelFetch(uPedestrianTex,ivec2(i % ${TEXTURE_WIDTH},i / ${TEXTURE_WIDTH}),0);
}`
    : ""
}
vec3 pedestrianTexel(int frame, int channel) {
  int index = ${corners ? "int(pedestrianCorner.w) + frame * 2" : `(frame * ${vertexCount} + gl_VertexID) * 2`} + channel;
  return texelFetch(uPedestrianTex, ivec2(index % ${TEXTURE_WIDTH}, index / ${TEXTURE_WIDTH}), 0).xyz;
}`;
}

const NORMAL_CHUNK = `vec3 normalIdle = mix(pedestrianTexel(int(aPose.x), 1), pedestrianTexel(int(aPose.y), 1), aMix.x);
vec3 normalWalk = mix(pedestrianTexel(int(aPose.z), 1), pedestrianTexel(int(aPose.w), 1), aMix.y);
vec3 objectNormal = normalize(mix(normalIdle, normalWalk, aMix.z));`;

const POSITION_CHUNK = `vec3 positionIdle = mix(pedestrianTexel(int(aPose.x), 0), pedestrianTexel(int(aPose.y), 0), aMix.x);
vec3 positionWalk = mix(pedestrianTexel(int(aPose.z), 0), pedestrianTexel(int(aPose.w), 0), aMix.y);
vec3 transformed = mix(positionIdle, positionWalk, aMix.z);
float glance=aShirtShift.y*smoothstep(1.32,1.53,transformed.y);
#ifdef USE_COLOR
transformed.xz=mat2(cos(glance),sin(glance),-sin(glance),cos(glance))*transformed.xz;
#endif`;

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

  const body = uvRoot.getObjectByName("body-mesh") as THREE.Mesh | undefined;
  const sourceMaterial = (body?.material ?? (uvRoot as THREE.Mesh).material) as
    | THREE.MeshStandardMaterial
    | THREE.MeshStandardMaterial[];
  const template = Array.isArray(sourceMaterial) ? sourceMaterial[0] : sourceMaterial;
  const material = template.clone();
  return bindAnimation(geometry, material, texture, baked.clips, vertexCount);
}

// Setiap LOD mempunyai indeks tersendiri. Peta di awal tekstur menyimpan
// warna dan alamat bingkai pertama bagi setiap penjuru segi tiga, supaya
// enam bentuk boleh berkongsi satu InstancedMesh.
function buildRealisticCrowd(assets: GltfLike[]): BuiltModel {
  const variants = assets.map(({ scene, animations }, i) => {
    const mesh = scene.getObjectByName("body-mesh") as THREE.SkinnedMesh;
    const baked = bakePedestrian(scene, animations, i % 2 ? 1.66 : 1.75, true);
    if (!mesh.geometry.index) throw Error("Indeks LOD tiada");
    const source = Array.from(mesh.geometry.index.array);
    const vertices = [...new Set(source)];
    const lookup = new Map(vertices.map((v, k) => [v, k]));
    const indices = source.map((v) => lookup.get(v) ?? 0);
    return { baked, indices, vertices, colors: mesh.geometry.attributes.color };
  });
  const clips = variants[0].baked.clips;
  const frames = clips.idle.frames + clips.walk.frames;
  const corners = Math.max(...variants.map((v) => v.indices.length));
  const header = corners * variants.length;
  const texels = header + variants.reduce((sum, v) => sum + v.baked.vertexCount * frames * 2, 0);
  const height = Math.ceil(texels / TEXTURE_WIDTH);
  const pixels = new Float32Array(TEXTURE_WIDTH * height * 4);
  let base = header;
  for (const [look, { baked, indices, vertices, colors }] of variants.entries()) {
    const { positions, vertexCount } = baked;
    const { normals, geometry } = bakeFrameNormals(positions, vertexCount, frames, indices);
    geometry.dispose();
    for (let i = 0; i < corners; i++) {
      // Lebihan segi tiga diisi dengan satu titik yang sama.
      const index = indices[i] ?? 0;
      const v = vertices[index];
      const offset = (look * corners + i) * 4;
      pixels[offset] = colors.getX(v);
      pixels[offset + 1] = colors.getY(v);
      pixels[offset + 2] = colors.getZ(v);
      pixels[offset + 3] = base + index * frames * 2;
    }
    for (let v = 0; v < vertexCount; v++) {
      for (let frame = 0; frame < frames; frame++) {
        const from = (frame * vertexCount + v) * 3;
        const to = (base + (v * frames + frame) * 2) * 4;
        for (let axis = 0; axis < 3; axis++) {
          pixels[to + axis] = positions[from + axis];
          pixels[to + 4 + axis] = normals[from + axis];
        }
      }
    }
    base += vertexCount * frames * 2;
  }
  const texture = new THREE.DataTexture(pixels, TEXTURE_WIDTH, height, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(corners * 3), 3));
  const material = new THREE.MeshStandardMaterial({ roughness: 0.84, metalness: 0.04, vertexColors: true });
  return bindAnimation(geometry, material, texture, clips, 0, corners);
}

function bindAnimation(
  geometry: THREE.BufferGeometry,
  material: THREE.MeshStandardMaterial,
  texture: THREE.DataTexture,
  clips: PedestrianBake["clips"],
  vertexCount: number,
  corners = 0,
): BuiltModel {
  const pose = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEDESTRIANS * 4), 4);
  const mix = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEDESTRIANS * 4), 4);
  const shift = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PEDESTRIANS * 2), 2);
  geometry.setAttribute("aPose", pose);
  geometry.setAttribute("aMix", mix);
  geometry.setAttribute("aShirtShift", shift);

  material.onBeforeCompile = (shader) => {
    if (corners)
      shader.vertexShader = shader.vertexShader.replace(
        "#include <color_vertex>",
        "pedestrianCorner=readCorner(); vColor=pedestrianCorner.rgb;",
      );
    shader.fragmentShader = `varying float vFade;\n${shader.fragmentShader.replace(
      "#include <clipping_planes_fragment>",
      `#include <clipping_planes_fragment>
    if (vFade < 1. && fract(dot(floor(gl_FragCoord.xy),vec2(.754877,.56984)))>=vFade) discard;`,
    )}`;
    shader.uniforms.uPedestrianTex = { value: texture };
    shader.vertexShader = `${vertexHead(vertexCount, corners)}\n${shader.vertexShader}`
      .replace(
        "void main() {",
        `void main() {
        vFade=aMix.w; if (aMix.w <= 0.) {
          gl_Position = vec4(2., 2., 2., 1.);
          return;
        }`,
      )
      .replace("#include <beginnormal_vertex>", NORMAL_CHUNK)
      .replace("#include <begin_vertex>", POSITION_CHUNK)
      .replace("#include <uv_vertex>", UV_CHUNK);
  };
  material.customProgramCacheKey = () => `pejalan-${corners}-${vertexCount}-${TEXTURE_WIDTH}`;

  return { geometry, material, texture, pose, mix, shift, clips };
}

function wrap01(value: number): number {
  const whole = value - Math.floor(value);
  return whole < 0 ? whole + 1 : whole;
}

export function Pedestrians({ realistic = false }: { realistic?: boolean }) {
  const urls = realistic ? REALISTIC_URLS : URLS;
  const assets = useGLTF(urls.map(assetUrl));
  const models = useMemo(
    () => (realistic ? [buildRealisticCrowd(assets)] : assets.map((asset) => buildPedestrianModel(asset))),
    [assets, realistic],
  );
  const blobGeometry = useMemo(() => new THREE.CircleGeometry(0.36, 12).rotateX(-Math.PI / 2), []);
  const blobMaterial = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#1a1c20", transparent: true, opacity: 0.28, depthWrite: false }),
    [],
  );
  const meshRefs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const groupRef = useRef<THREE.Group | null>(null);
  const blobRef = useRef<THREE.InstancedMesh | null>(null);
  const list = useRef<Pedestrian[] | null>(null);
  const lastPlayer = useRef({ x: 0, z: 0 });
  const paths = useRef(new Map<string, THREE.Vector3>());
  const stride = useRef(new Map<string, number>());
  const blend = useRef(new Map<string, number>());
  const clock = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Hayat senarai ikut komponen, bukan penjanaan semula bahan atau tekstur.
  // StrictMode boleh memasang semula kesan tanpa menjalankan useFrame dahulu.
  useLayoutEffect(() => {
    if (list.current) livePeds.current = list.current;
    return () => {
      if (livePeds.current === list.current) livePeds.current = [];
    };
  }, []);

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

  const view = useMemo(() => new THREE.Frustum(), []);
  const projection = useMemo(() => new THREE.Matrix4(), []);
  const bounds = useMemo(() => new THREE.Sphere(new THREE.Vector3(), 1.6), []);
  useFrame(({ camera }, delta) => {
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const dt = Math.min(delta, MAX_FRAME_DT);
    const position = playerState.getPosition();
    const game = useGameStateStore.getState();
    const count = pedestrianCount(game.worldMinutes, isRaining(game.settings.rainMode, game.worldMinutes));
    if (!list.current) {
      lastPlayer.current = { x: position.x, z: position.z };
      list.current = createPedestrians(MAX_PEDESTRIANS, position, Math.random);
    }
    const step = Math.max(delta, 1e-3);
    let vx = (position.x - lastPlayer.current.x) / step;
    let vz = (position.z - lastPlayer.current.z) / step;
    if (Math.abs(vx) > 40) vx = 0;
    if (Math.abs(vz) > 40) vz = 0;
    lastPlayer.current = { x: position.x, z: position.z };

    const delivery = useDeliveryStore.getState();
    const handover = delivery.handoverPreview?.handover ?? delivery.session.handover;
    const zone = handover ? zoneById(handover.zoneId) : undefined;
    // Serah terima ialah babak paling berat: kosongkan jalan supaya 3 draw call ini dilepaskan.
    const target = handover ? 0 : count;
    const avoid = zone ? { x: zone.position.x, z: zone.position.z, r: AVOID_RADIUS } : null;
    const world = getWorldState();
    const parked = world.onFoot ? [{ x: world.motor.x, z: world.motor.z, r: 1 }] : undefined;

    const next = stepPedestrians(list.current, dt, {
      player: { x: position.x, z: position.z, vx, vz, onFoot: playerState.isOnFoot() },
      parked,
      cars: liveTraffic(),
      avoid,
      count: target,
      rng: Math.random,
    });
    if (realistic) {
      // Isi bangku semasa kemunculan sahaja. Tiada orang berjalan dipindahkan di depan kamera.
      for (const p of next.slice(-2)) {
        if (p.seated || p.leaving || (p.fade > 0 && clock.current > 0)) continue;
        const bench = benches.find((b) => {
          const r = Math.hypot(position.x - b.x, position.z - b.z);
          return r > 7 && r < 56 && !next.some((q) => q !== p && Math.hypot(q.x - b.x, q.z - b.z) < 1.6);
        });
        if (bench)
          Object.assign(p, {
            x: bench.x + 0.47 * Math.cos(bench.rotY),
            z: bench.z - 0.47 * Math.sin(bench.rotY),
            seated: true,
            heading: bench.rotY,
            speed: 0,
            state: "berdiri",
          });
      }
    }
    list.current = next;
    livePeds.current = next;
    clock.current += dt;
    const elapsed = clock.current;
    const blendStep = BLEND_SECONDS > 0 ? dt / BLEND_SECONDS : 1;
    if (groupRef.current) groupRef.current.visible = next.some((p) => p.fade > 0);
    const slots = models.map(() => 0);

    for (let i = 0; i < next.length; i++) {
      const p = next[i];
      const look = pedestrianLook(p.look);
      const modelIndex = realistic ? 0 : look.modelIndex;
      const model = models[modelIndex];
      const mesh = meshRefs.current[modelIndex];
      if (!model || !mesh) continue;
      const slot = slots[modelIndex];

      const travelled = (stride.current.get(p.id) ?? p.phase ?? 0) + p.speed * dt;
      stride.current.set(p.id, travelled);
      const previousWeight = blend.current.get(p.id) ?? 0;
      const targetWeight = p.speed > 0.08 ? 1 : 0;
      const weight = previousWeight + Math.max(-blendStep, Math.min(blendStep, targetWeight - previousWeight));
      blend.current.set(p.id, weight);

      const { idle, walk } = model.clips;
      const walkPhase = wrap01(travelled / (WALKING_SPEED * walk.duration * (0.991 + 0.018 * (p.phase ?? 0.5))));
      const walkPos = walkPhase * walk.frames;
      const walkFrame = Math.floor(walkPos) % walk.frames;
      const walkMix = walkPos - Math.floor(walkPos);
      const idlePhase = wrap01(elapsed / idle.duration + (p.phase ?? i * 0.3));
      const idleFrames = idle.frames - Number(realistic);
      const idlePos = p.seated ? idleFrames : idlePhase * idleFrames;
      const idleFrame = Math.floor(idlePos) % idle.frames;
      const idleMix = idlePos - Math.floor(idlePos);

      model.pose.setXYZW(
        slot,
        idle.start + idleFrame,
        idle.start + ((idleFrame + 1) % idleFrames),
        walk.start + walkFrame,
        walk.start + ((walkFrame + 1) % walk.frames),
      );
      // Kekalkan slot dan fasa gerak, langkau bacaan tekstur pose di luar kamera.
      const ground = groundHeight(p.x, p.z);
      bounds.center.set(p.x, ground + 0.9, p.z);
      model.mix.setXYZW(slot, idleMix, walkMix, weight, view.intersectsSphere(bounds) ? p.fade : 0);
      if (realistic)
        model.shift.setXY(
          slot,
          p.look,
          p.speed < 0.08 ? Math.sin(elapsed * (p.talking ? 4 : 1.6) + i) * (p.talking ? 0.18 : 0.49) : 0,
        );
      else model.shift.setXY(slot, look.shirtShift[0], look.shirtShift[1]);

      // Penapis kedudukan dan sudut menghasilkan lengkung pendek pada bucu.
      let path = paths.current.get(p.id);
      if (!path || p.fade === 0 || Math.hypot(path.x - p.x, path.z - p.z) > 1) {
        path = new THREE.Vector3(p.x, p.heading, p.z);
        paths.current.set(p.id, path);
      }
      const alpha = 1 - Math.exp(-dt * 8);
      const facing = p.talking ? (p.face ?? p.heading) : p.heading;
      path.x += (p.x - path.x) * alpha;
      path.z += (p.z - path.z) * alpha;
      path.y += Math.atan2(Math.sin(facing - path.y), Math.cos(facing - path.y)) * alpha;
      dummy.position.set(path.x, ground, path.z);
      dummy.rotation.set(0, path.y, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(slot, dummy.matrix);
      slots[modelIndex] = slot + 1;

      if (blobRef.current) {
        dummy.scale.setScalar(p.fade);
        dummy.position.set(path.x, ground + SHADOW_LIFT, path.z);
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
    <group ref={groupRef} name="pejalan-kaki" userData={{ noShadow: true, noCastShadow: true }}>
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
