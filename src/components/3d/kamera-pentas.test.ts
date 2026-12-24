import { TEMPAT_PENTAS } from "@/store/pentas";
import { expect, it } from "vitest";
import { cameraObstacles, containing } from "./camera-collision";
import { arahTerbang } from "./kamera-pentas";

it("pembukaan permainan baharu tidak menembusi mana-mana bangunan", () => {
  const { x, z } = TEMPAT_PENTAS.pos;
  const akhir = { sudut: Math.PI, jejari: 4.7, tinggi: 2.3 };
  const pusing = arahTerbang({ x, y: 1, z }, akhir);
  const kotak = cameraObstacles();
  for (let i = 0; i <= 200; i++) {
    const t = i / 200;
    const a = akhir.sudut + pusing * (1 - t);
    const r = 95 + (akhir.jejari - 95) * t;
    const p = { x: x + Math.sin(a) * r, y: 62 + (akhir.tinggi - 62) * t, z: z + Math.cos(a) * r };
    expect(containing(p, kotak), `t=${t}`).toEqual([]);
  }
});
