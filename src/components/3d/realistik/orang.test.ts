import { readFileSync, readdirSync } from "node:fs";
import type * as THREE from "three";
import { describe, expect, it } from "vitest";
import { VARIAN_WATAK, contohWatak } from "./orang";

const FOLDER = "public/aset/orang/";

describe("contoh shader watak", () => {
  it("meliputi setiap gabungan bahan dan mimik dalam model orang", () => {
    for (const fail of readdirSync(FOLDER).filter((f) => f.endsWith(".glb") && !f.startsWith("gerak"))) {
      const b = readFileSync(FOLDER + fail);
      const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
      for (const m of g.meshes)
        for (const p of m.primitives) {
          const jenis = g.materials[p.material].name as keyof typeof VARIAN_WATAK;
          expect(VARIAN_WATAK[jenis], `${fail} ${jenis}`).toContain(p.targets?.length ?? 0);
        }
    }
  });

  it("memberi satu mesh berbayang bagi setiap varian", () => {
    const mesh = contohWatak().children as THREE.SkinnedMesh[];
    expect(mesh).toHaveLength(Object.values(VARIAN_WATAK).flat().length);
    expect(mesh.every((m) => m.isSkinnedMesh && m.castShadow)).toBe(true);
  });
});
