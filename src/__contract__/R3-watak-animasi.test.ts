/**
 * Kontrak Pelan R3: semua orang dalam rupa baharu berkongsi satu rangka dan satu set klip, saiz muat turun terkawal,
 * dan rupa asas tidak memuatkan apa-apa daripadanya.
 * Ditulis oleh perancang.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

const DIR = "public/aset/orang/";
const fail = readdirSync(DIR).filter((f) => f.endsWith(".glb"));
const watak = fail.filter((f) => !f.startsWith("gerak-"));

interface Gltf {
  nodes: { name?: string }[];
  animations?: { name: string }[];
  scenes: { extras?: { klip?: Record<string, { laju: number; pijak: number[][] }> } }[];
}
function bacaJson(nama: string): Gltf {
  const b = readFileSync(DIR + nama);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString("utf8"));
}

const KLIP =
  "diam toleh jalan santai lari duduk cakap dengar lambai telefon mesej minum ketuk silang jatuh bangun".split(" ");
const TULANG = "pelvis spine head neck".split(" ");
const SISI = "shoulder elbow wrist hip knee ankle toe clavicle".split(" ");

describe("watak dan klip", () => {
  it("setiap watak mempunyai rangka yang sama supaya IK, bungkusan dan kenderaan boleh digunakan", () => {
    expect(watak.length).toBe(24);
    const perlu = [...TULANG, ...SISI.flatMap((n) => [`${n}1`, `${n}-1`])];
    for (const f of watak) {
      const ada = new Set(bacaJson(f).nodes.map((n) => n.name));
      expect(
        perlu.filter((n) => !ada.has(n)),
        f,
      ).toEqual([]);
    }
  });

  it("set lelaki dan perempuan mempunyai semua klip dan kelajuan langkah", () => {
    for (const f of ["gerak-l.glb", "gerak-p.glb"]) {
      const g = bacaJson(f);
      expect(new Set(g.animations?.map((a) => a.name)), f).toEqual(new Set(KLIP));
      const info = g.scenes[0].extras?.klip ?? {};
      expect(info.jalan.laju).toBeGreaterThan(1);
      expect(info.jalan.laju).toBeLessThan(1.5);
      expect(info.lari.laju).toBeGreaterThan(3);
      for (const [a, b] of info.jalan.pijak) expect(b - a).toBeGreaterThan(0.4);
    }
  });

  it("semua watak dan klip di bawah 12 MB, satu watak di bawah 0.8 MB", () => {
    const saiz = fail.map((f) => statSync(DIR + f).size);
    expect(saiz.reduce((a, b) => a + b) / 1048576).toBeLessThan(12);
    for (const f of watak) expect(statSync(DIR + f).size / 1048576, f).toBeLessThan(0.8);
  });

  it("sumber dan lesen watak direkodkan", () => {
    const lesen = readFileSync("public/aset/LICENSE.txt", "utf8");
    expect(lesen).toMatch(/orang\//);
    expect(lesen).toMatch(/Rocketbox/);
    expect(lesen).toMatch(/Quaternius/);
  });
});

describe("rupa asas", () => {
  it("memuatkan watak baharu melalui import malas sahaja", () => {
    const babak = readFileSync("src/components/GameScene3D.tsx", "utf8");
    for (const n of ["OrangAwam", "Penerima"])
      expect(babak).toMatch(new RegExp(`lazy\\(\\(\\) => import\\("\\./3d/realistik/${n}"\\)\\)`));
    expect(babak).toMatch(/<Receiver \/>/);
    expect(babak).toMatch(/<Pedestrians /);
  });
});
