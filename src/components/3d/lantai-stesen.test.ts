import { CHARGE_STATIONS, facingRotation } from "@/vehicles/charge-stations";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import { expect, it } from "vitest";
import { arasHos, elakTiang } from "./lantai-stesen";

const dunia = (st: (typeof CHARGE_STATIONS)[number], x: number, z: number) => {
  const r = facingRotation(st);
  return [
    st.position.x + x * Math.cos(r) + z * Math.sin(r),
    st.position.z - x * Math.sin(r) + z * Math.cos(r),
  ] as const;
};

it("hos naik ke atas pulau pam, tapak pengecas dan penahan tayar di setiap stesen", () => {
  for (const { position: p } of FUEL_STATIONS) {
    expect(arasHos(p.x + 2.05, p.z)).toBeCloseTo(0.24);
    expect(arasHos(p.x, p.z)).toBeCloseTo(0.09);
  }
  for (const st of CHARGE_STATIONS) {
    const cas = st.kind === "cas";
    expect(arasHos(...dunia(st, cas ? 0.85 : 0, cas ? -2.03 : -1.93)), st.id).toBeCloseTo(0.21);
    expect(arasHos(...dunia(st, cas ? 1.75 : 2, cas ? -3.6 : -2.8)), st.id).toBeCloseTo(0.2);
    expect(arasHos(...dunia(st, 0, 1)), st.id).toBeCloseTo(0.09);
  }
});

it("cerun aras hos lembut, tanpa lompatan di tepi objek", () => {
  const p = FUEL_STATIONS[0].position;
  let lama = arasHos(p.x, p.z);
  for (let x = 0; x < 3.5; x += 0.01) {
    const kini = arasHos(p.x + x, p.z + 0.4);
    expect(Math.abs(kini - lama)).toBeLessThan(0.02);
    lama = kini;
  }
});

it("hos tidak menembusi bolard, tetapi yang tinggi dibiarkan", () => {
  const st = CHARGE_STATIONS[0];
  const [x, z] = dunia(st, 1.33, -2.98);
  const rendah = { x: x + 0.01, y: 0.2, z };
  elakTiang(rendah, 0.02);
  expect(Math.hypot(rendah.x - x, rendah.z - z)).toBeCloseTo(0.12);
  const tinggi = { x, y: 1.2, z };
  elakTiang(tinggi, 0.02);
  expect(tinggi).toEqual({ x, y: 1.2, z });
});
