// Panel DOM (profil, peta) dan menu utama membekukan kawalan pemain; bingkai R3F membaca bendera ini terus.
let open = false;
let staged = false;
let map = false;

export function setProfileOpen(value: boolean): void {
  open = value;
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
  return open || staged || map;
}
