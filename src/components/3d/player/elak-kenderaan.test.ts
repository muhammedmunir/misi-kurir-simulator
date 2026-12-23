import { describe, expect, it } from "vitest";
import { type Titik, elakKenderaan } from "./elak-kenderaan";

const W = 0.9;
const L = 2.2;

/** Titik dalam rangka kenderaan. */
function setempat({ x, z }: Titik, k: Titik & { heading: number }): Titik {
  const dx = x - k.x;
  const dz = z - k.z;
  return {
    x: dx * Math.cos(k.heading) - dz * Math.sin(k.heading),
    z: dx * Math.sin(k.heading) + dz * Math.cos(k.heading),
  };
}

function tembus(laluan: Titik[], k: Titik & { heading: number }) {
  return laluan.slice(1).some((q, i) => {
    const p = laluan[i];
    return Array.from({ length: 101 }, (_, n) => n / 100).some((t) => {
      const s = setempat({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }, k);
      return Math.abs(s.x) < W && Math.abs(s.z) < L;
    });
  });
}

describe("elakKenderaan", () => {
  it("berjalan terus apabila tiada kenderaan di laluan", () => {
    const ke = { x: 5, z: 6 };
    expect(elakKenderaan({ x: 5, z: -6 }, ke, { x: 0, z: 0, heading: 0 }, W, L)).toEqual([ke]);
  });

  it("tidak menembusi badan dari mana-mana sisi dan arah kenderaan", () => {
    for (let h = 0; h < 8; h++) {
      const k = { x: 12, z: -7, heading: (h * Math.PI) / 4 + 0.1 };
      for (let a = 0; a < 12; a++)
        for (let b = 0; b < 12; b++) {
          const pada = (n: number) => ({
            x: k.x + 3.1 * Math.cos((n * Math.PI) / 6),
            z: k.z + 3.1 * Math.sin((n * Math.PI) / 6),
          });
          const ke = pada(b);
          const laluan = elakKenderaan(pada(a), ke, k, W, L);
          expect(laluan.at(-1)).toBe(ke);
          expect(tembus([pada(a), ...laluan], k), `arah ${h}, ${a} ke ${b}`).toBe(false);
        }
    }
  });

  it("keluar ke sisi sasaran apabila bermula di dalam badan", () => {
    const k = { x: 0, z: 0, heading: 0 };
    const laluan = elakKenderaan({ x: 0.1, z: 0.5 }, { x: 3, z: 0.5 }, k, W, L);
    expect(laluan[0].x).toBeGreaterThan(W);
    expect(tembus(laluan, k)).toBe(false);
  });
});
