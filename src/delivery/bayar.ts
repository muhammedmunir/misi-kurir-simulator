/** Bayaran COD yang sedang berjalan di pintu. Panel dan stor menulisnya; tangan kurier dan pelanggan membacanya. */
export const bayar = {
  /** Bertambah setiap kali bayaran baharu bermula; 0 = tiada. */
  id: 0,
  cara: "tunai" as "tunai" | "qr",
  jumlah: 0,
  baki: 0,
  /** Bayaran QR sudah masuk. */
  siap: false,
  /** Apabila tangan pelanggan mula bergerak (ms); 0 = dia belum sampai. */
  bermula: 0,
};
let bil = 0;

/** Masa pelanggan mengeluarkan telefon dan mengimbas kod (ms). */
export const MASA_IMBAS = 2300;
/** Pelanggan yang tidak kelihatan pun tidak menahan bayaran lebih lama daripada ini (ms). */
export const HAD_IMBAS = 9000;

export function mulaBayar(cara: "tunai" | "qr", jumlah: number, baki = 0): void {
  Object.assign(bayar, { id: ++bil, cara, jumlah, baki, siap: false, bermula: 0 });
}

/** Dipanggil apabila stor menerima bayaran: QR hanya ditandakan siap, tunai memulakan pertukaran tangan. */
export function terimaBayar(jumlah: number, baki: number): void {
  if (bayar.id && bayar.cara === "qr") bayar.siap = true;
  else mulaBayar("tunai", jumlah, baki);
}

export function hentiBayar(): void {
  bayar.id = 0;
}

const cincang = (teks: string) => {
  let h = 2166136261;
  for (let i = 0; i < teks.length; i++) h = Math.imul(h ^ teks.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Kira-kira enam daripada sepuluh pelanggan COD mempunyai aplikasi bank; jawapannya kekal bagi parsel yang sama. */
export const bolehQr = (penjejakan: string): boolean => cincang(penjejakan) % 10 < 6;

export const SISI_QR = 25;
/** Corak yang kelihatan seperti kod QR. Hiasan sahaja: ia tidak boleh diimbas dan tidak membawa data bayaran. */
export function corakQr(teks: string): boolean[] {
  let h = cincang(teks) || 1;
  const hasil: boolean[] = [];
  for (let y = 0; y < SISI_QR; y++)
    for (let x = 0; x < SISI_QR; x++) {
      h ^= h << 13;
      h ^= h >>> 17;
      h ^= h << 5;
      let gelap = (h & 1) === 1;
      for (const [px, py] of [
        [0, 0],
        [SISI_QR - 7, 0],
        [0, SISI_QR - 7],
      ]) {
        const dx = Math.abs(x - px - 3);
        const dy = Math.abs(y - py - 3);
        const jauh = Math.max(dx, dy);
        if (jauh <= 4) gelap = jauh === 3 || jauh <= 1;
      }
      hasil.push(gelap);
    }
  return hasil;
}
