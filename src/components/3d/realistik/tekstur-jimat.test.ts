import { describe, expect, it } from "vitest";
import { teksturJimat } from "../rupa";
import { saizJimat } from "./tekstur-jimat";

describe("tekstur telefon bermemori kecil", () => {
  it("mengecilkan gambar besar, mengekalkan nisbah dan tidak pernah membesarkan", () => {
    expect(saizJimat(1024, 1024)).toEqual([512, 512]);
    expect(saizJimat(768, 768)).toEqual([384, 384]);
    expect(saizJimat(3072, 813)).toEqual([1024, 271]);
    expect(saizJimat(512, 512)).toEqual([512, 512]);
    expect(saizJimat(256, 64)).toEqual([256, 64]);
  });

  it("hanya untuk telefon lemah; telefon kuat dan komputer kekal penuh", () => {
    const poco = { pelukis: "Adreno (TM) 810", sentuh: true, memori: 8 };
    expect(teksturJimat(poco)).toBe(false);
    expect(teksturJimat({ ...poco, memori: 4 })).toBe(true);
    expect(teksturJimat({ pelukis: "Mali-G52 MC2", sentuh: true, memori: 8 })).toBe(true);
    expect(teksturJimat({ pelukis: "Intel UHD", sentuh: false, memori: 4 })).toBe(false);
  });
});
