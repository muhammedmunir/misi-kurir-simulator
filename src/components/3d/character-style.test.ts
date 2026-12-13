import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { layeredClip, normalizeIdleHeight, retargetClips } from "./CharacterGLB";
import { RIG_BONES, characterUrl } from "./character-style";

const track = (bone: string) => new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, [0], [0, 0, 0, 1]);

it("menskalakan sempadan idle tanpa meninggalkan pose pensampelan pada model", () => {
  const sample = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1));
  body.name = "body";
  body.position.y = 3;
  sample.add(body);
  const instance = sample.clone();
  const idle = new THREE.AnimationClip("idle", 1, [
    new THREE.VectorKeyframeTrack("body.scale", [0, 1], [1, 0.5, 1, 1, 0.5, 1]),
  ]);
  normalizeIdleHeight(instance, sample, idle, 1.75);
  expect(instance.scale.y).toBeCloseTo(1.75);
  expect(instance.position.y).toBeCloseTo(-4.375);
  expect(instance.getObjectByName("body")?.scale.y).toBe(1);
});

describe("watak Mixamo", () => {
  it("memilih GLB asal bagi setiap watak", () => {
    expect(characterUrl("courier")).toBe("/models/mixamo/courier.glb");
    expect(characterUrl("receiverF")).toBe("/models/mixamo/receiver-f.glb");
    expect(characterUrl("receiverM")).toBe("/models/mixamo/receiver-m.glb");
  });

  it("memetakan peranan IK kepada nama tulang Mixamo tanpa awalan", () => {
    expect(RIG_BONES).toEqual({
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
    });
  });

  it("mengekalkan trek kaki ketika membawa dan membuang translasi pinggul penerima dengan awalan bernombor", () => {
    const hips = new THREE.VectorKeyframeTrack("mixamorig2:Hips.position", [0], [0, 1, 0]);
    const walk = new THREE.AnimationClip("walk", 1, [track("mixamorig2:LeftUpLeg"), track("mixamorig2:Spine"), hips]);
    const carry = new THREE.AnimationClip("carry", 1, [
      track("mixamorig2:RightUpLeg"),
      track("mixamorig2:LeftHandIndex1"),
    ]);
    expect(layeredClip("carryWalk", walk, carry).tracks.map((t) => t.name)).toEqual([
      "mixamorig2:LeftUpLeg.quaternion",
      "mixamorig2:Hips.position",
      "mixamorig2:LeftHandIndex1.quaternion",
    ]);
    expect(retargetClips([walk], false)[0].tracks.map((t) => t.name)).toEqual([
      "mixamorig2:LeftUpLeg.quaternion",
      "mixamorig2:Spine.quaternion",
    ]);
    expect(retargetClips([walk], true)[0].tracks).toContain(hips);
  });
});

it("mengekalkan URL Quaternius untuk kurier lalai", () => {
  expect(characterUrl("courier", "quaternius")).toBe("/models/quaternius/courier.glb");
});

it("memetakan klip Mini Characters dan mengekalkan langkah kaki dalam carryWalk", () => {
  const root = new THREE.VectorKeyframeTrack("root.position", [0], [0, 0, 1]);
  const walkLeg = track("leg-left");
  const carryArm = track("arm-left");
  const sources = [
    new THREE.AnimationClip("idle", 1, []),
    new THREE.AnimationClip("walk", 1, [root, walkLeg, track("arm-right")]),
    new THREE.AnimationClip("sprint", 1, [root]),
    new THREE.AnimationClip("holding-both", 1, [carryArm, track("leg-right")]),
    new THREE.AnimationClip("pick-up", 1, []),
    new THREE.AnimationClip("interact-right", 1, []),
    new THREE.AnimationClip("drive", 1, [root]),
  ];
  const clips = retargetClips(sources, true, "mini");
  expect(clips.map(({ name }) => name)).toEqual([
    "idle",
    "walk",
    "run",
    "carry",
    "pickup",
    "take",
    "drive",
    "carryWalk",
  ]);
  expect(clips.find(({ name }) => name === "carryWalk")?.tracks.map(({ name }) => name)).toEqual([
    "leg-left.quaternion",
    "arm-left.quaternion",
  ]);
  expect(clips.find(({ name }) => name === "idle")?.tracks.map(({ name }) => name)).toEqual([
    "siku-1.quaternion",
    "siku--1.quaternion",
  ]);
  expect(retargetClips(sources, false, "mini").find(({ name }) => name === "idle")?.tracks).toEqual([]);
  expect(clips.find(({ name }) => name === "run")?.tracks).toEqual([]);
  expect(clips.find(({ name }) => name === "drive")?.tracks).toContain(root);
  expect(characterUrl("courier", "mini")).toBe("/models/mini-characters/character-worker.glb");
});
