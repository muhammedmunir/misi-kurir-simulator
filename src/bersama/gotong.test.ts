import { describe, expect, it } from "vitest";
import { GotongMemori, HAD_GOTONG, mingguTertua, peringkatDicapai, urusGotong } from "./gotong";
import { hujungMinggu, nomborHujungMinggu, tamatHujungMinggu } from "./hujung-minggu";

/** Sabtu 26 Disember 2026, 6 petang waktu Malaysia. */
const SABTU = Date.UTC(2026, 11, 26, 10);
const HARI = 86_400_000;
const ID = "11111111-1111-4111-8111-111111111111";
const ID2 = "22222222-2222-4222-8222-222222222222";
const hantar = (stor: GotongMemori, badan: object, now = SABTU) => urusGotong(stor, JSON.stringify(badan), now);

describe("kiraan hujung minggu", () => {
  it("bermula tengah malam Sabtu dan tamat tengah malam Ahad, waktu Malaysia", () => {
    const mula = Date.UTC(2026, 11, 25, 16);
    expect(hujungMinggu(mula - 1)).toBeNull();
    const minggu = hujungMinggu(mula);
    expect(minggu).not.toBeNull();
    expect(hujungMinggu(SABTU + HARI)).toBe(minggu);
    const tamat = tamatHujungMinggu(minggu as number);
    expect(tamat).toBe(mula + 2 * HARI);
    expect(hujungMinggu(tamat - 1)).toBe(minggu);
    expect(hujungMinggu(tamat)).toBeNull();
    expect(nomborHujungMinggu(tamat)).toBe(minggu);
    expect(hujungMinggu(SABTU + 7 * HARI)).toBe((minggu as number) + 1);
  });
});

describe("Gotong-royong", () => {
  const minggu = nomborHujungMinggu(SABTU);
  it("menjumlahkan semua kurier, dan penghantaran semula tidak dikira dua kali", async () => {
    const stor = new GotongMemori();
    await hantar(stor, { minggu, id: ID, jumlah: 5 });
    await hantar(stor, { minggu, id: ID, jumlah: 5 });
    await hantar(stor, { minggu, id: ID, jumlah: 3 });
    const { status, isi } = await hantar(stor, { minggu, id: ID2, jumlah: 7 });
    expect({ status, isi }).toEqual({ status: 200, isi: { minggu, jumlah: 12, kurier: 2 } });
    expect((await hantar(stor, { minggu })).isi).toEqual(isi);
  });
  it("mengehadkan sumbangan setiap kurier", async () => {
    const stor = new GotongMemori();
    expect((await hantar(stor, { minggu, id: ID, jumlah: 9999 })).isi).toMatchObject({ jumlah: HAD_GOTONG });
  });
  it("menerima sumbangan lewat sehari sahaja, tetapi keputusan masih boleh dibaca", async () => {
    const stor = new GotongMemori();
    const tamat = tamatHujungMinggu(minggu);
    await hantar(stor, { minggu, id: ID, jumlah: 4 }, tamat + HARI - 1);
    const lewat = await hantar(stor, { minggu, id: ID2, jumlah: 4 }, tamat + HARI);
    expect(lewat).toEqual({ status: 200, isi: { minggu, jumlah: 4, kurier: 1 } });
  });
  it.each([
    ["minggu depan", { minggu: minggu + 1 }],
    ["minggu yang sudah dibuang", { minggu: mingguTertua(SABTU) }],
    ["minggu bukan nombor", { minggu: "1" }],
    ["tanpa id", { minggu, jumlah: 3 }],
    ["id palsu", { minggu, id: "x", jumlah: 3 }],
    ["jumlah negatif", { minggu, id: ID, jumlah: -3 }],
    ["jumlah pecahan", { minggu, id: ID, jumlah: 1.5 }],
  ])("menolak %s", async (_, badan) => {
    const stor = new GotongMemori();
    expect((await hantar(stor, badan)).status).toBe(400);
    expect(await stor.kira(minggu)).toEqual({ jumlah: 0, kurier: 0 });
  });
  it.each(["", "null", "[", "x".repeat(300)])("menolak badan rosak %#", async (badan) => {
    expect((await urusGotong(new GotongMemori(), badan, SABTU)).status).toBe(400);
  });
  it("peringkat pertama boleh dicapai oleh seorang kurier", () => {
    expect(peringkatDicapai(29)).toBe(0);
    expect(peringkatDicapai(HAD_GOTONG)).toBeGreaterThanOrEqual(1);
  });
});
