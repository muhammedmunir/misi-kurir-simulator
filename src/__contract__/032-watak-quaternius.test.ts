/**
 * Pelan 032 — watak Quaternius sebagai lalai, dengan animasi CC0 sahaja. Ditulis oleh perancang.
 * C9 TIDAK boleh menyunting fail ini.
 *
 * Pemilik memilih set `quaternius` (2026-12-02). Model sedia ada di public/models/quaternius/ diabaikan git
 * kerana mengandungi klip Mixamo. Pakej ini menggantikan klip itu dengan animasi CC0 supaya model boleh
 * di-commit dan permainan berfungsi tanpa fail Mixamo tempatan.
 */
import { CHARACTER_SETS, useCharacterSet } from "@/components/3d/character-style";
import { describe, expect, it } from "vitest";

// Corak sama seperti kontrak 008: tsconfig tiada jenis Node, jadi node:fs diimport secara dinamik.
const NODE_FS = "node:fs";
type NodeFs = { readFileSync(path: string, enc: "utf8" | "latin1"): string };
const { readFileSync } = (await import(/* @vite-ignore */ NODE_FS)) as NodeFs;

const files = Object.values(CHARACTER_SETS.quaternius.urls).map((u) => `public${u}`);

// Pelan 038b (dipinda oleh perancang): pemilik meluluskan Kenney Mini Characters sebagai lalai (2026-12-06).
// Quaternius kekal sebagai pilihan melalui ?watak=quaternius, jadi semakan aset di bawah dikekalkan.
// Pelan 054c E (dipinda oleh perancang): pemilik mahu watak realistik seperti The Sims (2026-12-18),
// set `realistik` menjadi lalai. Mini kekal sebagai pilihan melalui ?watak=mini.
describe("set watak lalai", () => {
  it("lalai = realistik", () => {
    expect(useCharacterSet.getState().id).toBe("realistik");
  });

  it("aset realistik ada dan setiap satu <= 600 KB", () => {
    const urls = Object.values(CHARACTER_SETS.realistik.urls).map((u) => `public${u}`);
    expect(urls.length).toBeGreaterThanOrEqual(3);
    for (const f of urls) {
      const n = readFileSync(f, "latin1").length;
      expect(n).toBeGreaterThan(1000);
      expect(n).toBeLessThanOrEqual(600 * 1024);
    }
  });

  it("GLB Mini Characters wujud dan lesen CC0 Kenney disertakan", () => {
    const mini = Object.values(CHARACTER_SETS.mini.urls).map((u) => `public${u}`);
    expect(mini.length).toBeGreaterThanOrEqual(3);
    for (const f of mini) expect(readFileSync(f, "latin1").length).toBeGreaterThan(1000);
    const license = readFileSync("public/models/mini-characters/LICENSE.txt", "utf8");
    expect(license).toMatch(/Kenney/);
    expect(license).toMatch(/CC0|Creative Commons Zero/i);
  });
});

describe("model quaternius di-commit dan bebas Mixamo", () => {
  it("public/models/quaternius/ tidak lagi diabaikan; public/models/mixamo/ kekal diabaikan", () => {
    const ignore = readFileSync(".gitignore", "utf8");
    expect(ignore).not.toMatch(/^public\/models\/quaternius\/?$/m);
    expect(ignore).toMatch(/^public\/models\/mixamo\/$/m);
  });

  it("setiap GLB quaternius wujud dan tiada nama tulang/trek atau penjana Mixamo", () => {
    expect(files.length).toBeGreaterThanOrEqual(3);
    for (const f of files) {
      const text = readFileSync(f, "latin1").toLowerCase();
      expect(text.includes("mixamo"), `${f} mengandungi 'mixamo'`).toBe(false);
    }
  });

  // Semakan bait sahaja tidak membuktikan asal-usul (nama trek boleh ditukar semasa penukaran).
  // SOURCES.md merekod URL rasmi dan lesen CC0 bagi model DAN animasi; perancang menyemaknya secara manual.
  it("public/models/quaternius/SOURCES.md merekod sumber CC0 model dan animasi", () => {
    const src = readFileSync("public/models/quaternius/SOURCES.md", "utf8");
    expect(src).toMatch(/CC0/);
    expect(src).toMatch(/https?:\/\/\S+/);
    expect(src.toLowerCase()).toMatch(/anim/);
    expect(src.toLowerCase()).not.toMatch(/mixamo/);
  });
});
