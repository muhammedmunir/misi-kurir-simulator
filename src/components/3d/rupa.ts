/**
 * Rupa dunia. "baharu" ialah dunia realistik; "asas" ialah rupa ringan untuk telefon dan komputer tanpa GPU.
 * Susunan bandar, pelanggaran, alamat, simpanan dan bilik online dikongsi oleh kedua-duanya.
 */
export type Rupa = "asas" | "baharu";
export interface Peranti {
  /** Nama pelukis WebGL; kosong apabila WebGL2 tiada. */
  pelukis: string;
  /** Skrin sentuh sebagai penuding utama. */
  sentuh: boolean;
  /** Pilihan pemain dalam Tetapan, jika ada. */
  pilihan?: Rupa | null;
}

const PERISIAN = /swiftshader|llvmpipe|softpipe|software|basic render/i;

export function pilihRupa(search: string, peranti?: Peranti): Rupa {
  const alamat = new URLSearchParams(search).get("rupa");
  if (alamat === "baharu" || alamat === "asas") return alamat;
  if (!peranti || !peranti.pelukis) return "asas";
  if (peranti.pilihan) return peranti.pilihan;
  return peranti.sentuh || PERISIAN.test(peranti.pelukis) ? "asas" : "baharu";
}

const KUNCI = "mks.rupa.v1";

export function bacaPilihanRupa(): Rupa | null {
  try {
    const nilai = localStorage.getItem(KUNCI);
    return nilai === "asas" || nilai === "baharu" ? nilai : null;
  } catch {
    return null;
  }
}

/** Berkuat kuasa selepas halaman dimuat semula. `null` = automatik. */
export function simpanPilihanRupa(rupa: Rupa | null): void {
  try {
    if (rupa) localStorage.setItem(KUNCI, rupa);
    else localStorage.removeItem(KUNCI);
  } catch {
    // Storan disekat: rupa automatik terus dipakai.
  }
}

type Konteks = WebGLRenderingContext | WebGL2RenderingContext;

function namaPelukis(gl: Konteks): string {
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "");
}

/** CPU melukis bagi pihak GPU: setiap bacaan tekstur mahal. */
export function pelukisPerisian(gl: Konteks): boolean {
  return PERISIAN.test(namaPelukis(gl));
}

function bacaPeranti(): Peranti {
  const gl = document.createElement("canvas").getContext("webgl2");
  const pelukis = gl ? namaPelukis(gl) : "";
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return { pelukis, sentuh: window.matchMedia?.("(pointer: coarse)").matches ?? false, pilihan: bacaPilihanRupa() };
}

function rupaHalaman(): Rupa {
  if (typeof window === "undefined") return "asas";
  // Alamat yang jelas tidak memerlukan konteks WebGL tambahan.
  if (/[?&]rupa=(?:baharu|asas)\b/.test(window.location.search)) return pilihRupa(window.location.search);
  try {
    return pilihRupa(window.location.search, bacaPeranti());
  } catch {
    return "asas";
  }
}

/** Tetap sepanjang halaman: kabus rupa baharu mengubah shader global Three.js. */
export const RUPA_BAHARU = rupaHalaman() === "baharu";
