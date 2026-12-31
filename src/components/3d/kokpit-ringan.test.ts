import { VEHICLE_CATALOG, isCarLike } from "@/vehicles/catalog";
import { describe, expect, it } from "vitest";
import { cabin } from "./driving";
import { kelengkapanRingan } from "./kelengkapan-ringan";
import { buatKokpitRingan, buatPapanRingan } from "./kokpit-ringan";
import { playerCarFit } from "./player-car-fit";

describe("kokpit rupa ringan", () => {
  it.each(VEHICLE_CATALOG.map((v) => [v.id, v.kind] as const))("%s", (id, kind) => {
    const g = buatKokpitRingan(id, "#17816d");
    const { panel } = kelengkapanRingan(id, isCarLike(kind));
    const motor = !isCarLike(kind) && kind !== "basikal";
    expect(!!g).toBe(motor);
    expect(!!panel).toBe(motor);
    if (!g) return;
    const { position: p, normal: n } = g.attributes;
    let rosak = 0;
    for (let i = 0; i < p.count; i++)
      if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i)) || !(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.5))
        rosak++;
    expect(rosak).toBe(0);
    // Rupa ringan ialah untuk telefon lama.
    expect((g.index?.count ?? 0) / 3).toBeLessThan(3500);
    g.dispose();
  });
  it.each(VEHICLE_CATALOG.filter((v) => isCarLike(v.kind)).map((v) => v.id))("papan pemuka %s", (id) => {
    const { papan } = kelengkapanRingan(id, true);
    if (!papan) throw new Error("tiada papan pemuka");
    const g = buatPapanRingan(papan.kelas, cabin(playerCarFit(id).model));
    expect(Array.from(g.attributes.position.array).every(Number.isFinite)).toBe(true);
    expect(Array.from(g.attributes.normal.array).every(Number.isFinite)).toBe(true);
    expect((g.index?.count ?? g.attributes.position.count) / 3).toBeLessThan(9000);
    g.dispose();
  });
});
