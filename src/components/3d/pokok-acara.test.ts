import { mulaMusim } from "@/world/musim";
import { afterAll, beforeAll, expect, it } from "vitest";
import { TINGKAT, buatPokok } from "./pokok-acara";

beforeAll(() => mulaMusim("?musim=krismas", false));
afterAll(() => mulaMusim("", true));

it("pokok acara: setiap normal sah, satu tingkat bagi setiap alamat, dan ringan untuk telefon", () => {
  const { jejaring } = buatPokok();
  const { position, normal, tanda } = jejaring.geometry.attributes;
  let rosak = 0;
  for (let i = 0; i < normal.count; i++) {
    const n = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
    if (!(n > 0.5) || !Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i))) rosak++;
  }
  expect(rosak).toBe(0);
  const tingkat = new Set<number>();
  for (let i = 0; i < tanda.count; i++) if (tanda.getX(i) === 1) tingkat.add(tanda.getY(i));
  expect([...tingkat].sort()).toEqual(Array.from({ length: TINGKAT }, (_, i) => i));
  expect(position.count / 3).toBeLessThan(15_000);
  // Percikan tersimpan di bintang sehingga ia dinyalakan.
  let jauh = 0;
  for (let i = 0; i < tanda.count; i++)
    if (tanda.getX(i) === 4) jauh = Math.max(jauh, Math.hypot(position.getX(i), position.getZ(i)));
  expect(jauh).toBeLessThan(0.01);
});
