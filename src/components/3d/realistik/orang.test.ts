import { readFileSync, readdirSync } from "node:fs";
import type * as THREE from "three";
import { describe, expect, it } from "vitest";
import { VARIAN_RUPA, VARIAN_WATAK, bilanganMimik, contohWatak } from "./orang";

const FOLDER = [
  ["public/aset/orang/", VARIAN_WATAK],
  ["public/aset/kepala/", VARIAN_RUPA],
] as const;

describe("contoh shader watak", () => {
  it("meliputi setiap gabungan bahan dan mimik dalam model orang", () => {
    for (const [folder, varian] of FOLDER)
      for (const fail of readdirSync(folder).filter((f) => f.endsWith(".glb") && !f.startsWith("gerak"))) {
        const b = readFileSync(folder + fail);
        const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
        for (const m of g.meshes)
          for (const p of m.primitives) {
            const jenis: string = g.materials[p.material].name;
            expect((varian as Record<string, readonly number[]>)[jenis], `${fail} ${jenis}`).toContain(
              bilanganMimik(jenis, p.targets?.length ?? 0),
            );
          }
      }
  });

  it("memberi satu mesh berbayang bagi setiap varian", () => {
    const mesh = contohWatak().children as THREE.SkinnedMesh[];
    expect(mesh).toHaveLength(
      [
        VARIAN_WATAK.badan,
        VARIAN_WATAK.kepala,
        VARIAN_WATAK.rambut,
        VARIAN_RUPA.badan,
        VARIAN_RUPA.kepala,
        VARIAN_RUPA.rambut,
      ].flat().length,
    );
    expect(mesh.every((m) => m.isSkinnedMesh && m.castShadow)).toBe(true);
  });
});
