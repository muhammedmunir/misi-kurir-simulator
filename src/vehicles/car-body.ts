/** Kotak badan kenderaan beroda empat (Pelan 042): panjang dan lebar dalam meter. */
export interface CarBody {
  length: number;
  width: number;
}

/** Badan setiap jenis: kereta kekal 4.4 × 1.8 (kontrak 041); van 4.8 × 1.9. */
export const CAR_BODIES: Readonly<Record<"kereta" | "van" | "lori", CarBody>> = {
  kereta: { length: 4.4, width: 1.8 },
  van: { length: 4.8, width: 1.9 },
  lori: { length: 6.6, width: 2.3 },
};

/** Badan kotak kenderaan ikut jenis; lalai kereta (kelakuan 041 tidak berubah). */
export function carBody(kind: "kereta" | "van" | "lori" = "kereta"): CarBody {
  return CAR_BODIES[kind];
}
