import { beforeEach, describe, expect, it } from "vitest";
import {
  HAD_KOMBO,
  HAD_XP,
  MASA_KOMBO,
  type Tunggangan,
  beriGaya,
  kosongkanGaya,
  langkahGaya,
  putusGaya,
  simpanGaya,
  tuntutGaya,
  useGaya,
  xpGaya,
} from "./gaya";

const DT = 1 / 30;
const asas: Tunggangan = { x: 0, z: 0, heading: 0, speed: 8, separuh: 0.4, puncak: 14 };
/** Kereta 1.8 x 4 m berpusat di (x, z). */
const kereta = (x: number, z: number) => ({ minX: x - 0.9, maxX: x + 0.9, minZ: z - 2, maxZ: z + 2 });

function lalu(sisi: number, speed = 8, hingga = 30) {
  for (let z = 0; z < hingga; z += speed * DT) langkahGaya({ ...asas, z, speed }, [kereta(sisi, 15)], DT);
}
function belok(jumlah: number, speed: number, saat = 1) {
  const n = Math.round(saat / DT);
  for (let i = 0; i <= n; i++) langkahGaya({ ...asas, heading: (jumlah * i) / n, speed }, [], DT);
  for (let i = 0; i < 5; i++) langkahGaya({ ...asas, heading: jumlah, speed }, [], DT);
}

describe("mata gaya", () => {
  beforeEach(kosongkanGaya);

  it("memberi mata sekali apabila menyelit rapat dan lepas dengan selamat", () => {
    lalu(1.9);
    expect(useGaya.getState()).toMatchObject({ kombo: 1, aksi: { jenis: "selit" } });
  });

  it("lebih rapat, lebih banyak mata", () => {
    lalu(2.6);
    const jauh = useGaya.getState().berjalan;
    kosongkanGaya();
    lalu(1.5);
    expect(useGaya.getState().berjalan).toBeGreaterThan(jauh);
  });

  it("tidak mengira kereta di lorong sebelah, atau pemain yang merangkak", () => {
    lalu(6);
    lalu(1.9, 2);
    expect(useGaya.getState().kombo).toBe(0);
  });

  it("tidak mengira kereta yang memotong pemain dari belakang", () => {
    for (let z = -15; z < 15; z += 0.4) langkahGaya({ ...asas, speed: 6 }, [kereta(1.9, z)], DT);
    expect(useGaya.getState().kombo).toBe(0);
  });

  it("mengira satu simpang yang diambil laju, bukan pusingan penuh atau simpang perlahan", () => {
    belok(Math.PI / 2, 8);
    expect(useGaya.getState().aksi?.jenis).toBe("selekoh");
    for (const [sudut, laju, saat] of [
      [Math.PI * 2, 8, 4],
      [Math.PI / 2, 3, 1],
      [0.5, 8, 0.5],
    ]) {
      kosongkanGaya();
      belok(sudut, laju, saat);
      expect(useGaya.getState().kombo).toBe(0);
    }
  });

  it("menggandakan mata mengikut kombo hingga hadnya", () => {
    for (let i = 0; i < HAD_KOMBO + 2; i++) beriGaya("selekoh", 10);
    expect(useGaya.getState()).toMatchObject({ kombo: HAD_KOMBO, berjalan: 10 * (1 + 2 + 3 + 4 + 5 + 5 + 5) });
  });

  it("menyimpan kombo selepas masanya tamat, dan melanggar hanya menghapuskan yang belum disimpan", () => {
    beriGaya("selit", 100);
    for (let t = 0; t <= MASA_KOMBO + DT; t += DT) langkahGaya(asas, [], DT);
    expect(useGaya.getState()).toMatchObject({ kombo: 0, simpanan: 100 });
    beriGaya("selit", 100);
    putusGaya();
    expect(useGaya.getState()).toMatchObject({ kombo: 0, berjalan: 0, simpanan: 100, putus: false });
    beriGaya("selit", 100);
    beriGaya("selit", 100);
    putusGaya();
    expect(useGaya.getState()).toMatchObject({ kombo: 0, berjalan: 0, simpanan: 100, putus: true });
  });

  it("menuntut XP sekali sahaja, dengan had", () => {
    beriGaya("selit", 300);
    expect(tuntutGaya()).toBe(2);
    expect(tuntutGaya()).toBe(0);
    expect(xpGaya(1e6)).toBe(HAD_XP);
    // Serahan paling murah memberi 25 XP: gaya tidak melebihi suku daripadanya.
    expect(HAD_XP / 25).toBeLessThanOrEqual(0.25);
  });
});

it("turun dari kenderaan menutup kombo dan menyimpan matanya", () => {
  kosongkanGaya();
  beriGaya("selekoh", 60);
  beriGaya("selekoh", 60);
  simpanGaya();
  expect(useGaya.getState()).toMatchObject({ kombo: 0, berjalan: 0, simpanan: 180, putus: false });
  simpanGaya();
  expect(useGaya.getState().simpanan).toBe(180);
  kosongkanGaya();
});
