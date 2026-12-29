import { courierLookOf } from "@/data/courier-look";
import { assetUrl } from "@/lib/asset-url";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { lazy, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  CHARACTER_SETS,
  CHARACTER_URL,
  type CharacterKey,
  type CharacterSet,
  type Clip,
  RIG_BONES,
  characterUrl,
  useCharacterSet,
} from "./character-style";
import { clothMaps } from "./cloth-maps";

export { CHARACTER_URL, type CharacterKey, type Clip };

import { pasangCorakRingan } from "./corak-baju";
import { courierUrl, dressCourier, removeCrutches } from "./courier-look-mesh";
import { type LookBergaya, WARNA_SERAGAM, failGaya, geometriGaya } from "./gaya-ringan";
import { buildMiniCourierRig } from "./mini-courier-rig";
import { RUPA_BAHARU } from "./rupa";

const KURIER_PEREMPUAN = "/models/realistik/courier-f.glb";
const PEKERJA_DOK = "/models/realistik/dock-worker.glb";
const WatakBaharu = lazy(() => import("./realistik/WatakKurier"));

const UPPER_BY_SET = {
  asal: /^mixamorig\d*:?(?:Spine|Neck|Head|(?:Left|Right)(?:Shoulder|Arm|ForeArm|Hand))/,
  realistik: /^(?:spine|head|shoulder|elbow|wrist|thumb|fingers|tips)/,
  mini: /^(?:torso|head|arm-)/,
  quaternius: /^(?:spine|neck|Head|clavicle|upperarm|lowerarm|hand|index|middle|ring|pinky|thumb)/,
};
const FADE = 0.25;

function isHipsPosition(name: string): boolean {
  return name.replace(/^mixamorig\d*:?/, "") === `${RIG_BONES.hips}.position`;
}

/**
 * Gabungkan dua klip: trek bahagian atas badan daripada `upper`, selebihnya
 * daripada `lower`. Dipakai untuk berjalan sambil memegang kotak.
 */
export function layeredClip(
  name: string,
  lower: THREE.AnimationClip,
  upper: THREE.AnimationClip,
  set: CharacterSet = "asal",
): THREE.AnimationClip {
  const isUpper = (track: string) => UPPER_BY_SET[set].test(track.split(".")[0]);
  const tracks = [
    ...lower.tracks.filter((t) => !isUpper(t.name)).map((t) => t.clone()),
    ...upper.tracks.filter((t) => isUpper(t.name)).map((t) => t.clone()),
  ];
  return new THREE.AnimationClip(name, lower.duration, tracks);
}

/**
 * Klip dirakam pada Remy. Untuk watak lain (perkadaran berbeza), trek kedudukan
 * pinggul menyebabkan watak terapung atau tenggelam, jadi hanya putaran dikekalkan.
 */
export function retargetClips(
  animations: THREE.AnimationClip[],
  keepHipsPosition: boolean,
  set: CharacterSet = "asal",
): THREE.AnimationClip[] {
  const clips = animations.flatMap((a) => {
    const name =
      set === "asal" ? a.name : Object.entries(CHARACTER_SETS[set].clips).find(([, source]) => source === a.name)?.[0];
    if (!name) return [];
    if (a.name === name && keepHipsPosition && set !== "mini") return [a];
    const tracks =
      keepHipsPosition && (set !== "mini" || name === "drive")
        ? a.tracks
        : a.tracks.filter((t) =>
            set === "asal" ? !isHipsPosition(t.name) : t.name !== `${CHARACTER_SETS[set].bones.hips}.position`,
          );
    if (set === "mini" && keepHipsPosition && name === "idle") {
      // Fleksi ke hadapan supaya siluet tangan tidak melepasi paras pinggul.
      const elbows = [1, -1].map((side) => {
        const bend = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -side * 1.2, 0));
        return new THREE.QuaternionKeyframeTrack(`siku-${side}.quaternion`, [0], bend.toArray());
      });
      return [new THREE.AnimationClip(name, a.duration, [...tracks, ...elbows])];
    }
    return [new THREE.AnimationClip(name, a.duration, tracks)];
  });
  const walk = clips.find((a) => a.name === "walk");
  const carry = clips.find((a) => a.name === "carry");
  if (!walk || !carry || clips.some((a) => a.name === "carryWalk")) return clips;
  return [...clips, layeredClip("carryWalk", walk, carry, set)];
}

export function normalizeIdleHeight(
  instance: THREE.Object3D,
  sample: THREE.Object3D,
  idle: THREE.AnimationClip | undefined,
  height: number,
): void {
  if (idle) {
    const mixer = new THREE.AnimationMixer(sample);
    mixer.clipAction(idle).play();
    mixer.update(0);
  }
  sample.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(sample, true);
  if (box.isEmpty() || box.max.y - box.min.y < 1e-3) return;
  const factor = height / (box.max.y - box.min.y);
  instance.scale.multiplyScalar(factor);
  instance.position.y = (instance.position.y - box.min.y) * factor;
}

type CharacterProps = {
  model: CharacterKey;
  characterSet?: CharacterSet;
  dockWorker?: boolean;
  look?: string;
  noShadow?: boolean;
  getOpacity?: () => number;
  clip?: Clip;
  pickClip?: () => { clip: Clip; timeScale?: number };
  timeScale?: number;
  beforeAnimate?: () => void;
  afterAnimate?: (root: THREE.Object3D, dt: number) => void;
  /** Rupa ringan: rangka tidak dikira semasa orang itu tidak dilukis. */
  tidur?: () => boolean;
};

/**
 * Satu watak beranimasi. `clip` boleh berubah setiap render, atau `pickClip`
 * dipanggil setiap frame (tanpa render semula React) untuk memilih klip.
 */
export function CharacterGLB(props: CharacterProps) {
  const realistic = useCharacterSet((s) => s.id === "realistik");
  return RUPA_BAHARU && realistic ? <WatakBaharu {...props} /> : <CharacterAsas {...props} />;
}

function CharacterAsas({
  model,
  clip = "idle",
  pickClip,
  timeScale,
  beforeAnimate,
  afterAnimate,
  characterSet,
  dockWorker,
  look,
  noShadow,
  getOpacity,
  tidur,
}: CharacterProps) {
  const set = useCharacterSet((s) => characterSet ?? s.id);
  const courierLook = (set === "mini" || set === "realistik") && model === "courier" ? look : undefined;
  return (
    <CharacterInstance
      key={`${set}:${model}:${courierLook ?? ""}`}
      {...{
        model,
        clip,
        pickClip,
        timeScale,
        beforeAnimate,
        afterAnimate,
        set,
        dockWorker,
        look: courierLook,
        noShadow,
        getOpacity,
        tidur,
      }}
    />
  );
}

function CharacterInstance({
  model,
  clip,
  pickClip,
  timeScale,
  beforeAnimate,
  afterAnimate,
  set,
  dockWorker,
  look,
  noShadow,
  getOpacity,
  tidur,
}: Parameters<typeof CharacterGLB>[0] & { set: CharacterSet; clip: Clip }) {
  const appearance = courierLookOf(look);
  const miniCourier = set === "mini" && model === "courier";
  const realisticCourier = set === "realistik" && model === "courier";
  const url =
    dockWorker && realisticCourier
      ? PEKERJA_DOK
      : realisticCourier && appearance.model === "perempuan"
        ? KURIER_PEREMPUAN
        : miniCourier
          ? courierUrl(appearance)
          : characterUrl(model, set);
  const { scene, animations } = useGLTF(assetUrl(url));
  const bergaya = realisticCourier && !dockWorker && appearance.gaya ? (appearance as LookBergaya) : null;
  // Kurier lama tidak memuat turun fail gaya; URL yang sama dipulangkan daripada cache.
  const { scene: gaya } = useGLTF(assetUrl(bergaya ? failGaya(bergaya.model) : url));
  const clips = useMemo(() => retargetClips(animations, model === "courier", set), [animations, model, set]);
  const root = useRef<THREE.Group>(null);
  const instance = useMemo(() => {
    const c = cloneSkinned(scene) as THREE.Group;
    // Sedar-set (Pelan 041d): set Mini kekal lebih rendah daripada dewasa.
    // Nisbah watak dalam set (courier lebih tinggi daripada penerima) dikekalkan.
    const base = CHARACTER_SETS[set].height;
    const heights = {
      courier: base,
      receiverF: base * (1.66 / 1.75),
      receiverM: base * (1.72 / 1.75),
    } satisfies Record<CharacterKey, number>;
    if (realisticCourier) {
      const body = c.getObjectByName("body-mesh") as THREE.SkinnedMesh;
      body.geometry = bergaya ? geometriGaya(gaya, bergaya) : body.geometry.clone();
      const colors = body.geometry.attributes.color;
      const original = new THREE.Color(body.userData.shirt);
      const uniform = new THREE.Color(WARNA_SERAGAM[appearance.color]);
      const sampleColor = new THREE.Color();
      for (let i = 0; i < (bergaya ? 0 : colors.count); i++) {
        sampleColor.fromBufferAttribute(colors, i);
        if (
          Math.abs(sampleColor.r - original.r) +
            Math.abs(sampleColor.g - original.g) +
            Math.abs(sampleColor.b - original.b) <
          0.00001
        )
          colors.setXYZ(i, uniform.r, uniform.g, uniform.b);
      }
    } else if (miniCourier) {
      const body = c.getObjectByName("body-mesh") as THREE.SkinnedMesh;
      const source = body.geometry;
      dressCourier(c, appearance);
      const dressed = body.geometry;
      buildMiniCourierRig(c);
      if (dressed !== source) dressed.dispose();
    } else if (set === "mini" && model === "receiverF") {
      // Penerima mini perempuan: buang tongkat lengan, kekalkan warna baju ungu asal (Pelan 054a C).
      removeCrutches(c);
    }
    const sample = cloneSkinned(c);
    const idle = clips.find((clip) => clip.name === "idle");
    normalizeIdleHeight(c, sample, idle, heights[model]);
    c.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.frustumCulled = false; // Rangka bergerak di luar kotak asal.
      if (noShadow) {
        m.userData.noShadow = true;
        m.castShadow = false;
        m.receiveShadow = false;
      }
      const corak = bergaya?.gaya.corak;
      if (getOpacity || corak)
        m.material = Array.isArray(m.material) ? m.material.map((mat) => mat.clone()) : m.material.clone();
      if (set === "realistik" && m.material instanceof THREE.MeshStandardMaterial) {
        const maps = clothMaps();
        m.material.normalMap = maps.normal;
        m.material.roughnessMap = maps.roughness;
        m.material.roughness = 1;
        m.material.metalness = 0;
        if (corak && m.geometry.hasAttribute("letakKain")) pasangCorakRingan(m.material, corak);
      }
    });
    return c;
  }, [scene, clips, model, set, miniCourier, realisticCourier, appearance, bergaya, gaya, noShadow, getOpacity]);
  useEffect(() => {
    if (set !== "mini" && !realisticCourier) return;
    const clonedAll = model === "courier";
    if (!clonedAll && model !== "receiverF") return;
    return () => {
      if (clonedAll) {
        instance.traverse((node) => {
          if (node instanceof THREE.SkinnedMesh) node.geometry.dispose();
        });
        return;
      }
      // Penerima perempuan: hanya `body-mesh` diklon oleh `removeCrutches`;
      // `head-mesh` masih berkongsi geometri GLB asal, jadi jangan dilupuskan.
      const body = instance.getObjectByName("body-mesh");
      if (body instanceof THREE.SkinnedMesh) body.geometry.dispose();
    };
  }, [instance, model, set, realisticCourier]);
  useEffect(() => {
    if (!getOpacity) return;
    return () =>
      instance.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          for (const material of [node.material].flat()) material.dispose();
        }
      });
  }, [getOpacity, instance]);
  const mixer = useMemo(() => new THREE.AnimationMixer(instance), [instance]);
  const blend = useMemo(
    () => ({
      actions: new Map(clips.map((c) => [c.name, mixer.clipAction(c)])),
      weights: new Map<THREE.AnimationAction, number>(),
      current: null as THREE.AnimationAction | null,
      elapsed: 0,
    }),
    [clips, mixer],
  );
  useEffect(
    () => () => {
      mixer.stopAllAction();
      blend.current = null;
      blend.weights.clear();
    },
    [blend, mixer],
  );
  useFrame((_state, dt) => {
    // Bingkai pertama tetap dikira supaya orang itu tidak muncul dalam pose asal model.
    if (blend.current && tidur?.()) return;
    beforeAnimate?.();
    const requested = pickClip?.() ?? { clip, timeScale };
    const action = blend.actions.get(requested.clip);
    if (action) {
      const previous = blend.current;
      if (previous !== action) {
        // Tangkap semua pemberat sebenar jika klip bertukar di tengah campuran.
        for (const a of blend.weights.keys()) blend.weights.set(a, a.getEffectiveWeight());
        const start = blend.weights.has(action) ? action.getEffectiveWeight() : 0;
        blend.weights.set(action, start);
        action.reset();
        const step = /^(walk|carryWalk|run)$/;
        if (previous && step.test(previous.getClip().name) && step.test(requested.clip))
          action.time = (previous.time / previous.getClip().duration) * action.getClip().duration;
        if (requested.clip === "pickup" && (set === "mini" || set === "realistik")) {
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
        }
        action.play();
        blend.current = action;
        blend.elapsed = previous ? 0 : FADE;
      }
      action.timeScale = requested.timeScale ?? 1;
      blend.elapsed += dt;
      const t = THREE.MathUtils.smoothstep(blend.elapsed, 0, requested.clip === "pickup" ? 0.16 : FADE);
      for (const [a, w] of blend.weights) {
        a.setEffectiveWeight(THREE.MathUtils.lerp(w, a === action ? 1 : 0, t));
        if (t === 1 && a !== action) {
          a.stop();
          blend.weights.delete(a);
        }
      }
    }
    mixer.update(Math.min(0.25, dt));
    if (getOpacity) {
      const opacity = getOpacity();
      instance.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        for (const material of [node.material].flat()) {
          material.opacity = opacity;
          material.transparent = opacity < 1;
        }
      });
    }
    if (root.current) afterAnimate?.(root.current, dt);
  });

  // Pose penunggang, parsel dan telefon mengingati tulang mengikut akar ini, jadi model baharu mendapat akar baharu.
  return (
    <group key={instance.uuid} ref={root} name={`character-${model}`} userData={{ characterModel: model }}>
      <primitive object={instance} />
    </group>
  );
}

// Preload ikut set yang betul-betul akan dipaparkan. DEFAULT_CHARACTER_SET sahaja tidak cukup:
// dengan ?watak=quaternius, preload Mini menarik 3 GLB yang tidak pernah dirender.
const preloadedSet = useCharacterSet.getState().id;
for (const model of RUPA_BAHARU ? [] : (Object.keys(CHARACTER_URL) as CharacterKey[]))
  useGLTF.preload(assetUrl(characterUrl(model, preloadedSet)));
// Kurier perempuan, penampilan dan pekerja kilang: dipilih atau ditemui selepas menu dibuka.
if (!RUPA_BAHARU && preloadedSet === "realistik")
  for (const url of [KURIER_PEREMPUAN, PEKERJA_DOK, failGaya("lelaki"), failGaya("perempuan")])
    useGLTF.preload(assetUrl(url));
