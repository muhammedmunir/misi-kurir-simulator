import { expect, it } from "vitest";
import { SEMBANG_MAKS, bersihSembang } from "./tapis-sembang";

it("ayat biasa tidak disentuh", () => {
  for (const s of [
    "Jom hantar 3 parsel ke Kedai Mak Minah",
    "RM1200 cukup tak?",
    "media sosial, pukul 8.30 malam",
    "Lv.15 dah! tunggu saya di gudang",
    "ambil butang kuning tu",
    "saya di blok A 12-3",
    "okey ... jap",
    "😀 cantik motor awak",
  ])
    expect(bersihSembang(s)).toBe(s);
});

it("kata kesat ditutup walaupun disamarkan", () => {
  for (const s of ["babi", "B4B1", "baaabbii", "b a b i", "b.a.b.i", "bábi", "PUKIMAK!!", "fuuuck", "sh1t", "$ial"])
    expect(bersihSembang(`kau ${s}`), s).toBe("kau ***");
});

it("pautan, akaun dan nombor telefon ditutup", () => {
  for (const s of [
    "https://jahat.example/x",
    "www.contoh.my",
    "wa.me/60123456789",
    "discord.gg/abc",
    "ali@contoh.com",
    "@ali_kurier",
    "012-345 6789",
    "+60 12 345 6789",
    "0 1 2 3 4 5 6 7 8 9",
    "٠١٢٣٤٥٦٧٨٩",
    "０１２３４５６７８９",
  ])
    expect(bersihSembang(`cari ${s}`), s).toBe("cari ***");
});

it("aksara tersembunyi dibuang, panjang dihadkan dan mesej kosong ditolak", () => {
  expect(bersihSembang("ba\u200Bbi")).toBe("***");
  expect(bersihSembang("satu\n\n  dua")).toBe("satu dua");
  expect(Array.from(bersihSembang("ya ".repeat(200)) ?? "").length).toBeLessThanOrEqual(SEMBANG_MAKS);
  for (const s of ["", "   ", "\u200B", 5, null, undefined]) expect(bersihSembang(s)).toBeNull();
});
