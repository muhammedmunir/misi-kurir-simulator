import { JATUH, rebah } from "@/world/hentaman";
import * as THREE from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { dressCourier } from "./courier-look-mesh";
import { solveTwoBoneIK } from "./rider-ik";

type BakedClip = { start: number; frames: number; duration: number };

export type PedestrianBake = {
  vertexCount: number;
  positions: Float32Array;
  clips: Record<"idle" | "walk", BakedClip>;
  /** Jatuh hingga berdiri semula; bingkai terakhir ialah berdiri marah bercekak pinggang. Hanya apabila `seated`. */
  jatuh?: BakedClip;
};

const CLIP_ORDER = ["idle", "walk"] as const;
const FRAME_COUNTS = { idle: 8, walk: 12 } as const;
const TARGET_HEIGHT = 1.45;
/** Saat bingkai jatuhan; satu lagi bingkai di hujungnya ialah pose marah. Tiada bingkai semasa terbaring diam. */
const SAAT_JATUH = [0, 0.1, 0.2, 0.3, 0.42, 0.6, 1.55, 1.77, 1.99, 2.2, 2.41, 2.62, 2.83, JATUH.tamat - 1e-3];

/** Dua bingkai jatuhan dan pecahan di antaranya; selepas berdiri, beralih kepada pose marah. */
export function bingkaiJatuh(t: number): [number, number, number] {
  const akhir = SAAT_JATUH.length - 1;
  if (t >= JATUH.tamat) return [akhir, akhir + 1, Math.min(1, (t - JATUH.tamat) / 0.3)];
  let i = 0;
  while (i < akhir - 1 && t >= SAAT_JATUH[i + 1]) i++;
  return [i, i + 1, THREE.MathUtils.clamp((t - SAAT_JATUH[i]) / (SAAT_JATUH[i + 1] - SAAT_JATUH[i]), 0, 1)];
}

/** Bucu yang masih dirujuk oleh indeks, dalam susunan indeks. */
function referencedVertices(mesh: THREE.Mesh): number[] {
  const index = mesh.geometry.index;
  if (!index) return Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => i);
  return [...new Set(Array.from(index.array))];
}

function isFemaleModel(scene: THREE.Object3D, root: THREE.Object3D): boolean {
  return scene.getObjectByName("character-female-a") !== undefined || root.name === "character-female-a";
}

const sasar = new THREE.Vector3();
const kutub = new THREE.Vector3();
const lembut = (x: number, a: number, b: number) => THREE.MathUtils.smoothstep(x, a, b);

/**
 * Pose orang yang dilanggar pada saat `t`: terduduk ke belakang, terbaring, menolak badan dengan tangan, kemudian
 * bangun melalui cangkung. `t` di luar jatuhan memberi pose marah. Tapak kaki kekal di tempatnya.
 */
function poseDilanggar(root: THREE.Object3D, t: number): void {
  const tulang = (nama: string) => root.getObjectByName(nama);
  const pelvis = tulang("pelvis");
  const spine = tulang("spine");
  const head = tulang("head");
  if (!pelvis || !spine || !head) return;
  const marah = t >= JATUH.tamat;
  const r = marah ? 0 : rebah(t);
  const naik = t < JATUH.baring ? 0 : (t - JATUH.baring) / (JATUH.tamat - JATUH.baring);
  const duduk = t < JATUH.baring ? Math.sin(Math.PI * lembut(t, 0, 0.62)) : Math.sin(Math.PI * lembut(naik, 0, 0.75));
  const cangkung = Math.sin(Math.PI * lembut(naik, 0.35, 1));
  const y = pelvis.position.y;
  // Pinggul turun dahulu, badan menyusul: orang jatuh terduduk, bukan tumbang seperti papan.
  const turun = marah ? 0 : t < JATUH.baring ? lembut(t, 0.04, 0.42) : 1 - lembut(naik, 0.38, 0.95);
  pelvis.position.set(0, THREE.MathUtils.lerp(y, 0.13, turun), -0.62 * turun + 0.16 * cangkung);
  const baring = 1.46 * r * (1 - 0.55 * duduk);
  pelvis.rotation.set(-baring + 0.55 * cangkung, 0, 0.12 * duduk);
  spine.rotation.x = 0.5 * duduk + 0.25 * cangkung;
  head.rotation.x = 0.45 * duduk - 0.3 * cangkung + (marah ? 0.12 : 0);
  root.updateMatrixWorld(true);
  for (const s of [1, -1]) {
    const [hip, knee, ankle] = [tulang(`hip${s}`), tulang(`knee${s}`), tulang(`ankle${s}`)];
    if (hip && knee && ankle) {
      const lebar = s * (0.1 + 0.07 * turun);
      // Sebelah kaki terlunjur semasa baring, sebelah lagi bengkok.
      const depan = turun * (s > 0 ? 0.12 : 0) * (1 - cangkung);
      sasar.set(lebar, 0.1, depan);
      kutub.set(lebar * 1.8, 1.3, 0.75);
      solveTwoBoneIK(hip, knee, ankle, sasar, kutub);
      root.updateMatrixWorld(true);
      // Tapak rata; semasa terlunjur jari kaki menghala ke atas.
      ankle.quaternion.copy((ankle.parent as THREE.Object3D).getWorldQuaternion(new THREE.Quaternion()).invert());
      ankle.rotateX(-0.7 * depan * 8 * r);
    }
    const [bahu, siku, tangan] = [tulang(`shoulder${s}`), tulang(`elbow${s}`), tulang(`wrist${s}`)];
    if (!bahu || !siku || !tangan) continue;
    const pangkal = bahu.getWorldPosition(new THREE.Vector3());
    const asal = tangan.getWorldPosition(new THREE.Vector3());
    if (marah) {
      sasar.set(s * 0.2, 0.98, 0.03);
      kutub.set(s * 1.2, 1.15, -0.35);
    } else {
      // Tangan menampan di belakang semasa terduduk, terbentang semasa baring, menolak jalan semasa bangun.
      const tampan = Math.max(duduk, 0) * (1 - cangkung);
      sasar.set(s * (0.62 - 0.18 * tampan), 0.06, pangkal.z + 0.12 - 0.3 * tampan);
      const berat = Math.min(1, turun * 1.3) * (1 - lembut(naik, 0.55, 0.9));
      sasar.lerpVectors(asal, sasar, berat);
      kutub.set(s * 1.1, pangkal.y + 0.25, pangkal.z - 0.5);
    }
    solveTwoBoneIK(bahu, siku, tangan, sasar, kutub);
    root.updateMatrixWorld(true);
  }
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

  const bakar = () => {
    root.updateMatrixWorld(true);
    for (let m = 0; m < meshes.length; m++) {
      const mesh = meshes[m];
      if (mesh instanceof THREE.SkinnedMesh) mesh.skeleton.update();
      for (const vertex of vertexLists[m]) {
        mesh.getVertexPosition(vertex, point).applyMatrix4(mesh.matrixWorld);
        positions.push(point.x, point.y, point.z);
      }
    }
  };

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
      bakar();
    }
    start += frames;
  }

  let jatuh: BakedClip | undefined;
  const diam = animations.find((animation) => animation.name === "idle");
  if (seated && diam) {
    jatuh = { start, frames: SAAT_JATUH.length + 1, duration: JATUH.tamat };
    mixer.stopAllAction();
    mixer.clipAction(diam).play();
    mixer.setTime(0);
    // Pengadun tidak menulis semula tulang yang nilainya sama, jadi pose berdiri disimpan sendiri.
    const berdiri: [THREE.Object3D, THREE.Vector3, THREE.Quaternion][] = [];
    root.traverse((o) => berdiri.push([o, o.position.clone(), o.quaternion.clone()]));
    for (const t of [...SAAT_JATUH, Number.POSITIVE_INFINITY]) {
      for (const [o, letak, putar] of berdiri) {
        o.position.copy(letak);
        o.quaternion.copy(putar);
      }
      poseDilanggar(root, t);
      bakar();
    }
  }

  let highest = Number.NEGATIVE_INFINITY;
  for (let i = 1; i < positions.length; i += 3) highest = Math.max(highest, positions[i]);
  const scale = height / highest;
  return {
    vertexCount,
    positions: Float32Array.from(positions, (value) => value * scale),
    clips,
    jatuh,
  };
}
