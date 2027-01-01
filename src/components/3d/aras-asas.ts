import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { INDUSTRIAL_ACCESS_Z, INDUSTRIAL_ROAD_WIDTH } from "@/world/industrial";
import { ROAD_WIDTH, WORLD_RING } from "./road-tiles";

/** Aras jubin jalan dan simen yang dilukis dalam rupa ringan (m). */
export const ARAS = { aspal: 0.06, kakiLima: 0.12, gudang: 0.06, pelataran: 0.03, stesen: 0.08 };
/** Aspal meliputi 80% lebar jubin; bakinya kaki lima di kedua-dua sisi. */
const ASPAL = 0.4;
/** Kaki dan tayar menaiki bebendul dalam jarak ini supaya tidak melompat. */
const NAIK = 0.12;

const halus = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const jarakGaris = (v: number) => {
  const had = WORLD_RING;
  return Math.abs(v - Math.max(-had, Math.min(had, Math.round(v / 40) * 40)));
};
/** `d` = jarak ke garis tengah jalan yang terdekat. */
function arasJalan(d: number, lebar: number): number {
  const tepi = lebar * ASPAL;
  const { aspal, kakiLima } = ARAS;
  const atas = aspal + (kakiLima - aspal) * halus(tepi - NAIK, tepi + NAIK, d);
  return atas * (1 - halus(lebar / 2 - NAIK, lebar / 2 + NAIK, d));
}

/** Tapak simen stesen minyak, cas dan tukar bateri. */
const TAPAK = [...FUEL_STATIONS, ...CHARGE_STATIONS].map((s) => ({
  ...s.position,
  hx: "halfX" in s ? s.halfX : 7,
  hz: "halfZ" in s ? s.halfZ : 6,
}));

/** Aras lantai simen di dalam tapak stesen, 0 di luarnya; kaki dan tayar menaiki tepinya beransur-ansur. */
export function arasStesen(x: number, z: number): number {
  let aras = 0;
  for (const t of TAPAK) {
    const dalam = Math.min(t.hx - Math.abs(x - t.x), t.hz - Math.abs(z - t.z));
    if (dalam > 0) aras = Math.max(aras, ARAS.stesen * halus(0, NAIK, dalam));
  }
  return aras;
}

/** Ketinggian permukaan di bawah kaki dan tayar dalam rupa ringan. */
export function arasAsas(x: number, z: number): number {
  const dx = Math.abs(x - WAREHOUSE.center.x);
  const depan = WAREHOUSE.center.z - WAREHOUSE.depth / 2 - z;
  if (dx < WAREHOUSE.width / 2 && Math.abs(z - WAREHOUSE.center.z) < WAREHOUSE.depth / 2) return ARAS.gudang;
  if (dx < WAREHOUSE.width / 2 + 2.7 && depan >= 0 && depan < 6.5) return ARAS.pelataran;
  const jalan = arasTanah(x, z);
  for (const t of TAPAK)
    if (Math.abs(x - t.x) <= t.hx && Math.abs(z - t.z) <= t.hz) return Math.max(ARAS.stesen, jalan);
  return jalan;
}

function arasTanah(x: number, z: number): number {
  const tepiBandar = WORLD_RING + ROAD_WIDTH / 2;
  if (x > tepiBandar) {
    const mendatar = Math.min(...INDUSTRIAL_ACCESS_Z.map((l) => Math.abs(z - l)));
    const [za, zb] = [Math.min(...INDUSTRIAL_ACCESS_Z), Math.max(...INDUSTRIAL_ACCESS_Z)];
    const penghubung = z > za && z < zb ? Math.abs(x - 240) : Number.POSITIVE_INFINITY;
    return arasJalan(Math.min(mendatar, penghubung), INDUSTRIAL_ROAD_WIDTH);
  }
  if (Math.max(Math.abs(x), Math.abs(z)) > tepiBandar) return 0;
  return arasJalan(Math.min(jarakGaris(x), jarakGaris(z)), ROAD_WIDTH);
}
