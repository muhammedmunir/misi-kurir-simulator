import * as THREE from "three";
import { afterEach, expect, it, vi } from "vitest";
import { pengurus } from "../bahan";
import { bahanBangunan } from "./bahan-bangunan";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const SISI = 512;
const konteks = {
  drawImage: () => {},
  getImageData: () => ({ data: new Uint8ClampedArray(SISI * SISI * 4).fill(9) }),
} as unknown as CanvasRenderingContext2D;

/** Bina bahan dengan pemuat palsu; `gagal` memutuskan sama ada satu percubaan gagal. */
function bina(gagal: (url: string, cubaan: number) => boolean) {
  vi.useFakeTimers();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(konteks as never);
  const cubaan = new Map<string, number>();
  vi.spyOn(THREE.ImageLoader.prototype, "load").mockImplementation((url, siap, _maju, ralat) => {
    const n = cubaan.get(url) ?? 0;
    cubaan.set(url, n + 1);
    pengurus.itemStart(url);
    setTimeout(() => {
      if (gagal(url, n)) ralat?.(new Event("error"));
      else siap?.({} as HTMLImageElement);
      pengurus.itemEnd(url);
    }, 10);
    return {} as HTMLImageElement;
  });
  const siap = vi.fn();
  pengurus.onLoad = siap;
  const b = bahanBangunan();
  const p = { uniforms: {}, vertexShader: "", fragmentShader: "" };
  b.bahan.onBeforeCompile(p as never, null as never);
  const { fotoWarna, fotoNormal } = p.uniforms as Record<string, { value: THREE.DataArrayTexture }>;
  return { buang: b.buang, warna: fotoWarna.value, normal: fotoNormal.value, siap };
}

const piksel = (t: THREE.DataArrayTexture, lapis: number) => {
  const mula = lapis * SISI * SISI * 4;
  return [...(t.image.data as Uint8Array).slice(mula, mula + 3)];
};

it("gambar yang gagal sekali dicuba semula sementara skrin pembuka menunggu", () => {
  const { buang, warna, normal, siap } = bina((url, n) => url.includes("clay_roof_tiles_02_Diffuse") && n === 0);
  vi.advanceTimersByTime(20);
  expect(normal.version).toBeGreaterThan(0);
  expect(warna.version).toBe(0);
  expect(siap).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1000);
  expect(warna.version).toBeGreaterThan(0);
  expect(piksel(warna, 2)).toEqual([9, 9, 9]);
  expect(siap).toHaveBeenCalledTimes(1);
  buang();
});

it("gambar yang terus gagal tidak menahan lapisan lain", () => {
  const { buang, warna, normal, siap } = bina((url) => /painted_plaster_wall/.test(url));
  vi.advanceTimersByTime(10_000);
  expect(warna.version).toBeGreaterThan(0);
  expect(normal.version).toBeGreaterThan(0);
  expect(piksel(warna, 0)).toEqual([128, 128, 128]);
  expect(piksel(normal, 0)).toEqual([128, 128, 255]);
  expect(piksel(normal, 1)).toEqual([9, 9, 9]);
  expect(siap).toHaveBeenCalledTimes(1);
  buang();
});
