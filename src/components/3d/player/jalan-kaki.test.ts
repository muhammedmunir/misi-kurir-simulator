import { describe, expect, it } from "vitest";
import { resolveCircle } from "../world-collision";
import { cariJalanKaki, lurusLapang } from "./jalan-kaki";

const R = 0.4;
const rumah = [{ minX: -5, maxX: 5, minZ: 4, maxZ: 8 }];
const dekat = (ke: { x: number; z: number }) => (p: { x: number; z: number }) => Math.hypot(p.x - ke.x, p.z - ke.z) < 2;

describe("jalan kaki ke kenderaan", () => {
  it("kawasan lapang: terus ke sasaran", () => {
    expect(cariJalanKaki({ x: 0, z: 0 }, { x: 3, z: 2 }, R, rumah, dekat({ x: 3, z: 2 }))).toEqual([{ x: 3, z: 2 }]);
  });

  it("mengelilingi bangunan tanpa menembusinya, dengan beberapa titik sahaja", () => {
    const dari = { x: 0, z: 0 };
    const ke = { x: 0, z: 12 };
    const jalan = cariJalanKaki(dari, ke, R, rumah, dekat(ke));
    if (!jalan) throw new Error("tiada laluan");
    expect(jalan.length).toBeLessThan(6);
    let p = dari;
    for (const q of jalan) {
      expect(lurusLapang(p, q, R, rumah)).toBe(true);
      expect(resolveCircle(q, R, rumah).hit).toBe(false);
      p = q;
    }
    expect(dekat(ke)(p)).toBe(true);
  });

  it("sasaran yang terkurung dilaporkan sebagai tiada laluan", () => {
    const kurung = [
      { minX: -4, maxX: 4, minZ: 6, maxZ: 7 },
      { minX: -4, maxX: 4, minZ: 13, maxZ: 14 },
      { minX: -4, maxX: -3, minZ: 6, maxZ: 14 },
      { minX: 3, maxX: 4, minZ: 6, maxZ: 14 },
    ];
    const ke = { x: 0, z: 10 };
    expect(cariJalanKaki({ x: 0, z: 0 }, ke, R, kurung, dekat(ke))).toBeNull();
  });
});
