export const RESOLUSI_PENUH = 1.5;
const LANGKAH = 0.25;
/** Tetingkap ukuran. Cukup panjang supaya satu sentakan (membuka panel, memuat bunyi) tidak menurunkan resolusi. */
const TETINGKAP = 2.5;
/** Purata di atas had ini bermakna kurang daripada 40 bingkai sesaat. */
const HAD_BINGKAI = 1 / 40;
/** Bingkai selama ini datang daripada tab yang tersembunyi atau dunia yang sedang dimuat, bukan daripada kerja melukis. */
const BINGKAI_TERHENTI = 0.25;

/**
 * Menurunkan resolusi dunia selangkah demi selangkah pada peranti yang tidak mampu. Pada telefon sebenar (Mali-G52),
 * bilangan piksel ialah kos terbesar: 25 bingkai sesaat pada 1.5, 34 pada 1. Resolusi tidak dinaikkan semula,
 * supaya gambar tidak berubah-ubah semasa bermain.
 */
export function ciptaResolusi(mula = RESOLUSI_PENUH) {
  let nisbah = mula;
  let masa = 0;
  let bingkai = 0;
  return (saat: number): number => {
    if (nisbah <= 1 || saat <= 0 || saat > BINGKAI_TERHENTI) return nisbah;
    masa += saat;
    bingkai++;
    if (masa >= TETINGKAP) {
      if (masa / bingkai > HAD_BINGKAI) nisbah = Math.max(1, nisbah - LANGKAH);
      masa = 0;
      bingkai = 0;
    }
    return nisbah;
  };
}
