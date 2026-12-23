import { expect, it } from "vitest";
import { TAHAP_GUDANG, bezaGudang, nomborTahap, tahapGudang } from "./naik-gudang";

it("setiap tahap lebih mahal, tidak pernah lebih teruk, dan membawa sekurang-kurangnya satu perubahan", () => {
  for (let i = 1; i < TAHAP_GUDANG.length; i++) {
    const [a, b] = [TAHAP_GUDANG[i - 1], TAHAP_GUDANG[i]];
    expect(b.harga).toBeGreaterThan(a.harga);
    expect(b.tambahan).toBeGreaterThanOrEqual(a.tambahan);
    expect(b.ekspres).toBeGreaterThanOrEqual(a.ekspres);
    expect(bezaGudang(a, b).length).toBeGreaterThan(0);
  }
});

it("simpanan lama dan nilai rosak kembali ke julat sah", () => {
  expect(nomborTahap(null)).toBe(0);
  expect(nomborTahap({})).toBe(0);
  for (const rosak of [Number.NaN, 1.5, "3", null]) expect(nomborTahap({ gudang: rosak as number })).toBe(0);
  expect(nomborTahap({ gudang: 99 })).toBe(TAHAP_GUDANG.length - 1);
  expect(tahapGudang({ gudang: -4 }).harga).toBe(0);
});
