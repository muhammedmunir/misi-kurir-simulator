/** Keadaan mod foto. Dibaca oleh kurier setiap bingkai; tindakannya berada dalam `src/foto/mod-foto.ts`. */
import { create } from "zustand";

interface ModFoto {
  aktif: boolean;
  /** Kurier menghadap kamera. */
  hadap: boolean;
  /** `performance.now()` apabila lambaian terakhir bermula. */
  lambai: number;
  fail: File | null;
}

export const FOTO_TUTUP: ModFoto = { aktif: false, hadap: false, lambai: Number.NEGATIVE_INFINITY, fail: null };
const LAMBAI_MS = 2400;

export const useModFoto = create<ModFoto>(() => FOTO_TUTUP);

export const sedangLambaiFoto = () => {
  const { aktif, lambai } = useModFoto.getState();
  return aktif && performance.now() - lambai < LAMBAI_MS;
};
