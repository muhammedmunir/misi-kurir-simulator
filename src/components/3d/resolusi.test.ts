import { describe, expect, it } from "vitest";
import { ciptaResolusi } from "./resolusi";

const jalan = (langkah: (s: number) => number, fps: number, saat: number) => {
  let n = 0;
  for (let i = 0; i < fps * saat; i++) n = langkah(1 / fps);
  return n;
};

describe("resolusi yang menyesuaikan diri", () => {
  it("kekal penuh pada peranti yang lancar", () => {
    expect(jalan(ciptaResolusi(), 60, 30)).toBe(1.5);
    expect(jalan(ciptaResolusi(), 45, 30)).toBe(1.5);
  });

  it("turun selangkah demi selangkah pada telefon perlahan dan berhenti pada 1", () => {
    const langkah = ciptaResolusi();
    expect(jalan(langkah, 25, 3)).toBe(1.25);
    expect(jalan(langkah, 28, 3)).toBe(1);
    expect(jalan(langkah, 20, 20)).toBe(1);
  });

  it("tidak dinaikkan semula", () => {
    const langkah = ciptaResolusi();
    jalan(langkah, 25, 3);
    expect(jalan(langkah, 60, 30)).toBe(1.25);
  });

  it("tidak mengira tab yang tersembunyi atau satu sentakan", () => {
    const langkah = ciptaResolusi();
    for (let i = 0; i < 20; i++) {
      langkah(5);
      jalan(langkah, 60, 3);
      langkah(0.2);
    }
    expect(langkah(1 / 60)).toBe(1.5);
  });
});
