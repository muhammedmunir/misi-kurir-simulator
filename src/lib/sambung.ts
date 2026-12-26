/**
 * Telefon bermemori kecil mematikan halaman di latar apabila pemain membuka aplikasi lain. Permainan solo yang
 * terhenti begitu disambung terus, tanpa melalui menu. Muat semula dan penutupan biasa menghantar `pagehide`,
 * jadi tandanya dibuang; halaman yang dimatikan tidak sempat menghantarnya.
 */
const KUNCI = "mks-sambung";
const HAD_MS = 60 * 60_000;

function simpan(nilai: string | null): void {
  try {
    if (nilai === null) sessionStorage.removeItem(KUNCI);
    else sessionStorage.setItem(KUNCI, nilai);
  } catch {
    // Storan disekat: pemain menekan Teruskan seperti biasa.
  }
}

/** Benar sekali sahaja selepas halaman dimatikan semasa bermain. */
export function ambilSambung(kini = Date.now()): boolean {
  let masa = Number.NaN;
  try {
    masa = Number.parseInt(sessionStorage.getItem(KUNCI) ?? "", 10);
  } catch {
    return false;
  }
  simpan(null);
  return kini >= masa && kini - masa < HAD_MS;
}

export function dengarSambung(bermainSolo: () => boolean): () => void {
  let keluar = false;
  const lihat = () =>
    simpan(document.visibilityState === "hidden" && !keluar && bermainSolo() ? `${Date.now()}` : null);
  const pergi = () => {
    keluar = true;
    simpan(null);
  };
  const pulang = () => {
    keluar = false;
  };
  document.addEventListener("visibilitychange", lihat);
  window.addEventListener("pagehide", pergi);
  window.addEventListener("pageshow", pulang);
  return () => {
    document.removeEventListener("visibilitychange", lihat);
    window.removeEventListener("pagehide", pergi);
    window.removeEventListener("pageshow", pulang);
  };
}
