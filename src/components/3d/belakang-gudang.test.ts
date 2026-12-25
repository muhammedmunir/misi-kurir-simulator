import { Box3, Vector3 } from "three";
import { afterEach, describe, expect, it } from "vitest";
import { belakangGudang } from "./belakang-gudang";
import { playerMutable } from "./player/state";

const kamera = (x: number, y: number, z: number) => ({ position: new Vector3(x, y, z) });
const pemain = (x: number, z: number) => playerMutable.pos.set(x, 0, z);
const pameran = new Box3(new Vector3(25, 0, 7), new Vector3(29, 2, 10.5));

describe("belakangGudang", () => {
  const asal = playerMutable.pos.clone();
  afterEach(() => void playerMutable.pos.copy(asal));

  it("dari alamat di belakang gudang, isi dan halaman depannya terlindung", () => {
    pemain(20, 67);
    expect(belakangGudang(kamera(22, 2.5, 72))).toBe(true);
    expect(belakangGudang(kamera(22, 2.5, 72), pameran)).toBe(true);
  });

  it("dari sisi, halaman depan kelihatan melepasi dinding", () => {
    pemain(90, 30);
    expect(belakangGudang(kamera(95, 2.5, 30), pameran)).toBe(false);
  });

  it("kamera tinggi melihat melepasi bumbung", () => {
    pemain(20, 30);
    expect(belakangGudang(kamera(20, 14, 34), pameran)).toBe(false);
  });

  it("pemain di dalam atau di depan: dinding mungkin lutsinar, jadi semuanya dilukis", () => {
    pemain(18, 16);
    expect(belakangGudang(kamera(18, 3, 30))).toBe(false);
    pemain(24, 9);
    expect(belakangGudang(kamera(24, 3, 30), pameran)).toBe(false);
  });
});
