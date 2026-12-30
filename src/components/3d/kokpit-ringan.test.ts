import { VEHICLE_CATALOG, isCarLike } from "@/vehicles/catalog";
import { describe, expect, it } from "vitest";
import { kelengkapanRingan } from "./kelengkapan-ringan";
import { buatKokpitRingan } from "./kokpit-ringan";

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
});
