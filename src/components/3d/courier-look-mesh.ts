import type { CourierLook } from "@/data/courier-look";
import type { Object3D, SkinnedMesh } from "three";
import { CHARACTER_SETS } from "./character-style";

export const SHIRT_ATLAS = { biru: [1, 1], hijau: [9, 2], merah: [15, 2] } as const;

export function courierUrl(look: CourierLook): string {
  const { courier, receiverF } = CHARACTER_SETS.mini.urls;
  return look.model === "perempuan" ? receiverF : courier;
}

export function dressCourier(root: Object3D, look: CourierLook): void {
  const female = look.model === "perempuan";
  if (!female && look.color === "biru") return;
  const body = root.getObjectByName("body-mesh") as SkinnedMesh;
  const geometry = body.geometry.clone();
  body.geometry = geometry;
  const { uv, skinWeight, skinIndex } = geometry.attributes;
  const cells = Array.from({ length: uv.count }, (_, v) => {
    let slot = 0;
    for (let j = 1; j < 4; j++) if (skinWeight.getComponent(v, j) > skinWeight.getComponent(v, slot)) slot = j;
    return {
      bone: body.skeleton.bones[skinIndex.getComponent(v, slot)].name,
      x: Math.floor(uv.getX(v) * 16),
      y: Math.floor(uv.getY(v) * 4),
    };
  });
  if (female) {
    const index = geometry.index;
    const kept: number[] = [];
    for (let i = 0; i < (index?.count ?? uv.count); i += 3) {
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
  const [x, y] = SHIRT_ATLAS[look.color];
  for (const [v, cell] of cells.entries()) {
    if (cell.y !== 1 || cell.x !== (female ? 5 : 1)) continue;
    if (cell.bone !== "torso" && !cell.bone.startsWith("arm-")) continue;
    uv.setXY(v, uv.getX(v) + (x - cell.x) / 16, uv.getY(v) + (y - cell.y) / 4);
  }
}
