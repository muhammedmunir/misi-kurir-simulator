import { ROAD_LINES } from "@/components/3d/road-tiles";
import type { KenderaanBerhenti } from "./elak-parkir";
import {
  ACCEL,
  BRAKE,
  type NPCTrafficVehicle,
  STOP_LINE,
  STOP_SECONDS,
  jarakKeOrang,
  updateNPCTraffic,
} from "./npc-traffic";

/** Kitaran lampu isyarat (s). Semua tempoh dan fasa ialah gandaannya supaya lampu dan kereta sentiasa sepadan. */
const KITARAN = 12;
const LANGKAH = 0.1;
/**
 * Semua gelung sama tempohnya, jadi kedudukan antara kereta berulang tepat. `FASA` (gandaan kitaran) dicari
 * supaya tiada dua kereta bertemu di tengah simpang; ukur semula dalam ujian jika jalan atau laju berubah.
 */
const TEMPOH = 168;
const LAJU = 5.6;
const FASA = [0, 5, 9, 1, 6, 11, 2, 7, 12, 3, 7, 13, 4, 9, 12, 3, 11, 12, 5, 13] as const;
const GELUNG = ROAD_LINES.length * 2;
/** Kereta lewat sebanyak ini melompat ke jadualnya apabila tiada sesiapa berhampiran. */
const LEWAT_MAKS = 25;
const JAUH = 90;

type Titik = Pick<NPCTrafficVehicle, "heading" | "speed" | "direction" | "turn"> & { x: number; z: number };
type Jadual = { tempoh: number; mula: number; titik: Titik[]; paksi: "x" | "z"; jalan: number };
const jadual = new Map<number, Jadual>();

const titik = (v: NPCTrafficVehicle): Titik => ({
  x: v.position.x,
  z: v.position.z,
  heading: v.heading,
  speed: v.speed,
  direction: v.direction,
  turn: v.turn,
});

/** Satu pusingan penuh sebatang jalan, dirakam daripada simulasi trafik biasa tanpa kereta lain. */
function jadualGelung(gelung: number): Jadual {
  const sedia = jadual.get(gelung);
  if (sedia) return sedia;
  const paksi = gelung % 2 ? "x" : "z";
  const jalan = ROAD_LINES[gelung >> 1];
  // Pusingan bermula apabila lampu bagi paksi ini bertukar hijau.
  const mula = paksi === "x" ? KITARAN / 2 : 0;
  const z = paksi === "z";
  let v: NPCTrafficVehicle = {
    id: "jadual",
    position: { x: z ? jalan + 3 : -STOP_LINE, z: z ? -STOP_LINE : jalan - 3 },
    heading: z ? 0 : Math.PI / 2,
    speed: 0,
    cruise: LAJU,
    color: "",
    roadAxis: paksi,
    roadValue: jalan,
    direction: 1,
    lastStop: 0,
  };
  const isi = [titik(v)];
  let tempoh = 0;
  for (let k = 1; !tempoh; k++) {
    for (let j = 0; j < 2; j++)
      v = updateNPCTraffic([v], LANGKAH / 2, { signalTime: mula + (k - 1 + j / 2) * LANGKAH })[0];
    isi.push(titik(v));
    const s = z ? v.position.z : v.position.x;
    const tiba = v.direction === 1 && v.turn === undefined && Math.abs(s + STOP_LINE) < 1e-3;
    if (k * LANGKAH > 20 && tiba)
      tempoh = Math.max(TEMPOH, KITARAN * Math.ceil((k * LANGKAH + STOP_SECONDS) / KITARAN));
  }
  const hasil = { tempoh, mula, titik: isi, paksi, jalan } as const;
  jadual.set(gelung, hasil);
  return hasil;
}

function gelungKereta(i: number): { jadual: Jadual; fasa: number } {
  const gelung = (i * 5) % GELUNG;
  return { jadual: jadualGelung(gelung), fasa: KITARAN * FASA[i % FASA.length] };
}

/** Keadaan kereta ke-`i` pada saat pelayan `saat`. Hasilnya sama pada setiap peranti. */
export function keretaBerjadual(i: number, saat: number): NPCTrafficVehicle {
  const { jadual: j, fasa } = gelungKereta(i);
  const u = (((saat - j.mula + fasa) % j.tempoh) + j.tempoh) % j.tempoh;
  const akhir = j.titik.length - 1;
  const k = Math.min(akhir, Math.floor(u / LANGKAH));
  const a = j.titik[k];
  const b = j.titik[Math.min(akhir, k + 1)];
  const t = k === akhir ? 0 : u / LANGKAH - k;
  const pusing = Math.atan2(Math.sin(b.heading - a.heading), Math.cos(b.heading - a.heading));
  return {
    id: `npc-${i}`,
    position: { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t },
    heading: a.heading + pusing * t,
    speed: k === akhir ? 0 : a.speed + (b.speed - a.speed) * t,
    color: "",
    roadAxis: j.paksi,
    roadValue: j.jalan,
    direction: a.direction,
    turn: a.turn,
  };
}

type Sekitar = {
  player?: { x: number; z: number };
  pedestrians?: readonly { x: number; z: number; fade?: number }[];
  kenderaan?: KenderaanBerhenti;
};

/**
 * Trafik yang sama untuk semua pemain. Kereta mengikut jadual masa pelayan, berhenti untuk pemain
 * di hadapannya, kemudian mengejar jadual itu semula sedikit demi sedikit.
 */
export function trafikBersama(bilangan: number) {
  const lewat = new Float64Array(bilangan);
  const kadar = new Float64Array(bilangan).fill(1);
  let senarai: NPCTrafficVehicle[] = [];
  let dahulu: number | null = null;
  return (saat: number, sekitar: Sekitar = {}): NPCTrafficVehicle[] => {
    const ds = dahulu === null ? 0 : saat - dahulu;
    // Permulaan, tab yang lama tidak aktif, atau masa pelayan yang dibetulkan: terus ke jadual.
    if (dahulu === null || ds < 0 || ds > 1) {
      lewat.fill(0);
      kadar.fill(1);
      dahulu = saat;
      senarai = Array.from(lewat, (_, i) => keretaBerjadual(i, saat));
      return senarai;
    }
    dahulu = saat;
    const { player } = sekitar;
    senarai = senarai.map((v, i) => {
      const jelajah = keretaBerjadual(i, saat - ds - lewat[i]).speed;
      const orang = jarakKeOrang(v, sekitar);
      const bebas = Math.min(orang.bebas, kePemanduHadapan(v, senarai));
      let sasaran = lewat[i] > 0.02 ? 1.2 : 1;
      if (bebas <= 0) sasaran = 0;
      else if (jelajah > 0.3) sasaran = Math.min(sasaran, Math.sqrt(2 * BRAKE * bebas) / jelajah);
      // Semasa berhenti di garisan, masa menunggu dipendekkan dahulu kerana ia tidak kelihatan.
      if (jelajah < 0.05) kadar[i] = bebas > 0 && lewat[i] > 0.02 ? 3 : Math.min(1, sasaran);
      else {
        const v1 = Math.max(1, jelajah);
        kadar[i] = Math.max(kadar[i] - (BRAKE / v1) * ds, Math.min(sasaran, kadar[i] + (ACCEL / v1) * ds));
      }
      let maju = Math.min(kadar[i] * ds, lewat[i] + ds);
      if (jelajah > 0.05) maju = Math.min(maju, Math.max(0, bebas) / jelajah);
      lewat[i] += ds - maju;
      let baharu = keretaBerjadual(i, saat - lewat[i]);
      if (lewat[i] > LEWAT_MAKS && player) {
        const tepat = keretaBerjadual(i, saat);
        const jauh = [baharu, tepat].every(({ position: p }) => Math.hypot(p.x - player.x, p.z - player.z) > JAUH);
        if (jauh) {
          lewat[i] = 0;
          baharu = tepat;
        }
      }
      baharu.speed *= Math.min(1.2, ds > 0 ? maju / ds : 0);
      baharu.sisi = v.sisi;
      baharu.serong = v.serong;
      baharu.blocked = orang.pemain && baharu.speed < 0.2 ? (v.blocked ?? 0) + ds : 0;
      return baharu;
    });
    return senarai;
  };
}

function kePemanduHadapan(v: NPCTrafficVehicle, semua: readonly NPCTrafficVehicle[]): number {
  let bebas = Number.POSITIVE_INFINITY;
  for (const o of semua) {
    if (o.id === v.id || o.roadAxis !== v.roadAxis || o.roadValue !== v.roadValue || o.direction !== v.direction)
      continue;
    const beza = v.direction * (v.roadAxis === "z" ? o.position.z - v.position.z : o.position.x - v.position.x);
    if (beza > 0) bebas = Math.min(bebas, beza - 7);
  }
  return bebas;
}
