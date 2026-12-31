import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { type Kamus, halamanDwibahasa, terjemah } from "./terjemah";

const kamus: Kamus = JSON.parse(readFileSync("portal/inggeris.json", "utf8"));
const dibiarkan: string[] = JSON.parse(readFileSync("portal/dibiarkan.json", "utf8"));

const TIADA = /^src\/(__contract__|dev)\/|\.(test|ujian)\.|\.d\.ts$|\/glsl\.ts$/;
const fail = readdirSync("src", { recursive: true, encoding: "utf8" })
  .map((f) => `src/${f.replaceAll("\\", "/")}`)
  .filter((f) => /\.tsx?$/.test(f) && !TIADA.test(f));

/** Kod pelorek, fon dan warna kanvas, dan nama fail bukan ayat. */
const KOD =
  /;\s*$|[{]\s*$|(?<!\$\{\d+)\}\s*$|[;{]\s*\n|(?<!\$\{\d+)\}\s*\n|gl_|totalEmissiveRadiance|warnaKabus, |vec[234]|#include|varying|uniform|sans-serif|rgba?\(|px |^\W*$|^[#.@/]|:\/\/|^[a-z-]+(--?[a-z_]+)+( |$)|^M[\d ]|\.(glb|webp|jpg|png)|^(Key|Arrow|Digit|Shift|Space|Enter|Escape|Tab)|^[\w./:|()+-]*(\$\{\d+\}[\w./:|()+-]*)+$|^[a-z]+\(|^[A-Z][a-z]+([A-Z][a-z]*)+$/;

describe("terjemahan Bahasa Inggeris", () => {
  it("setiap teks yang dilihat pemain ada dalam kamus", () => {
    const lepas = new Set(dibiarkan);
    const tiada = new Set<string>();
    for (const f of fail)
      terjemah(readFileSync(f, "utf8"), f, kamus, ({ teks, ada }) => {
        if (!ada && !lepas.has(teks) && !KOD.test(teks)) tiada.add(`${f}: ${teks}`);
      });
    expect([...tiada]).toEqual([]);
  }, 60_000);

  it("mengekalkan nilai, ruang dan nama dalaman", () => {
    const k = { "Hantar ${0} ke ${1}": "To ${1}: ${0}", Tutup: "Close", "src/a.tsx#penuh": "full" };
    const t = (kod: string, f = "src/a.tsx") => terjemah(kod, f, k);
    expect(t('const a = `Hantar ${x ? "Tutup" : y} ke ${z}`;')).toBe('const a = `To ${z}: ${x ? "Close" : y}`;');
    expect(t("const a = <p>\n  Tutup{b}</p>;")).toBe('const a = <p>{"Close"}{b}</p>;');
    expect(t('const a = <p title="Tutup" className="Tutup" />;')).toBe(
      'const a = <p title={"Close"} className="Tutup" />;',
    );
    expect(t('const a = { "Tutup": 1 }["Tutup"];')).toBe('const a = { "Close": 1 }["Close"];');
    const s = { "${0} parsel": "${0} ${0:parcel|parcels}", hantaran: "${0:delivery|deliveries}" };
    expect(terjemah("const a = `${n} parsel`;", "src/a.ts", s)).toBe(
      'const a = `${n} ${Number(n) === 1 ? "parcel" : "parcels"}`;',
    );
    expect(terjemah("const a = <b>{n} hantaran</b>;", "src/a.tsx", s)).toBe(
      'const a = <b>{n}{" " + (Number(n) === 1 ? "delivery" : "deliveries")}</b>;',
    );
    expect(t('const a = "penuh";')).toBe('const a = "full";');
    expect(t('const a = "penuh";', "src/b.ts")).toBe('const a = "penuh";');
  });

  it("mod dwibahasa menyimpan kedua-dua teks, termasuk nama sifat, dan membiarkan jenis", () => {
    const k = { Tutup: "Close", "Hantar ${0}": "Deliver ${0}" };
    const t = (kod: string) => terjemah(kod, "src/a.tsx", k, undefined, "dwibahasa");
    expect(t('type A = "Tutup"; const a = { "Tutup": `Hantar ${n}` };')).toBe(
      'type A = "Tutup"; const a = { [(globalThis.__EN ? "Close" : "Tutup")]: (globalThis.__EN ? `Deliver ${n}` : `Hantar ${n}`) };',
    );
    expect(t("const a = <p>\n  Tutup\n</p>;")).toBe('const a = <p>{(globalThis.__EN ? "Close" : "Tutup"\n\n)}</p>;');
    expect(halamanDwibahasa('<p>Muat semula</p><script>a("Muat semula")</script>', { "Muat semula": "Reload" })).toBe(
      '<p data-en="Reload">Muat semula</p><script>a((window.__EN ? "Reload" : "Muat semula"))</script>',
    );
  });

  it("setiap nilai dalam ayat Melayu ada juga dalam ayat Inggeris", () => {
    const nilai = (s: string) => (s.match(/\$\{\d+\}/g) ?? []).sort().join();
    expect(Object.entries(kamus).filter(([m, i]) => !m.includes("#/") && nilai(m) !== nilai(i))).toEqual([]);
  });
});
