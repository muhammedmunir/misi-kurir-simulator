import { assetUrl } from "@/lib/asset-url";
import { create } from "zustand";

export const CHARACTER_URL = {
  courier: "/models/mixamo/courier.glb",
  receiverF: "/models/mixamo/receiver-f.glb",
  receiverM: "/models/mixamo/receiver-m.glb",
} as const;

export type CharacterKey = keyof typeof CHARACTER_URL;

export function characterUrl(model: CharacterKey, set: CharacterSet = "asal"): string {
  return CHARACTER_SETS[set].urls[model];
}

// Nama tulang Mixamo tanpa awalan mixamorig, mixamorig2, dan seterusnya.
export const RIG_BONES = {
  hips: "Hips",
  spine: "Spine",
  spine1: "Spine1",
  leftArm: "LeftArm",
  leftForeArm: "LeftForeArm",
  leftHand: "LeftHand",
  rightArm: "RightArm",
  rightForeArm: "RightForeArm",
  rightHand: "RightHand",
  leftUpLeg: "LeftUpLeg",
  leftLeg: "LeftLeg",
  leftFoot: "LeftFoot",
  rightUpLeg: "RightUpLeg",
  rightLeg: "RightLeg",
  rightFoot: "RightFoot",
};

export type CharacterSet = "asal" | "quaternius" | "mini" | "realistik";
export type Clip = "idle" | "walk" | "run" | "carry" | "carryWalk" | "pickup" | "take" | "drive";

const mixamoClips = {
  idle: "idle",
  walk: "walk",
  run: "run",
  carry: "carry",
  pickup: "pickup",
  take: "take",
  drive: "drive",
};

export const CHARACTER_SETS = {
  asal: {
    urls: CHARACTER_URL,
    height: 1.75,
    clips: mixamoClips,
    bones: RIG_BONES,
    parcel: { palmX: 0, palmZ: 0.035, height: 0.8, depth: 0.65, offset: [0, -0.11, 0.34] as const },
  },
  quaternius: {
    urls: {
      courier: "/models/quaternius/courier.glb",
      receiverF: "/models/quaternius/receiver-f.glb",
      receiverM: "/models/quaternius/receiver-m.glb",
    },
    height: 1.7,
    parcel: { palmX: 0, palmZ: 0.03, height: 0.8, depth: 0.6, offset: [0, -0.11, 0.34] as const },
    clips: {
      idle: "Idle_Loop",
      walk: "Walk_Loop",
      run: "Jog_Fwd_Loop",
      carry: "Carry_Stand",
      carryWalk: "Walk_Carry_Loop",
      pickup: "PickUp_Table",
      take: "Interact",
      drive: "Driving_Loop",
    },
    bones: {
      hips: "pelvis",
      spine: "spine_01",
      spine1: "spine_02",
      leftArm: "upperarm_l",
      leftForeArm: "lowerarm_l",
      leftHand: "hand_l",
      rightArm: "upperarm_r",
      rightForeArm: "lowerarm_r",
      rightHand: "hand_r",
      leftUpLeg: "thigh_l",
      leftLeg: "calf_l",
      leftFoot: "foot_l",
      rightUpLeg: "thigh_r",
      rightLeg: "calf_r",
      rightFoot: "foot_r",
    },
  },
  realistik: {
    urls: {
      courier: "/models/realistik/courier.glb",
      receiverF: "/models/realistik/receiver-f.glb",
      receiverM: "/models/realistik/receiver-m.glb",
    },
    height: 1.75,
    clips: { ...mixamoClips, carryWalk: "carryWalk" },
    bones: {
      hips: "pelvis",
      spine: "spine",
      spine1: "spine",
      leftArm: "shoulder1",
      leftForeArm: "elbow1",
      leftHand: "wrist1",
      rightArm: "shoulder-1",
      rightForeArm: "elbow-1",
      rightHand: "wrist-1",
      leftUpLeg: "hip1",
      leftLeg: "knee1",
      leftFoot: "ankle1",
      rightUpLeg: "hip-1",
      rightLeg: "knee-1",
      rightFoot: "ankle-1",
    },
    parcel: { palmX: 0, palmZ: 0.08, height: 1, depth: 1, offset: [0, 0, 0] as const },
  },
  mini: {
    urls: {
      courier: "/models/mini-characters/character-worker.glb",
      receiverF: "/models/mini-characters/character-female-a.glb",
      receiverM: "/models/mini-characters/character-male-a.glb",
    },
    // Pelan 041d: 1.45 m (sebelumnya 1.75 — watak Mini nampak gergasi di sisi
    // trafik). Kontrak 041d menuntut julat 1.40–1.55.
    height: 1.45,
    clips: {
      idle: "idle",
      walk: "walk",
      run: "sprint",
      carry: "holding-both",
      pickup: "pick-up",
      take: "interact-right",
      drive: "drive",
    },
    bones: {
      hips: "root",
      spine: "torso",
      spine1: "torso",
      leftArm: "arm-left",
      leftForeArm: "siku-1",
      leftHand: "tangan-1",
      rightArm: "arm-right",
      rightForeArm: "siku--1",
      rightHand: "tangan--1",
      leftUpLeg: "leg-left",
      leftLeg: "lutut-1",
      leftFoot: "kasut-1",
      rightUpLeg: "leg-right",
      rightLeg: "lutut--1",
      rightFoot: "kasut--1",
    },
    parcel: { palmX: 0, palmZ: 0, height: 1, depth: 1, offset: [0, 0, 0] as const },
  },
} satisfies Record<
  CharacterSet,
  {
    urls: Record<CharacterKey, string>;
    height: number;
    clips: Record<Exclude<Clip, "carryWalk">, string> & Partial<Record<"carryWalk", string>>;
    bones: Partial<Record<keyof typeof RIG_BONES, string>>;
    parcel: { palmX: number; palmZ: number; height: number; depth: number; offset: readonly [number, number, number] };
  }
>;

export function isCharacterSet(value: unknown): value is CharacterSet {
  return value === "asal" || value === "quaternius" || value === "mini" || value === "realistik";
}

export const DEFAULT_CHARACTER_SET = "realistik";

const requested = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("watak");
export const useCharacterSet = create<{ id: CharacterSet }>(() => ({
  id: isCharacterSet(requested) ? requested : DEFAULT_CHARACTER_SET,
}));

/** Set yang asetnya benar-benar ada dalam binaan, ikut keutamaan. */
const COMMITTED_SETS: CharacterSet[] = ["mini", "quaternius", "realistik"];

async function setAvailable(set: CharacterSet): Promise<boolean> {
  const results = await Promise.all(
    Object.values(CHARACTER_SETS[set].urls).map(async (url) => {
      try {
        const response = await fetch(assetUrl(url), { method: "HEAD", signal: AbortSignal.timeout(3000) });
        const type = response.headers.get("content-type")?.split(";")[0];
        return response.ok && (type === "model/gltf-binary" || type === "application/octet-stream");
      } catch {
        return false;
      }
    }),
  );
  return results.every(Boolean);
}

// Vite boleh memulangkan HTML dengan status 200 apabila aset tempatan tiada.
// Peralihan jatuh ke set yang di-commit sahaja: Mixamo tidak ada dalam binaan awam.
export async function resolveInitialCharacterSet(): Promise<void> {
  const id = useCharacterSet.getState().id;
  if (await setAvailable(id)) return;
  for (const fallback of COMMITTED_SETS) {
    if (fallback === id) continue;
    if (await setAvailable(fallback)) {
      useCharacterSet.setState({ id: fallback });
      return;
    }
  }
}
