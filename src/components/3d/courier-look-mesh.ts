import type { CourierLook } from "@/data/courier-look";
import type { Object3D, SkinnedMesh } from "three";
import { CHARACTER_SETS } from "./character-style";

export const SHIRT_ATLAS = { biru: [1, 1], hijau: [9, 2], merah: [15, 2] } as const;

export function courierUrl(look: CourierLook): string {
  const { courier, receiverF } = CHARACTER_SETS.mini.urls;
  return look.model === "perempuan" ? receiverF : courier;
}

type Geometry = SkinnedMesh["geometry"];

type VertexCell = {
  bone: string;
  x: number;
  y: number;
};

function readCells(body: SkinnedMesh, geometry: Geometry): VertexCell[] {
  const { uv, skinWeight, skinIndex } = geometry.attributes;
  return Array.from({ length: uv.count }, (_, v) => {
    let slot = 0;
    for (let j = 1; j < 4; j++) if (skinWeight.getComponent(v, j) > skinWeight.getComponent(v, slot)) slot = j;
    return {
      bone: body.skeleton.bones[skinIndex.getComponent(v, slot)].name,
      x: Math.floor(uv.getX(v) * 16),
      y: Math.floor(uv.getY(v) * 4),
    };
  });
}

/**
 * Buang tongkat lengan `character-female-a` (segi tiga lengan pada sel atlas
 * biru/kelabu) pada klon geometri; geometri asal tidak berubah. Warna baju
 * dibiarkan seperti asal.
 */
export function removeCrutches(root: Object3D): void {
  const body = root.getObjectByName("body-mesh") as SkinnedMesh;
  const geometry = body.geometry.clone();
  body.geometry = geometry;
  const cells = readCells(body, geometry);
  const index = geometry.index;
  const kept: number[] = [];
  for (let i = 0; i < (index?.count ?? cells.length); i += 3) {
    const triangle = [0, 1, 2].map((j) => (index ? index.getX(i + j) : i + j));
    if (
      triangle.every((v) => {
        const { bone, x, y } = cells[v];
        return bone.startsWith("arm-") && ((x === 1 && y === 1) || (x === 5 && y === 3));
      })
    )
      continue;
    kept.push(...triangle);
  }
  geometry.setIndex(kept);
}

export function dressCourier(root: Object3D, look: CourierLook): void {
  const female = look.model === "perempuan";
  if (!female && look.color === "biru") return;
  if (female) {
    removeCrutches(root);
  } else {
    const body = root.getObjectByName("body-mesh") as SkinnedMesh;
    body.geometry = body.geometry.clone();
  }
  const body = root.getObjectByName("body-mesh") as SkinnedMesh;
  const geometry = body.geometry;
  const { uv } = geometry.attributes;
  const cells = readCells(body, geometry);
  const [x, y] = SHIRT_ATLAS[look.color];
  for (const [v, cell] of cells.entries()) {
    if (cell.y !== 1 || cell.x !== (female ? 5 : 1)) continue;
    if (cell.bone !== "torso" && !cell.bone.startsWith("arm-")) continue;
    uv.setXY(v, uv.getX(v) + (x - cell.x) / 16, uv.getY(v) + (y - cell.y) / 4);
  }
}
