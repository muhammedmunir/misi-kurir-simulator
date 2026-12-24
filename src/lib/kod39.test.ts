import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { kod39, teksKod } from "./kod39";

it("setiap aksara ialah lima bar dan empat ruang, dengan tiga daripadanya lebar", () => {
  const { d, lebar } = kod39("A");
  const bar = [...d.matchAll(/M([\d.]+) 0h([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  expect(bar).toHaveLength(15);
  // *A*: tiga aksara × (6 sempit + 3 lebar) + dua jurang antara aksara.
  expect(lebar).toBe(3 * (6 + 3 * 2.5) + 2);
  bar.slice(1).forEach(([x], i) => expect(x).toBeGreaterThan(bar[i][0] + bar[i][1] - 1e-9));
  expect(bar[14][0] + bar[14][1]).toBe(lebar);
});

it("nama pemain dengan ruang, tanda atau huruf beraksen tetap boleh dicetak", () => {
  expect(teksKod("Aiman bin Ali")).toBe("AIMAN-BIN-ALI");
  expect(teksKod("🙂")).toBe("-");
  expect(() => kod39("Zoë 'Ⅳ'")).not.toThrow();
});

it("skrin pembuka mencetak kod bar yang sama", () => {
  expect(readFileSync("index.html", "utf8")).toContain(kod39("MISI-KURIR").d);
});
