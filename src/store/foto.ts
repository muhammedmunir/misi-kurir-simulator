/** Foto bukti serahan: pemidang tilik sebentar, kemudian gambar sebenar daripada kamera kurier. */
import { create } from "zustand";

interface Foto {
  /** Parsel yang sedang atau sudah difoto. */
  kunci: string | null;
  membidik: boolean;
  gambar: string | null;
  /** Foto terakhir hari ini, untuk kad hasil yang dikongsi. */
  terakhir?: string;
}

const KOSONG: Foto = { kunci: null, membidik: false, gambar: null };

export const useFoto = create<Foto>(() => KOSONG);
export const bidikFoto = (kunci: string) => useFoto.setState({ kunci, membidik: true, gambar: null });
export const lupakanFoto = () => {
  if (useFoto.getState().kunci !== null) useFoto.setState(KOSONG);
};
