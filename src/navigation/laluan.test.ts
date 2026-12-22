import { DELIVERY_ZONES, zoneById } from "@/lib/delivery-system";
import { INDUSTRIAL_ZONES } from "@/world/industrial";
import { describe, expect, it } from "vitest";
import { JALAN, belokanSeterusnya, cariLaluan, panjang } from "./laluan";
import { toMinimap } from "./minimap-math";

const atasJalan = (p: { x: number; z: number }) =>
  JALAN.some((j) => (j.ax === "x" ? p.z === j.v && p.x >= j.a && p.x <= j.b : p.x === j.v && p.z >= j.a && p.z <= j.b));

describe("laluan ikut jalan", () => {
  it("setiap alamat boleh dicapai dari gudang; semua titik di jalan dan setiap langkah selari paksi", () => {
    for (const zon of [...DELIVERY_ZONES, ...INDUSTRIAL_ZONES]) {
      const t = cariLaluan({ x: 19, z: 8 }, zon.parking ?? zon.position);
      expect(t.every(atasJalan), zon.name).toBe(true);
      for (let i = 1; i < t.length; i++) expect(t[i].x === t[i - 1].x || t[i].z === t[i - 1].z, zon.name).toBe(true);
    }
  });

  it("jarak ialah Manhattan pada grid bandar, dan laluan tidak berliku-liku", () => {
    const t = cariLaluan({ x: -120, z: -80 }, { x: 80, z: 40 });
    expect(panjang(t)).toBe(320);
    expect(t).toHaveLength(3);
  });

  it("kilang di seberang sungai dicapai melalui jalan masuk industri", () => {
    const kilang = zoneById("zone-industri-3");
    if (!kilang?.parking) throw new Error("zon tiada");
    const t = cariLaluan({ x: 19, z: 8 }, kilang.parking);
    expect(t.at(-1)).toMatchObject({ x: 272, z: -40 });
    expect(t.some((p) => p.z === -40)).toBe(true);
  });

  it("belokan kanan dan kiri sepadan dengan peta mini; terlepas arah meminta pusing balik", () => {
    for (const h of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const depan = { x: Math.round(Math.sin(h)) * 40, z: Math.round(Math.cos(h)) * 40 };
      for (const sisi of [1, -1]) {
        const c = {
          x: depan.x - sisi * Math.round(Math.cos(h)) * 40,
          z: depan.z + sisi * Math.round(Math.sin(h)) * 40,
        };
        const b = belokanSeterusnya([{ x: 0, z: 0 }, depan, c], h);
        expect(b).toEqual({ jenis: toMinimap(c, { x: 0, z: 0 }, h).x > 0 ? "kanan" : "kiri", jarak: 40 });
      }
      // Belum menghadap jalan: arahan pertama ialah masuk ke jalan itu, ikut sisi pada peta mini.
      for (const beza of [Math.PI / 2, -Math.PI / 2])
        expect(belokanSeterusnya([{ x: 0, z: 0 }, depan], h + beza)).toEqual({
          jenis: toMinimap(depan, { x: 0, z: 0 }, h + beza).x > 0 ? "kanan" : "kiri",
          jarak: 0,
        });
      expect(belokanSeterusnya([{ x: 0, z: 0 }, depan], h + Math.PI).jenis).toBe("pusing");
      expect(belokanSeterusnya([{ x: 0, z: 0 }, depan], h)).toEqual({ jenis: "lurus", jarak: 40 });
    }
  });
});
