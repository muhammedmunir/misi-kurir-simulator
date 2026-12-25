import { beforeEach, expect, it } from "vitest";
import { JEDA_AJAK, JEDA_JAWAB, alamatSokongan, bolehAjak, tangguhAjakan } from "./sokongan";

it("pautan sokongan hanya wujud bagi alamat HTTPS yang sah", () => {
  expect(alamatSokongan("")).toBeNull();
  expect(alamatSokongan("ko-fi.com/contoh")).toBeNull();
  expect(alamatSokongan("http://ko-fi.com/contoh")).toBeNull();
  expect(alamatSokongan("javascript:alert(1)")).toBeNull();
  expect(alamatSokongan("https://ko-fi.com/contoh")).toBe("https://ko-fi.com/contoh");
});

beforeEach(() => localStorage.clear());

it("ajakan muncul hanya selepas hari yang baik, dan tidak berulang sebelum jedanya tamat", () => {
  const baik = { hari: 3, parsel: 5, hilang: 0, denda: 0 };
  const kini = 1_000_000;
  expect(bolehAjak(baik, kini)).toBe(true);
  for (const kurang of [{ hari: 2 }, { parsel: 4 }, { hilang: 1 }, { denda: 1 }])
    expect(bolehAjak({ ...baik, ...kurang }, kini)).toBe(false);
  for (const jeda of [JEDA_AJAK, JEDA_JAWAB]) {
    tangguhAjakan(jeda, kini);
    expect(bolehAjak(baik, kini + jeda - 1)).toBe(false);
    expect(bolehAjak(baik, kini + jeda)).toBe(true);
  }
});
