import { ACARA } from "@/acara/acara";
import { type Musim, NAMA_MUSIM, mulaMusim } from "@/world/musim";
import { afterAll, beforeAll, expect, it } from "vitest";
import { buatDataran } from "./index";
import { JENIS, TINGKAT } from "./pembina";

const MUSIM = Object.keys(NAMA_MUSIM) as Musim[];
beforeAll(() => mulaMusim("?musim=krismas", false));
afterAll(() => mulaMusim("", true));

it("setiap musim ada acaranya", () => expect(Object.keys(ACARA).sort()).toEqual([...MUSIM].sort()));

it.each([...MUSIM, "pasar"] as const)(
  "Dataran %s: normal sah, satu tingkat bagi setiap alamat, dan ringan untuk telefon",
  (musim) => {
    const { jejaring } = buatDataran(musim);
    const { position, normal, tanda } = jejaring.geometry.attributes;
    let rosak = 0;
    for (let i = 0; i < normal.count; i++) {
      const n = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
      if (!(n > 0.5) || !Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i))) rosak++;
    }
    expect(rosak).toBe(0);
    const lampu = new Set<number>();
    let bintang = 0;
    let percik = 0;
    let luar = 0;
    for (let i = 0; i < tanda.count; i++) {
      const jenis = tanda.getX(i);
      const jauh = Math.hypot(position.getX(i), position.getZ(i));
      if (jenis === JENIS.lampu && tanda.getY(i) >= 0 && tanda.getY(i) < TINGKAT) lampu.add(tanda.getY(i));
      if (jenis === JENIS.bintang) bintang++;
      // Percikan tersimpan di puncak sehingga acara ditutup.
      if (jenis === JENIS.percik) percik = Math.max(percik, jauh);
      // Di bawah paras kepala semuanya berada di dalam pelanggar 3.5 m, kecuali tapak dan turapan.
      if (jenis !== JENIS.lantai && position.getY(i) > 0.5 && position.getY(i) < 1.9) luar = Math.max(luar, jauh);
    }
    expect([...lampu].sort()).toEqual(Array.from({ length: TINGKAT }, (_, i) => i));
    expect(bintang).toBeGreaterThan(0);
    expect(percik).toBeLessThan(0.01);
    expect(luar).toBeLessThan(2.7);
    expect(position.count / 3).toBeLessThan(15_000);
  },
);
