/**
 * Dev-only: mendedahkan kiraan draw call renderer (`window.__mks.renderInfo()`),
 * sampel kamera per frame (`window.__mks.cameraSamples()`) dan nisbah kadar
 * watak Mini (`window.__mks.rigProportions()`) kepada ujian.
 */
import { playerState } from "@/components/3d/PlayerController";
import { bicyclePedal, bicycleSetFor } from "@/components/3d/bicycle-motion";
import { CHARACTER_SETS, useCharacterSet } from "@/components/3d/character-style";
import { playerMutable } from "@/components/3d/player/state";
import { RIDER_STEER_PIVOT_Z } from "@/components/3d/rider-ik";
import { SCOOTER_GRIP } from "@/components/3d/scooter-layout";
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { Box3, Matrix4, Mesh, type Object3D, PerspectiveCamera, Raycaster, type Scene, Vector3 } from "three";

let activeScene: Scene | null = null;

/** Nisbah kadar badan satu watak: pinggul dan mercu diukur dari tapak kaki (m, ruang dunia). */
export type RigProportion = {
  name: string;
  hip: number;
  top: number;
  hand: number | null;
  riding: boolean;
};

/**
 * Kadar badan setiap watak Mini yang sedang dipaparkan (Pelan 041b C).
 *
 * `hip` ialah purata kedudukan tulang pinggul (`leg-left` / `leg-right` untuk
 * kurier Mini, `pelvis` untuk penerima Quaternius, `Hips` untuk Mixamo); `top`
 * ialah mercu kotak dunia watak diukur dari tapak kaki. Watak penunggang (anak
 * kepada kumpulan `rider`) dilabel `riding: true`.
 */
export function readRigProportions(): RigProportion[] {
  if (!activeScene) return [];
  const result: RigProportion[] = [];
  const feet = new Vector3();
  const hip = new Vector3();
  const box = new Box3();
  // Kesan: watak boleh bersarang (sample di bawah instance, instance di bawah
  // `player`/`rider`), jadi kumpul semua group `character-*` melalui traverse.
  const characters: Object3D[] = [];
  activeScene.traverse((o) => {
    if (o.name.startsWith("character-")) characters.push(o);
  });
  // Group `character-*` yang bersarang di bawah watak lain ialah tulang/bone
  // GLB yang dinamakan sama, bukan watak kedua — ambil yang terluar sahaja.
  const outer = characters.filter((c) => {
    for (let p: Object3D | null = c.parent; p; p = p.parent) {
      if (p.name.startsWith("character-")) return false;
    }
    return true;
  });
  for (const character of outer) {
    // Hanya watak yang benar-benar dipaparkan: sample clone tidak ada mesh
    // (kosong), watak tersembunyi (contoh: penerima yang tidak dimuat) dikecualikan.
    let meshCount = 0;
    let visible = true;
    character.traverse((o) => {
      if (o instanceof Mesh) meshCount += 1;
    });
    if (!meshCount) continue;
    for (let p: Object3D | null = character; p; p = p.parent) {
      if (!p.visible) {
        visible = false;
        break;
      }
    }
    if (!visible) continue;
    const name = character.name.slice("character-".length);
    const hips: Object3D[] = [];
    const footBones: Object3D[] = [];
    character.traverse((o) => {
      if (o.type !== "Bone") return;
      if (["leg-left", "leg-right", "pelvis", "Hips"].includes(o.name)) hips.push(o);
      // Tapak: kasut Mini (`kasut-±1`), kaki Quaternius (`foot_l/r`), Mixamo (`LeftFoot`).
      if (/^(?:kasut|lutut|calf|Leg|foot)/i.test(o.name) || /foot/i.test(o.name)) footBones.push(o);
    });
    if (!hips.length) continue;
    // Tapak kaki: titik terendah tulang kaki (kasut) dalam ruang dunia.
    box.setFromObject(character, true);
    let footY = Number.POSITIVE_INFINITY;
    for (const bone of footBones) footY = Math.min(footY, bone.getWorldPosition(feet).y);
    if (!Number.isFinite(footY)) continue;
    hip.set(0, 0, 0);
    for (const bone of hips) hip.add(bone.getWorldPosition(new Vector3()));
    hip.divideScalar(hips.length);
    let riding = false;
    for (let p: Object3D | null = character; p; p = p.parent) {
      if (p.name === "rider") {
        riding = true;
        break;
      }
    }
    const left = character.getObjectByName("tangan-1");
    const right = character.getObjectByName("tangan--1");
    const hand = left && right ? (left.getWorldPosition(feet).y + right.getWorldPosition(feet).y) / 2 - footY : null;
    result.push({ name, hip: hip.y - footY, top: box.max.y - footY, hand, riding });
  }
  return result;
}

/**
 * Jarak tapak kaki kurier ke pedal basikal (Pelan 041d, e2e skala-mini).
 *
 * `left`/`right`: jarak dunia (m) dari tulang `kasut-1` / `kasut--1` ke titik
 * pedal basikal sebelah yang sama (`bicycle-pedal-left` / `bicycle-pedal-right`);
 * `crank`: sudut engkol semasa (rad). `null` jika kurier tidak menunggang basikal
 * Mini (bukan babak basikal, watak lain, atau peralihan masih berjalan).
 */
export function readPedalGap(): { left: number; right: number; crank: number } | null {
  if (!activeScene) return null;
  if (useCharacterSet.getState().id !== "mini") return null;
  const motor = activeScene.getObjectByName("motor");
  const rider = motor?.getObjectByName("rider");
  const crankGroup = motor?.getObjectByName("bicycle-crank");
  const footLeft = rider?.getObjectByName("kasut-1");
  const footRight = rider?.getObjectByName("kasut--1");
  if (!rider?.visible || !crankGroup?.visible || !footLeft || !footRight) return null;
  if (playerState.isOnFoot() || playerState.motorTransition()) return null;
  const set = bicycleSetFor(true);
  const crank = playerMutable.bicycleCrank;
  // Kedudukan pedal dalam ruang kumpulan `bicycle-crank` ialah titik STATIK
  // (crank = 0): kumpulan itu sendiri sudah diputar `rotation.x = crank` oleh
  // `stepPlayerFrame`, jadi `localToWorld` melakukan putaran sekali sahaja.
  // Menghantar sudut semasa ke `bicyclePedal` DAN memutar melalui kumpulan akan
  // mengukur pedal pada sudut 2c — gap palsu (0.10 m walaupun kaki di pedal).
  const pedal = (side: number) => {
    const p = bicyclePedal(side, 0, set);
    return crankGroup.localToWorld(new Vector3(p.x, p.y - set.crank.y, p.z - set.crank.z));
  };
  return {
    left: pedal(1).distanceTo(footLeft.getWorldPosition(new Vector3())),
    right: pedal(-1).distanceTo(footRight.getWorldPosition(new Vector3())),
    crank,
  };
}

/** Jarak (m) badan penunggang dari kenderaannya; `null` jika tiada penunggang kelihatan. */
export function readRiderGap(): number | null {
  const motor = activeScene?.getObjectByName("motor");
  const rider = motor?.getObjectByName("rider");
  const bone = rider?.getObjectByProperty("type", "Bone");
  if (!motor || !rider?.visible || !bone) return null;
  return bone.getWorldPosition(new Vector3()).distanceTo(motor.getWorldPosition(new Vector3()));
}

export function readHandGap(): { left: number; right: number } | null {
  if (useCharacterSet.getState().id !== "mini" || playerState.isOnFoot() || playerState.motorTransition()) return null;
  const motor = activeScene?.getObjectByName("motor");
  const rider = motor?.getObjectByName("rider");
  const left = rider?.getObjectByName("tangan-1");
  const right = rider?.getObjectByName("tangan--1");
  if (!rider?.visible || !left || !right) return null;
  const bicycle = motor?.getObjectByName("bicycle-steering");
  const scooter = motor?.getObjectByName("scooter-steering");
  const steering = bicycle ?? scooter;
  if (!steering) return null;
  for (let p: Object3D | null = steering; p; p = p.parent) if (!p.visible) return null;
  const set = bicycleSetFor(true);
  const grip = bicycle ? set.grip : SCOOTER_GRIP;
  const pivot = bicycle ? set.front : RIDER_STEER_PIVOT_Z;
  const gap = (hand: Object3D, side: number) =>
    hand
      .getWorldPosition(new Vector3())
      .distanceTo(steering.localToWorld(new Vector3(side * grip.x, grip.y, grip.z - pivot)));
  return { left: gap(left, 1), right: gap(right, -1) };
}

export function readMiniParcelGrip() {
  const player = activeScene?.getObjectByName("player");
  const parcel = player?.getObjectByName("parcel-grip");
  if (!player?.parent?.visible || !parcel?.visible || !parcel.children[0]?.visible) return null;
  const gaps = [1, -1].map((side) => {
    const tip = player.getObjectByName(`tangan-${side}`);
    return (
      tip?.getWorldPosition(new Vector3()).distanceTo(parcel.localToWorld(new Vector3(side * 0.23, -0.11, -0.155))) ??
      Number.POSITIVE_INFINITY
    );
  });
  return { maxGap: Math.max(...gaps) };
}

export function readBulkGrip() {
  const player = activeScene?.getObjectByName("player");
  const parcel = player?.getObjectByName("parcel-grip");
  const bulk = parcel?.getObjectByName("bulk-carry");
  const box = bulk?.getObjectByName("bulk-box");
  const left = player?.getObjectByName("tangan-1");
  const right = player?.getObjectByName("tangan--1");
  const head = player?.getObjectsByProperty("type", "Bone").find((bone) => bone.name === "head");
  if (!player?.parent?.visible || !parcel?.visible || !bulk?.visible || !(box instanceof Mesh)) return null;
  if (!left || !right || !head) return null;

  if (!box.geometry.boundingBox) box.geometry.computeBoundingBox();
  const bounds = box.geometry.boundingBox;
  if (!bounds) return null;
  const scale = box.getWorldScale(new Vector3());
  const size = bounds.getSize(new Vector3()).multiply(scale);
  const center = bounds.getCenter(new Vector3());
  const gap = (hand: Object3D) => {
    const p = box.worldToLocal(hand.getWorldPosition(new Vector3())).sub(center).multiply(scale);
    const dx = Math.abs(p.x) - size.x / 2;
    const dy = Math.abs(p.y) - size.y / 2;
    const dz = Math.abs(p.z) - size.z / 2;
    // Di dalam kotak, muka terdekat ialah paksi dengan baki terkecil.
    if (Math.max(dx, dy, dz) <= 0) return -Math.max(dx, dy, dz);
    return Math.hypot(Math.max(0, dx), Math.max(0, dy), Math.max(0, dz));
  };
  const worldBounds = bounds.clone().applyMatrix4(box.matrixWorld);
  return {
    left: gap(left),
    right: gap(right),
    boxTop: worldBounds.max.y,
    boxBottom: worldBounds.min.y,
    headBottom: head.getWorldPosition(new Vector3()).y,
    size: size.toArray(),
  };
}

export function readCarryInfo() {
  const player = activeScene?.getObjectByName("player");
  const parcel = player?.getObjectByName("parcel-grip");
  if (!player || !parcel) return null;
  for (let p: Object3D | null = parcel; p; p = p.parent) if (!p.visible) return null;

  const bones = player.getObjectsByProperty("type", "Bone");
  const rig = CHARACTER_SETS[useCharacterSet.getState().id].bones;
  const bone = (name: string) => bones.find((o) => o.name.replace(/^mixamorig\d*:?/, "") === name);
  const left = bone(rig.leftHand);
  const right = bone(rig.rightHand);
  const feet = [bone(rig.leftFoot), bone(rig.rightFoot)];
  const hips = [bone(rig.leftUpLeg), bone(rig.rightUpLeg)];
  const shoulders = [bone(rig.leftArm), bone(rig.rightArm)];
  if (!left || !right || !feet[0] || !feet[1] || !hips[0] || !hips[1] || !shoulders[0] || !shoulders[1]) return null;

  const bounds = new Box3();
  const relative = new Matrix4();
  const visit = (object: Object3D) => {
    if (!object.visible) return;
    if (object instanceof Mesh) {
      if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
      const box = object.geometry.boundingBox;
      if (box) {
        relative.copy(player.matrixWorld).invert().multiply(object.matrixWorld);
        bounds.union(box.clone().applyMatrix4(relative));
      }
    }
    for (const child of object.children) visit(child);
  };
  visit(parcel);
  const groups = parcel.children.filter((o) => o.visible);
  if (!groups.length) return null;
  const kind = groups.some((o) => o.name === "bulk-carry")
    ? "bulk"
    : groups.some((o) => o.name === "parcel-sack")
      ? "sack"
      : groups.length === 1
        ? "box"
        : "stack";
  const local = (object: Object3D) => player.worldToLocal(object.getWorldPosition(new Vector3()));
  const foot = Math.min(local(feet[0]).y, local(feet[1]).y);
  const hip = local(hips[0]).add(local(hips[1])).multiplyScalar(0.5);
  const shoulder = (local(shoulders[0]).y + local(shoulders[1]).y) / 2;
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  const gap = (hand: Object3D) => {
    const p = local(hand);
    return Math.hypot(
      Math.max(bounds.min.x - p.x, p.x - bounds.max.x, 0),
      Math.max(bounds.min.y - p.y, p.y - bounds.max.y, 0),
      Math.max(bounds.min.z - p.z, p.z - bounds.max.z, 0),
    );
  };
  return {
    kind,
    size: { w: size.x, h: size.y, d: size.z },
    center: { y: center.y - foot, z: center.z - hip.z },
    hip: hip.y - foot,
    shoulder: shoulder - foot,
    handGap: { left: gap(left), right: gap(right) },
  };
}

export function readReceiverInfo(zoneId: string): { outfit: string } | null {
  const receiver = activeScene?.getObjectByName(`penerima-${zoneId}`);
  if (!receiver) return null;
  const prefix = "pakaian-";
  const clothing = receiver.children.find((o) => o.name.startsWith(prefix));
  return { outfit: clothing?.name.slice(prefix.length) ?? "biasa" };
}

type InfoSource = { info: { render: { calls: number; triangles: number } } };

let current: InfoSource | null = null;

export function registerRenderer(r: InfoSource | null): void {
  current = r;
}

/** Kamera pengesahan (rendering camera R3F) — dibaca API dev `cameraInfo()` (Pelan 041c). */
let activeCamera: Object3D | null = null;

/** Kedudukan dunia kamera aktif (Pelan 041c); `null` jika kamera belum tersedia. */
export function readCameraInfo() {
  if (!(activeCamera instanceof PerspectiveCamera)) return null;
  const { x, y, z } = activeCamera.getWorldPosition(new Vector3());
  return { x, y, z, fov: activeCamera.fov, aspect: activeCamera.aspect };
}

export function readCameraView(): { clear: boolean; blocker: string | null; distance: number } | null {
  if (!activeScene || !activeCamera) return null;
  const origin = activeCamera.getWorldPosition(new Vector3());
  const { x, y, z } = playerState.getCameraPosition();
  const direction = new Vector3(x, y + 1, z).sub(origin);
  const distance = direction.length();
  const meshes: Mesh[] = [];
  const visit = (object: Object3D) => {
    if (!object.visible || object.name === "player" || object.name === "motor") return;
    if (object instanceof Mesh) meshes.push(object);
    for (const child of object.children) visit(child);
  };
  visit(activeScene);
  const ray = new Raycaster(origin, direction.normalize(), 0, distance);
  ray.layers.mask = activeCamera.layers.mask;
  for (const hit of ray.intersectObjects(meshes, false)) {
    if (!(hit.object instanceof Mesh)) continue;
    const materials = hit.object.material;
    const material = Array.isArray(materials) ? materials[hit.face?.materialIndex ?? 0] : materials;
    if (!material?.visible || (material.transparent && material.opacity < 0.5)) continue;
    let named: Object3D | null = hit.object;
    while (named && !named.name) named = named.parent;
    return { clear: false, blocker: named?.name ?? null, distance };
  }
  return { clear: true, blocker: null, distance };
}

/** Babak render semasa (Pelan 041c); `null` jika probe belum dipasang. */
export function readActiveScene(): Scene | null {
  return activeScene;
}

export function readRenderInfo(): { calls: number; triangles: number } | null {
  if (!current) return null;
  return {
    calls: current.info.render.calls,
    triangles: current.info.render.triangles,
  };
}

/** Satu sampel selepas setiap render: kedudukan kamera dan sasaran (pemain/motor). */
export type CameraSample = { cx: number; cy: number; cz: number; px: number; pz: number; t: number };

const SAMPLE_MAX = 240;
const samples: CameraSample[] = [];

/** Sampel terkini (paling lama dahulu), sehingga 240 frame. */
export function readCameraSamples(): CameraSample[] {
  return samples.slice();
}

export function RenderInfoProbe(): null {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    registerRenderer(gl);
    return () => registerRenderer(null);
  }, [gl]);
  useEffect(() => {
    activeScene = scene;
    activeCamera = camera;
    // onAfterRender: dipanggil selepas SEMUA useFrame dan render, jadi ini ialah apa yang pemain lihat.
    scene.onAfterRender = () => {
      const p = playerState.getPosition();
      samples.push({
        cx: camera.position.x,
        cy: camera.position.y,
        cz: camera.position.z,
        px: p.x,
        pz: p.z,
        t: performance.now(),
      });
      if (samples.length > SAMPLE_MAX) samples.shift();
    };
    return () => {
      scene.onAfterRender = () => {};
      activeScene = null;
      activeCamera = null;
    };
  }, [scene, camera]);
  return null;
}
