import type { Clock } from "three";

/** Tempoh bingkai tidak pernah negatif, walaupun jam sistem atau jam ujian diundurkan. */
export function jamMaju(clock: Clock): void {
  const asal = clock.getDelta.bind(clock);
  clock.getDelta = () => Math.max(0, asal());
}

/** Kerja berkala sudah tiba masanya. R3F menetapkan jam kepada sifar apabila `frameloop` bertukar, jadi jam yang berundur juga dikira tiba. */
export const sudahTiba = (kini: number, lalu: number, sela: number): boolean => kini < lalu || kini - lalu >= sela;

/** Jeda yang tidak diberitahu pelayar, contohnya komputer tidur, tidak melompatkan jam solo. */
const LOMPAT_SOLO_S = 5;

/**
 * Detik jam dunia setiap 0.5 s. Solo berhenti semasa halaman tersembunyi kerana pemain tidak boleh bergerak;
 * jam online milik pelayan, jadi seluruh masa yang berlalu dihantar.
 */
export function detikDunia(maju: (saat: number) => void, online: boolean): () => void {
  let lalu = performance.now();
  const semula = () => {
    if (!online) lalu = performance.now();
  };
  const selang = window.setInterval(() => {
    const kini = performance.now();
    const saat = Math.max(0, kini - lalu) / 1000;
    lalu = kini;
    if (online) maju(saat);
    else if (!document.hidden) maju(Math.min(saat, LOMPAT_SOLO_S));
  }, 500);
  document.addEventListener("visibilitychange", semula);
  return () => {
    window.clearInterval(selang);
    document.removeEventListener("visibilitychange", semula);
  };
}
