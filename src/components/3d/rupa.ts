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
  /** Rupa realistik pernah diukur terlalu perlahan, atau pernah menutup halaman, dengan pelukis ini. */
  lambat?: boolean;
  /** Memori peranti dalam GB, jika pelayar memberitahu. */
  memori?: number;
  /** Pemain menghidupkan penjimatan data; aset realistik kira-kira 25 MB. */
  jimat?: boolean;
}

/** Sebab rupa realistik tidak sesuai pada peranti ini; `null` jika sesuai. */
export type SebabRingan = "perisian" | "telefon" | "lambat" | null;

const PERISIAN = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** GPU telefon kelas pertengahan ke atas: Adreno 640+, 710+ dan 8xx, Mali G76 ke atas, Xclipse, atau Apple. */
const TELEFON_KUAT =
  /Apple|Immortalis|Xclipse|Adreno[^\d]*(?:6[4-9]\d|7[1-9]\d|8\d\d)|Mali-G(?:7[6-9](?!\d)|6[1-9]\d|7[1-9]\d|9\d\d)/i;

export function sebabRingan({ pelukis, sentuh, lambat, memori = 8, jimat }: Peranti): SebabRingan {
  if (!pelukis || PERISIAN.test(pelukis)) return "perisian";
  if (sentuh && (jimat || memori < 4 || !TELEFON_KUAT.test(pelukis))) return "telefon";
  return lambat ? "lambat" : null;
}

/** Rupa realistik penuh memakai lebih 700 MB tekstur; telefon ini perlu tekstur yang dikecilkan. */
export function teksturJimat({ pelukis, sentuh, memori = 8 }: Peranti): boolean {
  return sentuh && (memori <= 4 || !TELEFON_KUAT.test(pelukis));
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
const KUNCI_CUBA = "mks.rupa.cuba";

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

const skrinSentuh = () => typeof window !== "undefined" && (window.matchMedia?.("(pointer: coarse)").matches ?? false);

let pelukisIni: string | undefined;

export function bacaPeranti(): Peranti {
  if (pelukisIni === undefined) {
    const gl = document.createElement("canvas").getContext("webgl2");
    pelukisIni = gl ? namaPelukis(gl) : "";
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  let lambat = false;
  try {
    lambat = localStorage.getItem(KUNCI_LAMBAT) === pelukisIni;
  } catch {
    // Storan disekat: anggap belum pernah diukur.
  }
  return {
    pelukis: pelukisIni,
    sentuh: skrinSentuh(),
    pilihan: bacaPilihanRupa(),
    lambat,
    memori: nav.deviceMemory,
    jimat: nav.connection?.saveData,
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

/** Realistik tidak sesuai pada peranti ini: muat semula seterusnya memakai rupa ringan. */
export function pilihRingan(): void {
  tamatCuba();
  tandaLambat();
  // Pilihan Realistik akan mengulang masalah yang sama sebelum Tetapan dapat dibuka.
  simpanPilihanRupa(null);
}

/** Penyediaan grafik selama ini tanpa siap: pemain yang pergi sudah menyerah, bukan sekadar bertukar aplikasi. */
const MENYERAH_MS = 20_000;
let susunSejak: number | null = null;
export function tandaSusun(sedang: boolean): void {
  susunSejak = sedang ? performance.now() : null;
}
function tinggalkan(): void {
  if (susunSejak === null || performance.now() - susunSejak < MENYERAH_MS) tamatCuba();
}

/**
 * Telefon yang kehabisan memori menutup halaman tanpa amaran. Penanda ditulis sebelum dunia realistik dimuat dan
 * dipadam apabila ia stabil atau pemain pergi sendiri; penanda yang tertinggal bermakna halaman itu ditutup paksa
 * atau tersekat lama semasa menyediakan grafik.
 */
function cubaRealistik(): boolean {
  try {
    if (localStorage.getItem(KUNCI_CUBA)) {
      pilihRingan();
      return false;
    }
    localStorage.setItem(KUNCI_CUBA, "1");
    const pergi = () => document.visibilityState === "hidden" && tinggalkan();
    window.addEventListener("pagehide", tinggalkan);
    document.addEventListener("visibilitychange", pergi);
  } catch {
    // Storan disekat: cuba sahaja.
  }
  return true;
}

export function tamatCuba(): void {
  try {
    localStorage.removeItem(KUNCI_CUBA);
  } catch {
    // Storan disekat: tiada penanda untuk dipadam.
  }
}

function rupaHalaman(): Rupa {
  if (typeof window === "undefined") return "asas";
  // Alamat yang jelas tidak memerlukan konteks WebGL tambahan.
  if (/[?&]rupa=(?:baharu|asas)\b/.test(window.location.search)) return pilihRupa(window.location.search);
  try {
    const peranti = bacaPeranti();
    const rupa = pilihRupa(window.location.search, peranti);
    return rupa === "baharu" && peranti.sentuh && !cubaRealistik() ? "asas" : rupa;
  } catch {
    return "asas";
  }
}

/** Tetap sepanjang halaman: kabus rupa baharu mengubah shader global Three.js. */
export const RUPA_BAHARU = rupaHalaman() === "baharu";
/** Rupa realistik pada telefon atau tablet memakai jadual mutu yang lebih ringan. */
export const TELEFON = skrinSentuh();
/** `?jimat=1` memaksa tekstur kecil pada peranti sentuh, untuk ujian. */
export const TELEFON_JIMAT =
  RUPA_BAHARU && TELEFON && (/[?&]jimat=1\b/.test(window.location.search) || teksturJimat(bacaPeranti()));
