import { VEHICLE_CATALOG, isCarLike } from "@/vehicles/catalog";
import { Box3, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { TELEFON, buatPemegang, pasangBagi } from "./pemegang-telefon";

const DUA_RODA = VEHICLE_CATALOG.filter((m) => !isCarLike(m.kind)).map((m) => m.id);

describe.each([true, false])("pemegang telefon (realistik: %s)", (realistik) => {
  it.each(DUA_RODA)("%s: pengapit memeluk batang dan lengannya sampai ke telefon", (id) => {
    const p = pasangBagi(id, realistik);
    const { badan, pemegang, skrin, lengan } = buatPemegang(p);
    const jumlah = badan.index?.count ?? 0;
    expect(pemegang).toBeGreaterThan(0);
    expect(jumlah).toBeGreaterThan(pemegang);
    expect(jumlah / 3).toBeLessThan(1600);
    expect(Array.from(badan.attributes.position.array).every(Number.isFinite)).toBe(true);

    const kotak = new Box3().setFromBufferAttribute(badan.attributes.position as never);
    expect(kotak.containsPoint(new Vector3(...p.batang))).toBe(true);
    // Lengan sebenar pendek: telefon tidak terapung jauh dari hendalnya.
    expect(new Vector3(...p.batang).distanceTo(new Vector3(...p.telefon))).toBeLessThan(0.2);

    // Lengan tidak menembusi telefon: di dalam tapaknya, ia mesti berada di belakang.
    for (const t of lengan) {
      const diTapak = Math.abs(t.x) < TELEFON.w / 2 + 0.01 && Math.abs(t.y) < TELEFON.h / 2 + 0.01;
      if (diTapak) expect(t.z).toBeLessThan(-0.012);
    }

    const s = new Box3().setFromBufferAttribute(skrin.attributes.position as never);
    expect(s.max.x - s.min.x).toBeLessThan(TELEFON.w);
    expect(s.getCenter(new Vector3()).distanceTo(new Vector3(...p.telefon))).toBeLessThan(0.02);
    // Menghadap ke belakang dan ke atas, iaitu ke mata penunggang.
    const n = new Vector3().fromBufferAttribute(skrin.attributes.normal, 0);
    expect(n.z).toBeLessThan(-0.5);
    expect(n.y).toBeGreaterThan(0.5);
  });
});
