import { expect, it } from "vitest";
import { bacaKod, bacaMintaKod, cariKod, janaKod, laluanSumbangan, samaLaluan } from "./penyokong";

it("kod yang dijana sentiasa boleh dibaca semula, dalam apa-apa bentuk taipan", () => {
  for (let i = 0; i < 200; i++) expect(bacaKod(janaKod())).toMatch(/^SK-[2-9A-HJKMNP-TV-Z]{4}-[2-9A-HJKMNP-TV-Z]{4}$/);
  for (const taip of ["SK-7F3K-2Q9M", " sk-7f3k-2q9m ", "SK7F3K2Q9M", "sk 7f3k 2q9m"])
    expect(bacaKod(taip)).toBe("SK-7F3K-2Q9M");
  for (const salah of ["", "SK-7F3K", "SK-7F3K-2Q9", "SK-7F3K-2Q9MA", "SK-0F3K-2Q9M", null, 7, {}])
    expect(bacaKod(salah)).toBeNull();
});

it("kod ditemui dalam JSON, borang atau teks tanpa mengetahui bentuk makluman", () => {
  const nyata = { supporter: "Ali", email: "ali@contoh.test", amount: 5, message: "Hebat! kod saya sk-7f3k-2q9m." };
  expect(cariKod(JSON.stringify(nyata))).toEqual(["SK-7F3K-2Q9M"]);
  expect(cariKod("message=SK-7F3K-2Q9M+terima+kasih&amount=5")).toEqual(["SK-7F3K-2Q9M"]);
  for (const mesej of ["Hai\nSK-7F3K-2Q9M\nTerima kasih", "Hai\tSK\u20137F3K\u20132Q9M"]) {
    expect(cariKod(JSON.stringify({ mesej }))).toEqual(["SK-7F3K-2Q9M"]);
    expect(cariKod(new URLSearchParams({ mesej: mesej.replaceAll("\u2013", "-") }).toString())).toEqual([
      "SK-7F3K-2Q9M",
    ]);
  }
  expect(cariKod(encodeURIComponent("Kod: SK-7F3K-2Q9M"))).toEqual(["SK-7F3K-2Q9M"]);
  expect(cariKod("SK-7F3K-2Q9M SK-7F3K-2Q9M SK-AAAA-BBBB")).toEqual(["SK-7F3K-2Q9M", "SK-AAAA-BBBB"]);
  expect(cariKod('{"message":"tiada kod","id":"RISK7F3K2Q9M"}')).toEqual([]);
  expect(cariKod(Array.from({ length: 50 }, () => janaKod()).join(" "))).toHaveLength(3);
});

it("badan semakan yang rosak atau terlalu besar ditolak", () => {
  expect(bacaMintaKod('{"kod":"sk-7f3k-2q9m"}')).toBe("SK-7F3K-2Q9M");
  for (const salah of ["", "null", "{", '{"kod":1}', `{"kod":"SK-7F3K-2Q9M","x":"${"a".repeat(300)}"}`])
    expect(bacaMintaKod(salah)).toBeNull();
});

it("laluan webhook tetap bagi kunci yang sama dan berbeza bagi kunci lain", async () => {
  const a = await laluanSumbangan("ayat rahsia pemilik");
  expect(a).toMatch(/^\/sumbangan\/[0-9a-f]{40}$/);
  expect(await laluanSumbangan("ayat rahsia pemilik")).toBe(a);
  expect(await laluanSumbangan("ayat lain")).not.toBe(a);
  expect(samaLaluan(a, a)).toBe(true);
  expect(samaLaluan(`${a.slice(0, -1)}g`, a)).toBe(false);
  expect(samaLaluan("/sumbangan/", a)).toBe(false);
});
