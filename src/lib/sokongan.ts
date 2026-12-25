/** Alamat halaman sokongan pemilik (contohnya Ko-fi). Pautan tersorok selagi alamat HTTPS yang sah belum ditetapkan. */
export function alamatSokongan(nilai: string | undefined = import.meta.env.VITE_SOKONGAN_URL): string | null {
  try {
    const url = new URL(nilai ?? "");
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

const KUNCI = "mks-sokongan";
const HARI_MS = 24 * 60 * 60 * 1000;
/** Ajakan yang dibiarkan boleh muncul semula selepas seminggu; yang dijawab, selepas dua bulan. */
export const JEDA_AJAK = 7 * HARI_MS;
export const JEDA_JAWAB = 60 * HARI_MS;

/** Hanya pada penghujung hari yang baik, mulai hari ketiga, dan jarang berulang. */
export function bolehAjak(hasil: { hari: number; parsel: number; hilang: number; denda: number }, now: number) {
  if (hasil.hari < 3 || hasil.parsel < 5 || hasil.hilang > 0 || hasil.denda > 0) return false;
  try {
    return now >= Number(localStorage.getItem(KUNCI) ?? 0);
  } catch {
    // Tanpa storan, ajakan akan berulang setiap hari; lebih baik tidak muncul langsung.
    return false;
  }
}

export function tangguhAjakan(jeda: number, now: number): void {
  try {
    localStorage.setItem(KUNCI, String(now + jeda));
  } catch {
    // Storan disekat: bolehAjak juga akan menolak.
  }
}
