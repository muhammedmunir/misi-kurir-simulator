/** Tempat gelanggang, padang kecil, kebun dan taman di tanah kosong berhampiran pusat: data tulen. */
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { blockPlacements } from "../city-blocks";
import { rawak } from "./bahan";

export type JenisLapangan = "badminton" | "bola" | "kebun" | "taman";
/** `w` sepanjang paksi x setempat; `putar` benar apabila paksi itu selari dengan z dunia. */
export type Lapangan = { jenis: JenisLapangan; x: number; z: number; w: number; d: number; putar: boolean };
type Petak = { x: number; z: number; hx: number; hz: number };

const SAIZ: Record<JenisLapangan, readonly [number, number]> = {
  badminton: [14.4, 7.1],
  bola: [10.6, 6.2],
  kebun: [7.4, 4.8],
  taman: [7.6, 5.4],
};
/** Tepi blok yang boleh diisi; selebihnya untuk pokok teduhan. */
const HAD = 12;
const PUSAT = [-60, -20, 20, 60];

const bertindih = (a: Petak, b: Petak, jarak: number) =>
  Math.abs(a.x - b.x) < a.hx + b.hx + jarak && Math.abs(a.z - b.z) < a.hz + b.hz + jarak;

/** Cari petak yang tidak menyentuh simen, denai, pokok, pagar, kereta atau pintu serahan. */
export function cariLapangan(keras: readonly Petak[]): Lapangan[] {
  const semua: Petak[] = [
    ...keras,
    ...blockPlacements()
      .filter((p) => !p.model.includes("building"))
      .map((p) => ({ x: p.x, z: p.z, hx: Math.max(p.w, p.d) / 2, hz: Math.max(p.w, p.d) / 2 })),
    ...DELIVERY_ZONES.map(({ position }) => ({ x: position.x, z: position.z, hx: 3, hz: 3 })),
  ];
  const hasil: Lapangan[] = [];
  const cari = (elak: Petak[], bx: number, bz: number, jenis: JenisLapangan) => {
    for (const putar of [false, true]) {
      const [w, d] = SAIZ[jenis];
      const [hx, hz] = putar ? [d / 2, w / 2] : [w / 2, d / 2];
      for (let z = -HAD + hz; z <= HAD - hz; z += 0.5)
        for (let i = 0; i <= (HAD - hx) * 4; i++) {
          // Dari tengah ke tepi supaya gelanggang tidak rapat ke jalan.
          const x = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5;
          const p = { x: bx + x, z: bz + z, hx, hz };
          if (Math.abs(x) > HAD - hx || elak.some((e) => bertindih(p, e, 0.35))) continue;
          elak.push(p);
          hasil.push({ jenis, x: p.x, z: p.z, w, d, putar });
          return true;
        }
    }
    return false;
  };
  for (const bx of PUSAT)
    for (const bz of PUSAT) {
      const r = rawak(bx * 31 + bz * 7 + 977);
      const elak = semua.filter((e) => bertindih(e, { x: bx, z: bz, hx: HAD, hz: HAD }, 1));
      const besar: JenisLapangan[] = r() > 0.5 ? ["badminton", "bola"] : ["bola", "badminton"];
      if (!cari(elak, bx, bz, besar[0])) cari(elak, bx, bz, besar[1]);
      const kecil: JenisLapangan[] = r() > 0.45 ? ["kebun", "taman"] : ["taman", "kebun"];
      if (!cari(elak, bx, bz, kecil[0])) cari(elak, bx, bz, kecil[1]);
    }
  return hasil;
}
