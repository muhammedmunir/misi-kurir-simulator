/** Petak bertanda di hadapan gudang. Kenderaan yang dipilih di Pengedar menunggu di sini. */
import { modelOf } from "@/vehicles/catalog";

/** Permukaan meja isihan dan ruang kosong di atasnya untuk parsel pulangan. */
export const MEJA = { x: 20, z: 22.5, dalam: 1.2, atas: 1.01, kosong: [19.56, 19.2], letakZ: 22.1 } as const;

interface Petak {
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
  heading: number;
}

/** Motosikal menghadap jalan; kenderaan besar selari dengan jalan supaya bahagian belakangnya ke arah pintu. */
export const PETAK_KECIL: Petak = { x: 17, z: 10, halfX: 0.8, halfZ: 1.5, heading: Math.PI };
export const PETAK_BESAR: Petak = { x: 11, z: 9.7, halfX: 3.4, halfZ: 1.6, heading: -Math.PI / 2 };

export function petakGudang(id: string): Petak {
  const kind = modelOf(id)?.kind;
  return kind === "kereta" || kind === "van" || kind === "lori" ? PETAK_BESAR : PETAK_KECIL;
}
