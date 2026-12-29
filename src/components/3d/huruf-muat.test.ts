import { expect, it } from "vitest";
import { pasangHuruf } from "./huruf-muat";

const kanvas = (nisbah: number) => {
  let ukuran = 0;
  const c = {
    font: "",
    measureText: (t: string) => {
      ukuran++;
      return { width: Math.round(Number.parseInt(c.font) * nisbah * t.length) };
    },
  };
  return { c: c as unknown as CanvasRenderingContext2D, kira: () => ukuran };
};

it("memberi saiz yang sama seperti mencuba setiap saiz, dengan beberapa ukuran sahaja", () => {
  for (const nisbah of [0.3, 0.41, 0.47, 0.62])
    for (const teks of ["KOPI", "Kedai Runcit Pak Din", "Hantar hari ini, sampai hari ini juga"]) {
      let betul = 210;
      while (Math.round(betul * nisbah * teks.length) > 934) betul--;
      const { c, kira } = kanvas(nisbah);
      pasangHuruf(c, teks, 210, 934, (s) => `${s}px Ujian`);
      expect(c.font).toBe(`${betul}px Ujian`);
      expect(kira()).toBeLessThan(6);
    }
});
