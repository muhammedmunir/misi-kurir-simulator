/**
 * Kontrak Pelan R7: orang di kedai, haiwan dan cuaca dekat hanyalah lukisan. Tiada pelanggar, simpanan atau data online
 * yang berubah, dan rupa asas tidak menyentuhnya. Ditulis oleh perancang.
 */
import { readFileSync } from "node:fs";
import { binaBangunan } from "@/components/3d/realistik/bangunan/jenis";
import { susunBangunan } from "@/components/3d/realistik/bangunan/susun-bangunan";
import { susunIndustri } from "@/components/3d/realistik/bangunan/susun-industri";
import { ayam, kucing, kucingDuduk, merpati } from "@/components/3d/realistik/bentuk-haiwan";
import { semaiHaiwan } from "@/components/3d/realistik/haiwan";
import { tinggiPermukaan } from "@/components/3d/realistik/peta-tanah";
import { letakTempat, tempatOrang } from "@/components/3d/realistik/tempat-orang";
import { onGrass } from "@/components/3d/surface-lift";
import { Matrix4 } from "three";
import { describe, expect, it } from "vitest";

const semua = [...susunBangunan(), ...susunIndustri()];
const susunan = [...new Map(semua.map((b) => [b.kunci, b])).values()]
  .map((b) => ({ b, isi: binaBangunan(b.resipi, b.saiz, b.benih, true) }))
  .filter(({ isi }) => isi.tempat.length > 0);
for (const b of semua) {
  const bina = susunan.find((s) => s.b.kunci === b.kunci);
  const m = new Matrix4().makeRotationY(b.rotY).setPosition(b.x, 0, b.z);
  for (const t of bina?.isi.tempat ?? []) tempatOrang.push(letakTempat(t, m));
}

describe("orang di kedai", () => {
  it("bandar mempunyai kerusi dan penjaga kaunter", () => {
    expect(tempatOrang.filter((t) => t.jenis.startsWith("duduk")).length).toBeGreaterThan(20);
    expect(tempatOrang.filter((t) => t.jenis === "penjaga").length).toBeGreaterThan(4);
  });

  it.each(susunan.map((s) => [s.b.kunci, s] as const))("tiada orang berdiri di dalam perabot: %s", (_, { isi }) => {
    const p = isi.geometri.attributes.position;
    for (const { jenis, matriks } of isi.tempat) {
      if (jenis.startsWith("duduk")) continue;
      const [x, y, z] = [matriks.elements[12], matriks.elements[13], matriks.elements[14]];
      let dekat = 9;
      for (let i = 0; i < p.count; i++)
        if (p.getY(i) > y + 0.5 && p.getY(i) < y + 1.6)
          dekat = Math.min(dekat, Math.hypot(p.getX(i) - x, p.getZ(i) - z));
      expect(dekat).toBeGreaterThan(0.16);
    }
  });

  it("jarak dekat dan jauh menandakan tempat yang sama", () => {
    for (const { b, isi } of susunan)
      expect(binaBangunan(b.resipi, b.saiz, b.benih, false).tempat).toHaveLength(isi.tempat.length);
  });
});

describe("haiwan", () => {
  it.each([
    ["kucing", kucing, 0.4],
    ["kucing duduk", kucingDuduk, 0.4],
    ["ayam", ayam, 0.42],
    ["merpati", merpati, 0.22],
  ] as const)("%s: saiz sebenar, tapak di tanah, ringan", (_, bina, tinggi) => {
    const g = bina();
    g.computeBoundingBox();
    expect(g.boundingBox?.min.y).toBeGreaterThan(-0.012);
    expect(g.boundingBox?.min.y).toBeLessThan(0.012);
    expect(g.boundingBox?.max.y).toBeLessThan(tinggi);
    expect((g.index?.count ?? 0) / 3).toBeLessThan(12000);
    for (const n of ["position", "normal", "color", "sendi"])
      expect((g.attributes[n].array as Float32Array).every(Number.isFinite)).toBe(true);
  });

  it("setiap kawasan berada di dalam blok, bukan di atas jalan", () => {
    const senarai = semaiHaiwan();
    expect(new Set(senarai.map((h) => h.jenis)).size).toBe(3);
    for (const { rumah: r } of senarai)
      for (let a = 0; a < 6.28; a += 0.4)
        expect(tinggiPermukaan(r.x + Math.sin(a) * r.r, r.z + Math.cos(a) * r.r)).not.toBeCloseTo(0.03, 3);
  });
});

it("rupa asas: tiada rumput berbunyi dan dunia permainan tidak mengenali R7", () => {
  expect(onGrass(0, 0)).toBe(false);
  for (const f of ["world/pedestrians.ts", "store/gamestate.ts", "components/3d/player/foot.ts"])
    expect(readFileSync(`src/${f}`, "utf8")).not.toMatch(/haiwan|tempat-orang|payung/i);
});
