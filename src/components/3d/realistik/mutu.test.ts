import { describe, expect, it } from "vitest";
import { ARAS, ARAS_TELEFON, HAD_TELEFON, NISBAH_KANVAS, PengawalMutu, arasMula } from "./mutu";

/** Jalankan `saat` dengan masa bingkai yang bergantung pada aras semasa. */
function main(p: PengawalMutu, saat: number, ms: (aras: number) => number, mula = 0) {
  let t = mula;
  let tukar = 0;
  while (t < mula + saat * 1000) {
    const d = ms(p.aras);
    t += d;
    if (p.kemas(d, t)) tukar++;
  }
  return { t, tukar };
}

describe("kualiti automatik", () => {
  it("GPU berasingan bermula penuh, grafik terbina bermula rendah", () => {
    expect(arasMula("ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU)")).toBe(0);
    expect(arasMula("ANGLE (AMD, AMD Radeon RX 6600 XT)")).toBe(0);
    expect(arasMula("ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638))")).toBe(2);
    expect(arasMula("ANGLE (Intel, Intel(R) UHD Graphics 620)")).toBe(2);
    for (const p of ["Adreno (TM) 740", "Mali-G78", "Immortalis-G925", "Apple GPU"]) expect(arasMula(p), p).toBe(2);
  });

  it("telefon mengekalkan gambar tajam pada 45 FPS", () => {
    const p = new PengawalMutu(1, HAD_TELEFON);
    main(p, 20, () => 21);
    expect(p.aras).toBe(1);
    main(p, 20, () => 26, 20_000);
    expect(p.aras).toBeGreaterThan(1);
  });

  it("turun sehingga lancar, kemudian berhenti", () => {
    const p = new PengawalMutu(0);
    main(p, 20, (a) => [40, 28, 16, 12][a]);
    expect(p.aras).toBe(2);
  });

  it("mengesan bingkai terlepas pada skrin 60 Hz walaupun mediannya 16.7 ms", () => {
    const p = new PengawalMutu(2);
    let n = 0;
    main(p, 10, (a) => (a === 2 && ++n % 5 < 2 ? 33.3 : 16.7));
    expect(p.aras).toBe(3);
  });

  it("tidak turun kerana satu sentakan atau tab yang tersembunyi", () => {
    const p = new PengawalMutu(0);
    let n = 0;
    main(p, 20, () => (++n % 50 === 0 ? 120 : n % 333 === 0 ? 5000 : 10));
    expect(p.aras).toBe(0);
  });

  it("tidak berayun: naik yang gagal tidak diulang", () => {
    const p = new PengawalMutu(1);
    const { tukar } = main(p, 300, (a) => (a === 0 ? 30 : 16));
    expect(p.aras).toBe(1);
    expect(tukar).toBe(2);
  });

  it("pulih selepas beban sementara", () => {
    const p = new PengawalMutu(0);
    const { t } = main(p, 6, () => 45);
    expect(p.aras).toBeGreaterThan(0);
    main(p, 120, () => 9, t);
    expect(p.aras).toBe(0);
  });

  it("mencadangkan rupa ringan hanya apabila aras paling rendah kekal di bawah 30 FPS", () => {
    const berat = new PengawalMutu(2);
    main(berat, 8, () => 50);
    expect(berat.perluRingan, "belum cukup lama").toBe(false);
    main(berat, 30, () => 50, 8000);
    expect(berat.perluRingan).toBe(true);
    const cukup = new PengawalMutu(2);
    main(cukup, 60, () => 28);
    expect(cukup.aras).toBe(3);
    expect(cukup.perluRingan).toBe(false);
  });

  it("setiap aras lebih ringan daripada yang sebelumnya", () => {
    // Skrin 2.75 hingga 3: sekurang-kurangnya 60% ketajaman setiap paksi pada aras mula telefon.
    expect((ARAS_TELEFON[2].skala * NISBAH_KANVAS.telefon) / 3).toBeGreaterThanOrEqual(0.6);
    expect(ARAS_TELEFON).toHaveLength(ARAS.length);
    for (const senarai of [ARAS, ARAS_TELEFON])
      for (let i = 1; i < senarai.length; i++) {
        expect(senarai[i].skala).toBeLessThan(senarai[i - 1].skala);
        expect(senarai[i].rumput).toBeLessThan(senarai[i - 1].rumput);
        expect(senarai[i].bayang).toBeLessThanOrEqual(senarai[i - 1].bayang);
      }
  });
});
