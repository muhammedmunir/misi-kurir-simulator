import { existsSync } from "node:fs";
import { waktuPesanan, waktuPesananTeks } from "@/delivery/makanan";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hujanAir, isRaining } from "./daytime";
import {
  NAMA_MUSIM,
  gambarUtama,
  jadualMusim,
  mulaMusim,
  musimKini,
  musimPada,
  notisMusim,
  pilihMusim,
  salamMusim,
  tarikhMusim,
  tipMusim,
} from "./musim";

const pada = (t: string) => musimPada(new Date(`${t}T12:00:00`));
afterEach(() => mulaMusim("?musim=tiada", false));

describe("musim", () => {
  it("mengikut tarikh sebenar di Malaysia", () => {
    expect(pada("2027-02-07")).toBe("cina");
    expect(pada("2027-02-08")).toBe("ramadan");
    expect(pada("2027-03-09")).toBe("ramadan");
    expect(pada("2027-03-10")).toBe("raya");
    expect(pada("2027-04-20")).toBeNull();
    expect(pada("2028-01-26")).toBe("cina");
    expect(pada("2028-01-28")).toBe("ramadan");
    expect(pada("2027-05-19")).toBeNull();
    expect(pada("2027-05-31")).toBe("gawai");
    expect(pada("2027-06-06")).toBeNull();
    expect(pada("2027-10-17")).toBeNull();
    expect(pada("2027-10-18")).toBe("deepavali");
    expect(pada("2027-10-28")).toBe("deepavali");
    expect(pada("2027-11-01")).toBeNull();
    expect(pada("2028-02-26")).toBe("ramadan");
    expect(pada("2028-02-27")).toBe("raya");
    expect(pada("2027-08-31")).toBe("merdeka");
    expect(pada("2027-09-17")).toBeNull();
    expect(pada("2026-12-17")).toBe("tengkujuh");
    expect(pada("2026-12-25")).toBe("krismas");
    expect(pada("2027-01-01")).toBe("krismas");
    expect(pada("2027-01-02")).toBe("tengkujuh");
    expect(pada("2027-01-28")).toBe("tengkujuh");
    expect(pada("2027-01-29")).toBe("cina");
  });

  it("memberitahu pemain tarikh setiap musim", () => {
    const krismas = new Date("2026-12-25T09:00:00");
    expect(jadualMusim(krismas).map((j) => [j.musim, tarikhMusim(j.mula), tarikhMusim(j.tamat)])).toEqual([
      ["krismas", "25 Disember", "1 Januari"],
      ["tengkujuh", "2 Januari", "28 Januari"],
      ["cina", "29 Januari", "7 Februari"],
      ["ramadan", "8 Februari", "9 Mac"],
      ["raya", "10 Mac", "7 April"],
      ["gawai", "20 Mei", "5 Jun"],
      ["merdeka", "16 Ogos", "16 September"],
      ["deepavali", "18 Oktober", "31 Oktober"],
    ]);
    expect(notisMusim("krismas", krismas)).toMatch(/RM2\. Hingga 1 Januari\.$/);
    expect(notisMusim("krismas", new Date("2027-05-01T09:00:00"))).not.toContain("Hingga");
    for (let bulan = 0; bulan < 36; bulan++) {
      const ada = new Set(jadualMusim(new Date(2026, bulan, 14)).map((j) => j.musim));
      // Pada 2029 seluruh musim Tahun Baru Cina jatuh dalam Ramadan dan Syawal.
      if (bulan < 25) ada.delete("cina") || expect.fail(`tiada Tahun Baru Cina dari bulan ${bulan}`);
      ada.delete("cina");
      expect(ada.size).toBe(7);
    }
  });

  it("notis dan jadual berkongsi satu kalendar, kerana membinanya perlahan pada telefon", () => {
    const krismas = new Date("2026-12-26T09:00:00");
    jadualMusim(krismas);
    const bina = vi.spyOn(Intl, "DateTimeFormat");
    jadualMusim(krismas);
    expect(notisMusim("krismas", krismas)).toContain("Hingga 1 Januari.");
    expect(bina.mock.calls.length).toBeLessThanOrEqual(1);
    bina.mockRestore();
  });

  it("pelayar automatik tidak bermusim, dan pautan boleh memilih satu musim", () => {
    const disember = new Date("2026-12-10T12:00:00");
    mulaMusim("", true, disember);
    expect(musimKini()).toBeNull();
    mulaMusim("", false, disember);
    expect(musimKini()).toBe("tengkujuh");
    mulaMusim("?musim=raya", true, disember);
    expect(musimKini()).toBe("raya");
    mulaMusim("?musim=toString", false, disember);
    expect(musimKini()).toBeNull();
  });

  it("salinan dalam index.html memberi musim dan ucapan yang sama sepanjang tahun", () => {
    // vite.config.ts menyalin teks fungsi ini; rujukan kepada apa-apa di luar badannya akan gagal di sini.
    const salinan = new Function(
      "d",
      `${musimPada}\n${pilihMusim}\n${salamMusim}\nconst m = pilihMusim("", false, d); return [m, salamMusim(m, d)];`,
    );
    for (let i = 0; i < 366; i++) {
      const d = new Date(2027, 0, 1 + i, 12);
      const m = musimPada(d);
      expect(salinan(d)).toEqual([m, salamMusim(m, d)]);
    }
    expect(salamMusim("krismas", new Date(2026, 11, 26))).toBe("Selamat Hari Krismas");
    expect(salamMusim("krismas", new Date(2026, 11, 27))).toBe("Selamat Tahun Baharu");
  });

  it("setiap musim mempunyai gambar pembuka dan hiasannya", () => {
    for (const m of Object.keys(NAMA_MUSIM)) {
      mulaMusim(`?musim=${m}`, false);
      for (const akhir of ["", "-1280", "-tegak"] as const)
        expect(existsSync(`public/${gambarUtama(akhir)}`)).toBe(true);
      if (m !== "tengkujuh")
        for (const akhir of ["", "-tegak"]) expect(existsSync(`public/aset/menu/hias-${m}${akhir}.svg`)).toBe(true);
    }
    mulaMusim("?musim=tiada", false);
    expect(gambarUtama()).toBe("aset/menu/utama.webp");
  });

  it("tengkujuh memanjangkan hujan petang dan memberi tip ketika hujan sahaja", () => {
    expect(isRaining("auto", 15 * 60)).toBe(false);
    mulaMusim("?musim=tengkujuh", false);
    expect(isRaining("auto", 15 * 60)).toBe(true);
    expect(isRaining("auto", 18 * 60)).toBe(false);
    expect(isRaining("off", 15 * 60)).toBe(false);
    expect(tipMusim(true)?.jumlah).toBe(1);
    expect(tipMusim(false)).toBeNull();
    mulaMusim("?musim=merdeka", false);
    expect(tipMusim(false)).toEqual({ nama: "tip Merdeka", jumlah: 1 });
  });

  it("Krismas menukar hujan menjadi salji, dan jalan tetap licin", () => {
    mulaMusim("?musim=krismas", false);
    expect(isRaining("auto", 16 * 60)).toBe(true);
    expect(hujanAir("auto", 16 * 60)).toBe(false);
    expect(hujanAir("on", 9 * 60)).toBe(false);
    expect(tipMusim(false)).toEqual({ nama: "hadiah Krismas", jumlah: 2 });
  });

  it("Ramadan membuka pesanan makanan lebih awal", () => {
    expect(waktuPesanan(16 * 60)).toBe(false);
    expect(waktuPesananTeks()).toBe("7 malam hingga 1 pagi");
    mulaMusim("?musim=ramadan", false);
    expect(waktuPesanan(16 * 60)).toBe(true);
    expect(waktuPesananTeks()).toBe("4 petang hingga 1 pagi");
  });
});
