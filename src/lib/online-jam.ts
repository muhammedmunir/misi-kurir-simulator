import { type JamBilik, majuKe, minitBilik } from "@/online/jam";

let jam: JamBilik | null = null;

/** Pelayan lama tidak menghantar masa: jam tempatan terus digunakan. */
export function terimaJam(pelayan: unknown): void {
  jam =
    typeof pelayan === "number" && Number.isFinite(pelayan) && pelayan > 0
      ? { pelayan, lokal: performance.now() }
      : null;
}

export function padamJam(): void {
  jam = null;
}

export function minitBersama(): number | null {
  return jam && minitBilik(jam, performance.now());
}

/** Masa pelayan dalam saat, untuk benda yang mesti kelihatan sama pada semua peranti. */
export function saatBersama(): number | null {
  return jam && (jam.pelayan + performance.now() - jam.lokal) / 1000;
}

/** Minit yang perlu ditambah pada jam dunia bagi satu detik. */
export function langkahJam(sekarang: number, saat: number): number {
  const sasaran = minitBersama();
  return sasaran === null ? saat : majuKe(sekarang, sasaran);
}
