import { describe, expect, it } from "vitest";
import { bacaMintaPapan, bacaPapan, nomborMinggu, tamatMinggu } from "./papan";

const JAM = 3_600_000;
const MINGGU = 7 * 24 * JAM;
/** Isnin 21 Disember 2026, 00:00 waktu Malaysia. */
const ISNIN = Date.parse("2026-12-21T00:00:00+08:00");
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("minggu papan pendahulu", () => {
  it("bertukar pada Isnin 00:00 waktu Malaysia", () => {
    expect(nomborMinggu(ISNIN) - nomborMinggu(ISNIN - 1)).toBe(1);
    expect(nomborMinggu(ISNIN + MINGGU - 1)).toBe(nomborMinggu(ISNIN));
    expect(tamatMinggu(ISNIN)).toBe(ISNIN + MINGGU);
    expect(tamatMinggu(ISNIN - 1)).toBe(ISNIN);
  });
});

describe("bacaan papan", () => {
  it("menerima nombor pemain yang sah sahaja", () => {
    expect(bacaMintaPapan(JSON.stringify({ id: id(1), mod: "solo" }))).toEqual({ id: id(1), mod: "solo" });
    for (const badan of ["", "null", "{}", "{", '{"id":"x"}', '{"id":7}', "x".repeat(200)])
      expect(bacaMintaPapan(badan)).toEqual({ id: null, mod: "semua" });
  });

  it("membuang baris rosak dan menolak jawapan yang bukan papan", () => {
    const baik = { nama: "Zul", wang: 10, serahan: 1 };
    const papan = bacaPapan({
      minggu: [baik, { ...baik, nama: "<b>x</b>" }, { ...baik, wang: -1 }, null],
      semua: [],
      saya: { minggu: { ...baik, tempat: 0 }, semua: { ...baik, tempat: 3 } },
      tamat: 5,
    });
    expect(papan).toEqual({
      minggu: [baik],
      semua: [],
      saya: { minggu: null, semua: { ...baik, tempat: 3 } },
      tamat: 5,
    });
    for (const v of [null, 7, {}, { minggu: [], semua: [] }, { minggu: {}, semua: [], tamat: 1 }])
      expect(bacaPapan(v)).toBeNull();
  });
});
