import {
  Bone,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
} from "three";
import { expect, it } from "vitest";
import { buildMiniCourierRig } from "./mini-courier-rig";

it("mengikat kasut kepada tulang kaki hujung tanpa mengikat seluar kepadanya", () => {
  const root = new Group();
  const bones = ["arm-left", "arm-right", "leg-left", "leg-right"].map((name) => {
    const bone = new Bone();
    bone.name = name;
    root.add(bone);
    return bone;
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(
      [
        0.5, 0, 0, 0.9, 0, 0, 1, 0, 0, -0.5, 0, 0, -0.9, 0, 0, -1, 0, 0, 0, -0.5, 0, 0, -0.9, 0, 0, -1, 0, 0, -0.5, 0,
        0, -0.9, 0, 0, -1, 0,
      ],
      3,
    ),
  );
  geometry.setAttribute(
    "uv",
    new Float32BufferAttribute(
      bones.flatMap(() => [0, 0.25, 0, 0.25, 0, 0.75]),
      2,
    ),
  );
  geometry.setAttribute(
    "skinIndex",
    new Uint16BufferAttribute(
      bones.flatMap((_, i) => [i, 0, 0, 0, i, 0, 0, 0, i, 0, 0, 0]),
      4,
    ),
  );
  geometry.setAttribute(
    "skinWeight",
    new Float32BufferAttribute(
      bones.flatMap(() => [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]),
      4,
    ),
  );
  const body = new SkinnedMesh(geometry);
  body.name = "body-mesh";
  root.add(body);
  body.bind(new Skeleton(bones));

  buildMiniCourierRig(root);

  const { skinIndex } = body.geometry.attributes;
  expect([7, 8, 10, 11].map((vertex) => body.skeleton.bones[skinIndex.getX(vertex)].name)).toEqual([
    "lutut-1",
    "kasut-1",
    "lutut--1",
    "kasut--1",
  ]);
  expect(geometry.attributes.skinIndex.getX(8)).toBe(2);
});
