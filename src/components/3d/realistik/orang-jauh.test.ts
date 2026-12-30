import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const json = (fail: string) => {
  const b = readFileSync(fail);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
};

describe("jaring tunggal orang jauh", () => {
  const g = json("public/aset/orang-jauh/semua.glb");
  const ada = new Set(g.meshes.map((m: { name: string }) => m.name));

  it("mempunyai setiap orang awam dan pelanggan yang dipasang di dunia", () => {
    for (const fail of ["OrangAwam", "Pelanggan"]) {
      const kod = readFileSync(`src/components/3d/realistik/${fail}.tsx`, "utf8");
      const nama = kod.match(/"(?:awam|terima|chef)-[lp]\d?"/g) ?? [];
      expect(nama.length).toBeGreaterThan(5);
      for (const n of nama) expect(ada, n).toContain(n.replaceAll('"', ""));
    }
  });

  it("kekal ringan dan tanpa tekstur", () => {
    for (const m of g.meshes) {
      const { attributes: a, indices } = m.primitives[0];
      expect(g.accessors[indices].count / 3, m.name).toBeLessThan(4200);
      expect(Object.keys(a).sort()).toEqual(["COLOR_0", "JOINTS_0", "NORMAL", "POSITION", "WEIGHTS_0"]);
    }
    expect(readFileSync("public/aset/orang-jauh/semua.glb").length).toBeLessThan(1_150_000);
  });
});
