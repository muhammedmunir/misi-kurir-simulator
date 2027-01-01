import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { JEJARI_HOS, RUAS_HOS, jalurHos } from "./hos-jalur";
import { arasHos } from "./lantai-stesen";
import { PUNCA } from "./player/aksi-stesen";

const titik = Array.from({ length: RUAS_HOS + 1 }, () => new Vector3());
const semua = PUNCA.flatMap((s) => s.punca).filter((p) => p.jenis !== "bateri");

describe("jalur hos", () => {
  it("tidak tenggelam di lantai, pulau atau penahan tayar semasa tergantung", () => {
    for (const p of semua) {
      jalurHos(p, p.pos, p.putar, titik);
      for (const q of titik) expect(q.y).toBeGreaterThan(arasHos(q.x, q.z) + JEJARI_HOS - 1e-6);
    }
  });

  it("berbaring di atas permukaan apabila ditarik ke mana-mana tempat letak kenderaan", () => {
    const putar = new Quaternion();
    for (const p of semua)
      for (let sudut = -1.2; sudut <= 1.2; sudut += 0.3)
        for (const jauh of [0.8, 1.6, 2.4, 3.2]) {
          const arah = p.luar.clone().applyAxisAngle(new Vector3(0, 1, 0), sudut);
          const pos = p.pos.clone().addScaledVector(arah, jauh).setY(0.85);
          putar.setFromUnitVectors(new Vector3(0, 0, 1), arah);
          jalurHos(p, pos, putar, titik);
          let panjang = 0;
          titik.forEach((q, i) => {
            expect(Number.isFinite(q.x + q.y + q.z)).toBe(true);
            expect(q.y).toBeGreaterThan(arasHos(q.x, q.z) + JEJARI_HOS - 1e-6);
            if (i) panjang += q.distanceTo(titik[i - 1]);
          });
          expect(titik[0].distanceTo(p.saluran)).toBeLessThan(1e-6);
          expect(panjang).toBeLessThan(6);
        }
  });
});
