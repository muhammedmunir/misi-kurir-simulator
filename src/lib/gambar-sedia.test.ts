import { afterEach, expect, it, vi } from "vitest";
import { assetUrl } from "./asset-url";
import { alamatGambar, sediaGambar } from "./gambar-sedia";

afterEach(() => vi.unstubAllGlobals());

it("gambar yang sudah dimuat dipaparkan daripada memori, dengan atau tanpa garis miring di depan", async () => {
  const fetch = vi.fn(async () => new Response("gambar"));
  vi.stubGlobal("fetch", fetch);
  URL.createObjectURL = () => "blob:satu";
  expect(alamatGambar("aset/satu.webp")).toBe(assetUrl("aset/satu.webp"));
  await sediaGambar("/aset/satu.webp");
  await sediaGambar("aset/satu.webp");
  expect(alamatGambar("aset/satu.webp")).toBe("blob:satu");
  expect(alamatGambar("/aset/satu.webp")).toBe("blob:satu");
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("gambar yang gagal dimuat menggunakan alamat asal tanpa menghentikan skrin pembuka", async () => {
  vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
  await sediaGambar("aset/dua.webp");
  vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("terputus")));
  await sediaGambar("aset/dua.webp");
  expect(alamatGambar("aset/dua.webp")).toBe(assetUrl("aset/dua.webp"));
});
