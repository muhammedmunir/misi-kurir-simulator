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
  /** Rupa realistik pernah diukur terlalu perlahan dengan pelukis ini. */
  lambat?: boolean;
}

/** Sebab rupa realistik tidak sesuai pada peranti ini; `null` jika sesuai. */
export type SebabRingan = "perisian" | "telefon" | "lambat" | null;

const PERISIAN = /swiftshader|llvmpipe|softpipe|software|basic render/i;

export function sebabRingan({ pelukis, sentuh, lambat }: Peranti): SebabRingan {
  if (!pelukis || PERISIAN.test(pelukis)) return "perisian";
  if (sentuh) return "telefon";
  return lambat ? "lambat" : null;
}

export function pilihRupa(search: string, peranti?: Peranti): Rupa {
  const alamat = new URLSearchParams(search).get("rupa");
  if (alamat === "baharu" || alamat === "asas") return alamat;
  if (!peranti || !peranti.pelukis) return "asas";
  if (peranti.pilihan) return peranti.pilihan;
  return sebabRingan(peranti) ? "asas" : "baharu";
}

// v2: pilihan lama dibuat sebelum amaran wujud, jadi semua peranti bermula semula pada Automatik.
const KUNCI = "mks.rupa.v2";
const KUNCI_LAMBAT = "mks.rupa.lambat";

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

let pelukisIni: string | undefined;

export function bacaPeranti(): Peranti {
  if (pelukisIni === undefined) {
    const gl = document.createElement("canvas").getContext("webgl2");
    pelukisIni = gl ? namaPelukis(gl) : "";
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  let lambat = false;
  try {
    lambat = localStorage.getItem(KUNCI_LAMBAT) === pelukisIni;
  } catch {
    // Storan disekat: anggap belum pernah diukur.
  }
  return {
    pelukis: pelukisIni,
    sentuh: window.matchMedia?.("(pointer: coarse)").matches ?? false,
    pilihan: bacaPilihanRupa(),
    lambat,
  };
}

/** Nama pelukis disimpan, jadi ukuran ini tamat sendiri apabila pemain menghidupkan kad grafik lain. */
export function tandaLambat(): void {
  try {
    localStorage.setItem(KUNCI_LAMBAT, bacaPeranti().pelukis);
  } catch {
    // Storan disekat: ukuran dibuat semula pada lawatan seterusnya.
  }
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
