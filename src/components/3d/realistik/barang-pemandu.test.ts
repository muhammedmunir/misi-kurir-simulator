import { expect, it } from "vitest";
import { Ayunan } from "./barang-pemandu";

const jalan = (a: Ayunan, saat: number, laju: (t: number) => number, haluan: (t: number) => number) => {
  for (let t = 0; t < saat; t += 1 / 60) a.kemas(1 / 60, laju(t), haluan(t));
};

it("wau tergantung diam apabila kenderaan bergerak lurus dengan laju tetap", () => {
  const a = new Ayunan();
  jalan(
    a,
    3,
    () => 12,
    () => 1,
  );
  expect(Math.abs(a.x) + Math.abs(a.z)).toBeLessThan(1e-3);
});

it("brek mengayunnya ke hadapan dan selekoh kiri mengayunnya ke kanan", () => {
  const a = new Ayunan();
  jalan(
    a,
    0.3,
    (t) => 12 - t * 6,
    () => 0,
  );
  expect(a.z).toBeGreaterThan(0.02);
  const b = new Ayunan();
  // Haluan bertambah ialah belok ke kiri (+x), jadi wau tertinggal ke -x.
  jalan(
    b,
    0.3,
    () => 10,
    (t) => t * 0.5,
  );
  expect(b.x).toBeLessThan(-0.02);
});

it("kenderaan yang dialihkan ke tempat lain tidak menghentak wau", () => {
  const a = new Ayunan();
  a.kemas(1 / 60, 10, 0);
  a.kemas(1 / 60, 0, 3);
  expect(Math.abs(a.x) + Math.abs(a.z)).toBeLessThan(1e-6);
});
