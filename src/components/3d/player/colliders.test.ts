import { expect, it } from "vitest";
import { resolveCircle } from "../world-collision";
import { COLLIDERS, buangPelanggar, tambahPelanggar } from "./colliders";

it("perabot yang dibuang tidak lagi menghalang", () => {
  const asal = [...COLLIDERS];
  const kotak = [{ minX: 24.3, maxX: 25.1, minZ: 15.4, maxZ: 21.2 }];
  const halang = () => resolveCircle({ x: 24.7, z: 18 }, 0.3, COLLIDERS).hit;
  expect(halang()).toBe(false);
  tambahPelanggar(kotak);
  tambahPelanggar(kotak);
  expect(halang()).toBe(true);
  buangPelanggar(kotak);
  expect(halang()).toBe(false);
  buangPelanggar(kotak);
  expect(COLLIDERS).toEqual(asal);
});
