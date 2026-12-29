import * as THREE from "three";
import { TELEFON_JIMAT } from "../rupa";

/** Sisi terpanjang tekstur pada telefon bermemori kecil. Separuh sisi memakai suku memori GPU. */
const HAD = 512;
/** Gambar 768 ke bawah (orang dan pakaian) dikecilkan ke sini; dari jarak permainan bezanya tidak ketara. */
const HAD_KECIL = 384;

export function saizJimat(w: number, h: number): [number, number] {
  const sisi = Math.max(w, h);
  if (sisi <= 512) return [w, h];
  // Atlas lebar seperti langit kekal dua kali ganda supaya awan tidak berpetak.
  const had = sisi >= 2048 ? HAD * 2 : sisi >= 1024 ? HAD : HAD_KECIL;
  const k = had / sisi;
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

/** Gambar untuk `Texture.image`. Kanvas dipakai kerana Three.js tidak membalikkan `ImageBitmap`. */
export function kecilkan(gambar: HTMLImageElement): HTMLImageElement | HTMLCanvasElement {
  if (!TELEFON_JIMAT) return gambar;
  const [w, h] = saizJimat(gambar.naturalWidth, gambar.naturalHeight);
  if (w === gambar.naturalWidth) return gambar;
  const kanvas = document.createElement("canvas");
  kanvas.width = w;
  kanvas.height = h;
  const c = kanvas.getContext("2d");
  if (!c) return gambar;
  c.imageSmoothingQuality = "high";
  c.drawImage(gambar, 0, 0, w, h);
  return kanvas;
}

/** Tekstur di dalam fail GLB dikecilkan sebaik sahaja dinyahkod, sebelum dimuat ke GPU. */
export function pasangTeksturJimat(prototaip = THREE.ImageBitmapLoader.prototype) {
  const asal = prototaip.load;
  prototaip.load = function (url, siap, kemajuan, gagal) {
    return asal.call(
      this,
      url,
      (penuh) => {
        const [w, h] = saizJimat(penuh.width, penuh.height);
        if (w === penuh.width) return siap?.(penuh);
        createImageBitmap(penuh, {
          resizeWidth: w,
          resizeHeight: h,
          resizeQuality: "medium",
          premultiplyAlpha: "none",
          colorSpaceConversion: "none",
        }).then(
          (kecil) => {
            penuh.close();
            siap?.(kecil);
          },
          () => siap?.(penuh),
        );
      },
      kemajuan,
      gagal,
    );
  };
}

if (TELEFON_JIMAT) pasangTeksturJimat();
