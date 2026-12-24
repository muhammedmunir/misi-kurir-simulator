import { expect, it } from "vitest";
import { codChange, codChangeOptions } from "./cod";

it("baki yang betul sentiasa antara tiga pilihan, juga bagi jumlah beberapa parsel", () => {
  for (let jumlah = 10; jumlah <= 500; jumlah += 0.5) {
    const pilihan = codChangeOptions(jumlah);
    expect(pilihan, `RM${jumlah}`).toContain(codChange(jumlah));
    expect(new Set(pilihan).size).toBe(3);
    expect(Math.min(...pilihan)).toBeGreaterThanOrEqual(0);
  }
});
