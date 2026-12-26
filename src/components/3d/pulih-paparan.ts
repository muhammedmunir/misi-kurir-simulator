/**
 * Telefon bermemori kecil mematikan proses grafik pelayar apabila pemain membuka aplikasi lain. Halaman masih
 * hidup, jadi bandar dipasang semula dengan kedudukan, parsel dan bilik yang sama.
 */
const BARU_MUNCUL_MS = 5_000;
const SELANG_MS = 60_000;
const CUBAAN = 6;
const JEDA_MS = 500;

let muncul = Number.NEGATIVE_INFINITY;
let terakhir = Number.NEGATIVE_INFINITY;

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") muncul = performance.now();
});

/**
 * Kehilangan di latar sentiasa dipulihkan. Kehilangan di hadapan pemain dipulihkan sekali seminit sahaja:
 * peranti yang benar-benar tidak mampu mesti sampai ke mesej ralat, bukan memuat tanpa henti.
 */
export function bolehPulih(kini = performance.now()): boolean {
  if (document.visibilityState === "hidden" || kini - muncul < BARU_MUNCUL_MS) return true;
  if (kini - terakhir < SELANG_MS) return false;
  terakhir = kini;
  return true;
}

function adaKonteks(): boolean {
  const konteks = document.createElement("canvas").getContext("webgl2");
  konteks?.getExtension("WEBGL_lose_context")?.loseContext();
  return konteks !== null;
}

/** Menunggu halaman kelihatan dan proses grafik hidup semula. Memulangkan pembatal. */
export function tungguKonteks(selesai: (ada: boolean) => void, ada = adaKonteks): () => void {
  let baki = CUBAAN;
  let jam: ReturnType<typeof setTimeout> | undefined;
  const cuba = () => {
    clearTimeout(jam);
    if (document.visibilityState === "hidden") return;
    if (ada()) selesai(true);
    else if (--baki > 0) jam = setTimeout(cuba, JEDA_MS);
    else selesai(false);
  };
  document.addEventListener("visibilitychange", cuba);
  jam = setTimeout(cuba, 0);
  return () => {
    clearTimeout(jam);
    document.removeEventListener("visibilitychange", cuba);
  };
}
