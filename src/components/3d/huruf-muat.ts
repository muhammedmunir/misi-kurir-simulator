/**
 * Tetapkan fon terbesar, dari `besar` ke bawah, supaya `teks` muat dalam `had` piksel. Lebar hampir berkadar dengan saiz,
 * jadi saiznya diteka dahulu: mencuba setiap saiz satu demi satu mengambil ratusan milisaat pada telefon.
 */
export function pasangHuruf(
  c: CanvasRenderingContext2D,
  teks: string,
  besar: number,
  had: number,
  fon: (saiz: number) => string,
): void {
  c.font = fon(besar);
  const lebar = c.measureText(teks).width;
  if (lebar <= had) return;
  let saiz = Math.min(besar - 1, Math.ceil((besar * had) / lebar) + 1);
  do c.font = fon(saiz--);
  while (saiz > 0 && c.measureText(teks).width > had);
}
