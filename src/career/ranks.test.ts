import { expect, it } from "vitest";
import { basePay, grades, rank } from "./ranks";
it("pangkat dan kadar bayaran memerlukan kedua-dua syarat", () => {
  for (const [i, g] of grades.entries()) {
    expect(rank({ level: g.level, reputation: g.rep })).toBe(i);
    expect(basePay(100, i)).toBeCloseTo(100 + g.bonus);
    if (i) {
      expect(rank({ level: g.level - 1, reputation: 100 })).toBe(i - 1);
      expect(rank({ level: 99, reputation: g.rep - 1 })).toBe(i - 1);
    }
  }
});
