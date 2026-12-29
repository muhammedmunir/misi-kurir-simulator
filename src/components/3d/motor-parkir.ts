/** Motosikal penduduk yang diparkir berderet di hadapan kedai. Kedudukan sahaja; kedua-dua rupa melukisnya sendiri. */
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import { KEDAI_RUPA } from "@/world/kedai-rupa";
import { type Placement, blockPlacements, placementFootprint } from "./city-blocks";
import { neighbourhoods } from "./neighbourhood";

export const MODEL_MOTOR = "scooter/delivery-scooter";
const UKURAN = { w: 0.7, h: 1.1, d: 1.85 };
const JARAK = 0.8;

/** Tempat yang mesti lapang untuk pemain berdiri, memarkir atau membuka panel. */
const lapang = [
  ...DELIVERY_ZONES.flatMap((z) => [z.position, ...(z.parking ? [z.parking] : [])]).map((p) => ({ ...p, r: 4.5 })),
  ...CHARGE_STATIONS.map((s) => ({ ...s.position, r: Math.max(s.halfX, s.halfZ) + 2 })),
  ...FUEL_STATIONS.map((s) => ({ ...s.position, r: s.radius + 2 })),
  ...Object.values(KEDAI_RUPA).map((k) => ({ ...k.position, r: 3 })),
];

export function motorParkir(): Placement[] {
  const blok = blockPlacements();
  const pejal = blok.filter((p) => p.solid || p.model.endsWith("/detail-parasol-a")).map(placementFootprint);
  const hasil: Placement[] = [];
  const letak = (x: number, z: number, rotY: number) => {
    const p = { model: MODEL_MOTOR, x, z, rotY, ...UKURAN, solid: false };
    const k = placementFootprint(p);
    if (lapang.some((l) => Math.hypot(l.x - x, l.z - z) < l.r)) return;
    if (
      pejal.some(
        (b) => k.minX < b.maxX + 0.5 && b.minX < k.maxX + 0.5 && k.minZ < b.maxZ + 0.5 && b.minZ < k.maxZ + 0.5,
      )
    )
      return;
    hasil.push(p);
  };
  const pusat = (v: number) => Math.floor(v / 40) * 40 + 20;
  // Setiap deretan kedai mempunyai satu tong sampah; ia memberitahu arah hadapan deretan itu.
  for (const { x, z, rotY } of blok.filter((p) => p.model.endsWith("/dumpster"))) {
    const [bx, bz] = [pusat(x), pusat(z)];
    const benih = Math.abs(Math.round(bx * 3 + bz * 7)) / 20;
    // Kelompok di antara pintu kedai, supaya laluan ke setiap pintu kekal terbuka.
    for (const [i, u] of [-7, 0, 7].entries()) {
      const bilangan = 2 + ((benih + i * 2) % 4);
      for (let k = 0; k < bilangan; k++) {
        const s = u + (k - (bilangan - 1) / 2) * JARAK;
        const v = 11.9 + (((benih + i * 5 + k * 3) % 5) - 2) * 0.06;
        letak(
          bx + s * Math.cos(rotY) + v * Math.sin(rotY),
          bz - s * Math.sin(rotY) + v * Math.cos(rotY),
          // Kebanyakannya masuk terus menghadap kedai; ada yang diundur.
          rotY + ((benih + i + k) % 5 === 0 ? 0 : Math.PI),
        );
      }
    }
  }
  for (const [x, z, jenis] of neighbourhoods)
    if (jenis === "kedai" || jenis === "surau")
      for (let k = 0; k < 4; k++) letak(x + 3.7 + k * JARAK, z + 4.75 + (k % 2) * 0.07, Math.PI);
  return hasil;
}
