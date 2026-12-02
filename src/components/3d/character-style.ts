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

export type CharacterSet = "asal" | "kenney" | "quaternius";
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
  asal: { urls: CHARACTER_URL, height: 1.75, clips: mixamoClips, bones: RIG_BONES },
  kenney: {
    urls: {
      courier: "/models/characters/character-worker.glb",
      receiverF: "/models/characters/character-female-b.glb",
      receiverM: "/models/characters/character-male-a.glb",
    },
    height: 1.7,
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
      leftArm: "arm-left",
      rightArm: "arm-right",
      leftUpLeg: "leg-left",
      rightUpLeg: "leg-right",
    },
  },
  quaternius: {
    urls: {
      courier: "/models/quaternius/courier.glb",
      receiverF: "/models/quaternius/receiver-f.glb",
      receiverM: "/models/quaternius/receiver-m.glb",
    },
    height: 1.7,
    clips: mixamoClips,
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
} satisfies Record<
  CharacterSet,
  {
    urls: Record<CharacterKey, string>;
    height: number;
    clips: Record<Exclude<Clip, "carryWalk">, string>;
    bones: Partial<Record<keyof typeof RIG_BONES, string>>;
  }
>;

export function isCharacterSet(value: unknown): value is CharacterSet {
  return value === "asal" || value === "kenney" || value === "quaternius";
}

const requested = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("watak");
export const useCharacterSet = create<{ id: CharacterSet }>(() => ({
  id: isCharacterSet(requested) ? requested : "asal",
}));
