import { describe, expect, it } from "vitest";
import { PANDUAN, kenalPelayar } from "./pelayar";

const CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

describe("panduan kad grafik", () => {
  it("mengenal pelayar yang semuanya mengaku Chrome atau Safari", () => {
    expect(kenalPelayar(CHROME)).toBe("chrome");
    expect(kenalPelayar(CHROME, true)).toBe("brave");
    expect(kenalPelayar(`${CHROME} Edg/140.0.0.0`)).toBe("edge");
    expect(kenalPelayar(`${CHROME} OPR/120.0.0.0`)).toBe("opera");
    expect(kenalPelayar("Mozilla/5.0 (Windows NT 10.0; rv:140.0) Gecko/20100101 Firefox/140.0")).toBe("firefox");
    expect(kenalPelayar("Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/19.0 Safari/605.1.15")).toBe("safari");
  });

  it("setiap pelayar mempunyai langkah", () => {
    for (const p of Object.values(PANDUAN)) expect(p.langkah.length).toBeGreaterThan(1);
  });
});
