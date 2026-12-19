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
import { SHIRT_ATLAS, dressCourier, removeCrutches } from "./courier-look-mesh";

type Cell = [number, number];

/** Badan sintetik: setiap segi tiga pada sel atlas dan tulang tertentu. */
function bodyWith(triangles: { bone: string; cell: Cell }[], bones: string[]): Group {
  const root = new Group();
  const skeleton = new Skeleton(bones.map((name) => Object.assign(new Bone(), { name })));
  for (const bone of skeleton.bones) root.add(bone);
  const uv: number[] = [];
  const skinIndex: number[] = [];
  for (const { bone, cell } of triangles) {
    const boneIndex = bones.indexOf(bone);
    for (let k = 0; k < 3; k++) {
      uv.push((cell[0] + 0.5) / 16, (cell[1] + 0.5) / 4);
      skinIndex.push(boneIndex, 0, 0, 0);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(new Array((uv.length / 2) * 3).fill(0), 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setAttribute("skinIndex", new Uint16BufferAttribute(skinIndex, 4));
  geometry.setAttribute(
    "skinWeight",
    new Float32BufferAttribute(
      Array.from({ length: skinIndex.length }, (_, i) => (i % 4 === 0 ? 1 : 0)),
      4,
    ),
  );
  geometry.setIndex(Array.from({ length: triangles.length * 3 }, (_, i) => i));
  const mesh = new SkinnedMesh(geometry, undefined as never);
  mesh.name = "body-mesh";
  mesh.bind(skeleton);
  root.add(mesh);
  return root;
}

function geometryOf(root: Group): BufferGeometry {
  return (root.getObjectByName("body-mesh") as SkinnedMesh).geometry;
}

function triangleCount(root: Group): number {
  return (geometryOf(root).index?.count ?? 0) / 3;
}

function cellAt(root: Group, vertex: number): string {
  const { uv } = geometryOf(root).attributes;
  return `${Math.floor(uv.getX(vertex) * 16)}:${Math.floor(uv.getY(vertex) * 4)}`;
}

it("removeCrutches membuang segi tiga tongkat lengan sahaja dan mengekalkan warna baju", () => {
  const root = bodyWith(
    [
      { bone: "arm-left", cell: [1, 1] },
      { bone: "arm-right", cell: [5, 3] },
      { bone: "arm-left", cell: [5, 1] },
      { bone: "arm-right", cell: [5, 1] },
      { bone: "torso", cell: [5, 1] },
      { bone: "leg-left", cell: [1, 1] },
    ],
    ["torso", "arm-left", "arm-right", "leg-left"],
  );
  const before = Array.from(geometryOf(root).attributes.uv.array);
  const original = geometryOf(root);
  removeCrutches(root);
  expect(geometryOf(root)).not.toBe(original);
  expect(triangleCount(root)).toBe(4);
  expect(Array.from(geometryOf(root).attributes.uv.array)).toEqual(before);
  expect(Array.from(original.index?.array ?? [])).toHaveLength(18);
});

it("removeCrutches tidak mengubah geometri asal", () => {
  const root = bodyWith(
    [
      { bone: "arm-left", cell: [1, 1] },
      { bone: "torso", cell: [5, 1] },
    ],
    ["torso", "arm-left"],
  );
  const source = geometryOf(root);
  const sourceIndex = Array.from(source.index?.array ?? []);
  removeCrutches(root);
  expect(Array.from(source.index?.array ?? [])).toEqual(sourceIndex);
  expect(triangleCount(root)).toBe(1);
});

it("dressCourier perempuan: tongkat dibuang dan baju ditukar ke sel warna", () => {
  for (const [color, [x, y]] of Object.entries(SHIRT_ATLAS) as [keyof typeof SHIRT_ATLAS, Cell][]) {
    const root = bodyWith(
      [
        { bone: "arm-left", cell: [5, 1] },
        { bone: "torso", cell: [5, 1] },
        { bone: "arm-left", cell: [1, 1] },
        { bone: "leg-left", cell: [5, 1] },
      ],
      ["torso", "arm-left", "leg-left"],
    );
    dressCourier(root, { model: "perempuan", color });
    expect(triangleCount(root), color).toBe(3);
    const legs = geometryOf(root).index as BufferGeometry["index"] & { getX(i: number): number };
    expect([cellAt(root, 0), cellAt(root, 3)], color).toEqual([`${x}:${y}`, `${x}:${y}`]);
    expect(cellAt(root, legs.getX(6)), `${color} kaki`).toBe("5:1");
  }
});

it("dressCourier lelaki: biru tidak mengklon atau menukar; hijau/merah menukar torso dan lengan 1:1", () => {
  const make = () =>
    bodyWith(
      [
        { bone: "torso", cell: [1, 1] },
        { bone: "arm-right", cell: [1, 1] },
        { bone: "leg-left", cell: [1, 1] },
      ],
      ["torso", "arm-right", "leg-left"],
    );
  const blue = make();
  const geometry = geometryOf(blue);
  dressCourier(blue, { model: "lelaki", color: "biru" });
  expect(geometryOf(blue)).toBe(geometry);
  for (const color of ["hijau", "merah"] as const) {
    const root = make();
    const original = geometryOf(root);
    dressCourier(root, { model: "lelaki", color });
    expect(geometryOf(root)).not.toBe(original);
    const [x, y] = SHIRT_ATLAS[color];
    expect([cellAt(root, 0), cellAt(root, 3)], color).toEqual([`${x}:${y}`, `${x}:${y}`]);
    expect(cellAt(root, 6), `${color} kaki`).toBe("1:1");
  }
});
