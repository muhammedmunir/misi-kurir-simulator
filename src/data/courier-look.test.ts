import { describe, expect, it } from "vitest";
import {
  COURIER_COLORS,
  COURIER_MODELS,
  type CourierLook,
  GAYA_MULA,
  JANGGUT,
  KULIT,
  RAMBUT,
  courierLookOf,
  isLookCode,
  lookCode,
  rupaRawak,
  ubahGaya,
  ubahModel,
  warnaUntuk,
} from "./courier-look";

describe("kod rupa kurier", () => {
  it("setiap gabungan yang sah pergi dan balik tanpa berubah", () => {
    let bilangan = 0;
    for (const model of COURIER_MODELS)
      for (const color of COURIER_COLORS)
        for (const kulit of KULIT)
          for (const rambut of RAMBUT[model])
            for (const warna of warnaUntuk(rambut))
              for (const janggut of model === "lelaki" ? JANGGUT : (["tiada"] as const))
                for (const kaca of [false, true]) {
                  const look = { model, color, gaya: { kulit, rambut, warna, janggut, kaca } };
                  const kod = lookCode(look);
                  if (!isLookCode(kod)) throw new Error(kod);
                  expect(courierLookOf(kod)).toEqual(look);
                  bilangan++;
                }
    expect(bilangan).toBe(3 * 6 * 2 * (5 * 4 * 5 + 5 * 4 + 6));
  });

  it("kod lama kekal tanpa gaya, dan kod yang sama memulangkan objek yang sama", () => {
    expect(courierLookOf("perempuan-merah")).toEqual({ model: "perempuan", color: "merah" });
    expect(courierLookOf("lelaki-biru-20011")).toBe(courierLookOf("lelaki-biru-20011"));
  });

  it("menolak kod rosak, janggut pada wanita dan angka di luar senarai", () => {
    for (const kod of [
      "lelaki-biru-",
      "lelaki-biru-2000",
      "lelaki-biru-200000",
      "lelaki-biru-60000",
      "lelaki-biru-05000",
      "lelaki-biru-00400",
      "lelaki-biru-00050",
      "lelaki-biru-00002",
      "perempuan-biru-00010",
      "perempuan-ungu-00000",
      null,
      20000,
    ])
      expect(isLookCode(kod), String(kod)).toBe(false);
  });

  it("menukar tudung kepada rambut membetulkan warna; menukar jantina mengekalkan kulit, kaca dan seragam", () => {
    const bertudung: CourierLook = {
      model: "perempuan",
      color: "hijau",
      gaya: { kulit: "gelap", rambut: "tudung", warna: "ungu", janggut: "tiada", kaca: true },
    };
    expect(ubahGaya(bertudung, { rambut: "bob" }).gaya).toMatchObject({ rambut: "bob", warna: "hitam" });
    expect(ubahModel(bertudung, "lelaki")).toEqual({
      model: "lelaki",
      color: "hijau",
      gaya: { ...GAYA_MULA.lelaki, kulit: "gelap", kaca: true },
    });
  });

  it("rupa rawak sentiasa sah", () => {
    for (let i = 0; i < 500; i++) expect(isLookCode(lookCode(rupaRawak()))).toBe(true);
    expect(isLookCode(lookCode(rupaRawak(() => 0.999999)))).toBe(true);
  });
});
