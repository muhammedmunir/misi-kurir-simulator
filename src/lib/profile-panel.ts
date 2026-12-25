// Panel DOM (profil, peta) dan menu utama membekukan kawalan pemain; bingkai R3F membaca bendera ini terus.
/** Setiap panel memegang kunci sendiri, supaya menutup satu panel tidak melepaskan kawalan di bawah panel lain. */
const terbuka = new Set<string>();
let staged = false;
let map = false;

export function setProfileOpen(value: boolean, pemilik = "profil"): void {
  if (value) terbuka.add(pemilik);
  else terbuka.delete(pemilik);
}

export function setMapOpen(value: boolean): void {
  map = value;
}

export function isMapOpen(): boolean {
  return map;
}

/** Menu utama di hadapan dunia hidup: kawalan, peta mini dan papan arah berhenti. */
export function setStaged(value: boolean): void {
  staged = value;
}

export function isProfileOpen(): boolean {
  return terbuka.size > 0 || staged || map;
}
