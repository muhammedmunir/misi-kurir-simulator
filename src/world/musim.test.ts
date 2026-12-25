import { waktuPesanan, waktuPesananTeks } from "@/delivery/makanan";
import { afterEach, describe, expect, it } from "vitest";
import { hujanAir, isRaining } from "./daytime";
import { mulaMusim, musimKini, musimPada, tipMusim } from "./musim";

const pada = (t: string) => musimPada(new Date(`${t}T12:00:00`));
afterEach(() => mulaMusim("?musim=tiada", false));

describe("musim", () => {
  it("mengikut tarikh sebenar di Malaysia", () => {
    expect(pada("2027-02-07")).toBeNull();
    expect(pada("2027-02-08")).toBe("ramadan");
    expect(pada("2027-03-09")).toBe("ramadan");
    expect(pada("2027-03-10")).toBe("raya");
    expect(pada("2027-04-20")).toBeNull();
    expect(pada("2028-02-26")).toBe("ramadan");
    expect(pada("2028-02-27")).toBe("raya");
    expect(pada("2027-08-31")).toBe("merdeka");
    expect(pada("2027-09-17")).toBeNull();
    expect(pada("2026-12-17")).toBe("tengkujuh");
    expect(pada("2026-12-25")).toBe("krismas");
    expect(pada("2027-01-01")).toBe("krismas");
    expect(pada("2027-01-02")).toBe("tengkujuh");
    expect(pada("2027-01-31")).toBe("tengkujuh");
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

  it("tengkujuh memanjangkan hujan petang dan memberi tip ketika hujan sahaja", () => {
    expect(isRaining("auto", 15 * 60)).toBe(false);
    mulaMusim("?musim=tengkujuh", false);
    expect(isRaining("auto", 15 * 60)).toBe(true);
    expect(isRaining("auto", 18 * 60)).toBe(false);
    expect(isRaining("off", 15 * 60)).toBe(false);
    expect(tipMusim(true)?.jumlah).toBe(1);
    expect(tipMusim(false)).toBeNull();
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
