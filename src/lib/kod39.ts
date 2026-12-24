/** Kod bar Code 39 sebenar: boleh diimbas, bukan corak hiasan. */
const AKSARA: Record<string, string> = {
  "0": "nnnwwnwnn",
  "1": "wnnwnnnnw",
  "2": "nnwwnnnnw",
  "3": "wnwwnnnnn",
  "4": "nnnwwnnnw",
  "5": "wnnwwnnnn",
  "6": "nnwwwnnnn",
  "7": "nnnwnnwnw",
  "8": "wnnwnnwnn",
  "9": "nnwwnnwnn",
  A: "wnnnnwnnw",
  B: "nnwnnwnnw",
  C: "wnwnnwnnn",
  D: "nnnnwwnnw",
  E: "wnnnwwnnn",
  F: "nnwnwwnnn",
  G: "nnnnnwwnw",
  H: "wnnnnwwnn",
  I: "nnwnnwwnn",
  J: "nnnnwwwnn",
  K: "wnnnnnnww",
  L: "nnwnnnnww",
  M: "wnwnnnnwn",
  N: "nnnnwnnww",
  O: "wnnnwnnwn",
  P: "nnwnwnnwn",
  Q: "nnnnnnwww",
  R: "wnnnnnwwn",
  S: "nnwnnnwwn",
  T: "nnnnwnwwn",
  U: "wwnnnnnnw",
  V: "nwwnnnnnw",
  W: "wwwnnnnnn",
  X: "nwnnwnnnw",
  Y: "wwnnwnnnn",
  Z: "nwwnwnnnn",
  "-": "nwnnnnwnw",
  "*": "nwnnwnwnn",
};
const LEBAR = 2.5;

/** Teks yang boleh dicetak sebagai Code 39; aksara lain menjadi sempang. */
export const teksKod = (teks: string) => teks.toUpperCase().replace(/[^0-9A-Z]+/g, "-") || "-";

/** Laluan SVG setinggi 1 unit; `lebar` ialah jumlah modul. */
export function kod39(teks: string): { d: string; lebar: number } {
  let x = 0;
  let d = "";
  for (const aksara of `*${teksKod(teks)}*`) {
    [...AKSARA[aksara]].forEach((jenis, i) => {
      const lebar = jenis === "w" ? LEBAR : 1;
      if (i % 2 === 0) d += `M${x} 0h${lebar}v1h-${lebar}z`;
      x += lebar;
    });
    x += 1;
  }
  return { d, lebar: x - 1 };
}
