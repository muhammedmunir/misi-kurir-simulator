import { expect, it } from "vitest";
import {
  JATUH,
  JATUH_ORANG,
  akibatLanggar,
  gelongsor,
  klipJatuh,
  kuasaHentaman,
  nilaiHentaman,
  rebah,
} from "./hentaman";

const laju = (kmj: number, sudut = 0) => ({ x: (Math.sin(sudut) * kmj) / 3.6, z: (Math.cos(sudut) * kmj) / 3.6 });

it("hanya komponen laju ke arah benda dikira", () => {
  const dinding = { x: 0, z: -0.02 };
  expect(kuasaHentaman(laju(50), dinding)).toBeCloseTo(50);
  expect(kuasaHentaman(laju(50, 1.45), dinding)).toBeLessThan(12);
  // Dilanggar dari belakang: pemain bergerak menjauhi kenderaan itu.
  expect(kuasaHentaman(laju(50), { x: 0, z: 1 })).toBe(0);
  expect(kuasaHentaman(laju(20), { x: 0, z: 0 })).toBeCloseTo(20);
});

it("sentuhan perlahan percuma bagi semua kenderaan", () => {
  for (const jenis of ["motor", "kereta", "van", "lori"] as const)
    expect(nilaiHentaman(11.9, jenis)).toEqual({ tahap: "sentuh", rosak: 0 });
  expect(nilaiHentaman(8.9, "basikal").tahap).toBe("sentuh");
});

it("basikal permulaan jatuh pada laju penuh, dan motor tidak pada laju yang sama", () => {
  expect(nilaiHentaman(23, "basikal").tahap).toBe("jatuh");
  expect(nilaiHentaman(18, "basikal").tahap).toBe("goyang");
  expect(nilaiHentaman(23, "motor").tahap).toBe("goyang");
  expect(nilaiHentaman(45, "motor").tahap).toBe("jatuh");
  // Melanggar orang: badannya menyerap hentaman.
  expect(nilaiHentaman(40, "motor", "orang").tahap).toBe("goyang");
  expect(nilaiHentaman(50, "motor", "orang").tahap).toBe("jatuh");
  // Orang yang terjatuh tidak pernah tanpa akibat.
  expect(nilaiHentaman(JATUH_ORANG, "motor", "orang").tahap).toBe("goyang");
  expect(nilaiHentaman(JATUH_ORANG, "motor").tahap).toBe("sentuh");
});

it("kerosakan meningkat bersama hentaman dan kekal dalam julat", () => {
  let lalu = 0;
  for (let k = 0; k <= 110; k++) {
    const { tahap, rosak } = nilaiHentaman(k, "motor");
    expect(rosak).toBeGreaterThanOrEqual(lalu);
    if (tahap === "goyang") expect(rosak).toBeLessThanOrEqual(8);
    if (tahap === "jatuh") expect(rosak).toBeGreaterThanOrEqual(10);
    lalu = rosak;
  }
  expect(lalu).toBe(25);
});

it("benda tidak menjejaskan reputasi; orang kedua pada hari yang sama lebih berat", () => {
  expect(akibatLanggar("benda", "jatuh")).toEqual({ reputasi: 0, bayar: 0 });
  expect(akibatLanggar("orang", "sentuh")).toEqual({ reputasi: 0, bayar: 0 });
  expect(akibatLanggar("orang", "goyang").reputasi).toBe(-3);
  expect(akibatLanggar("orang", "goyang", 1).reputasi).toBe(-5);
  expect(akibatLanggar("kenderaan", "goyang").reputasi).toBe(-1);
  expect(akibatLanggar("kenderaan", "jatuh").reputasi).toBe(-2);
});

it("jatuh berakhir dengan berdiri, dan klipnya bersambung", () => {
  expect(rebah(0)).toBe(0);
  expect(rebah(JATUH.tamat)).toBe(0);
  expect(rebah(1)).toBe(1);
  expect(klipJatuh(1.3)).toEqual({ klip: "jatuh", t: JATUH.tercampak });
  expect(klipJatuh(JATUH.baring)).toEqual({ klip: "bangun", t: 0 });
});

it("bersentuhan perlahan menggelongsor melepasi bucu, bukan melekat", () => {
  // Menghala +z; bucu menolak ke belakang dan ke kiri (+x).
  let m = { heading: 0, speed: 1 };
  for (let i = 0; i < 60; i++) m = gelongsor(m.heading, 1, { x: 0.3, z: -1 }, 0, 1 / 60);
  expect(m.heading).toBeGreaterThan(1);
  expect(m.speed).toBeGreaterThan(0.95);
  // Cermin bagi bucu di sebelah kiri.
  expect(gelongsor(0, 1, { x: -0.3, z: -1 }, 0, 0.1).heading).toBeLessThan(0);
  // Tepat ke dinding: berhenti sehingga pemandu memilih sisi.
  expect(gelongsor(0, 1, { x: 0, z: -1 }, 0, 0.1)).toEqual({ heading: 0, speed: 0.5 });
  expect(gelongsor(0, 1, { x: 0, z: -1 }, 1, 0.1).heading).toBeLessThan(0);
  // Tiang yang hampir di tengah: pemain baharu yang hanya menekan minyak tetap lepas di sisi yang terdekat.
  expect(gelongsor(0, 1, { x: 0.02, z: -1 }, 0, 0.1, true).heading).toBeGreaterThan(0);
  expect(gelongsor(0, 1, { x: 0.02, z: -1 }, 0, 0.1).heading).toBe(0);
  // Bergerak menjauhi benda itu: tiada perubahan.
  expect(gelongsor(0, 1, { x: 0, z: 1 }, 1, 0.1)).toEqual({ heading: 0, speed: 1 });
});
