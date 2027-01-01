/** Sasaran navigasi dan laluan pemain, dikongsi oleh papan arah, peta mini dan peta penuh. */
import { masalahKenderaan } from "@/bengkel/bantuan";
import { diketepikan } from "@/cabaran/asal";
import { sasaranLumba } from "@/cabaran/lumba";
import { sasaranPendek } from "@/cabaran/pendek";
import { playerState } from "@/components/3d/PlayerController";
import { petakGudang } from "@/components/3d/player/petak-gudang";
import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { useOnlineWorld } from "@/lib/online-world";
import { kiraPulang } from "@/malam/pulang";
import { RUMAH, type Tempat, tempatTerbuka, useTempat } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { energyStationFor } from "@/vehicles/charge-stations";
import { STATION_GUIDANCE_FRACTION } from "@/vehicles/fuel-stations";
import { activeVehicleOf } from "@/vehicles/garage";
import { pulanganKini } from "@/warehouse/pulangan";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { kenderaanMalam, syif } from "@/world/waktu-kerja";
import { pemainDiikut } from "./ikut-pemain";
import { type Titik, cariLaluan } from "./laluan";
import { currentNavTarget } from "./nav";

const MEJA = DELIVERY_ZONES[0];
type Sasaran = { name: string; position: Titik; parking?: Titik; type?: string };

/** Pintu gudang menghadap utara; laluan tamat di pelataran, bukan di jalan belakang. */
const PELATARAN = { x: WAREHOUSE.center.x, z: WAREHOUSE.center.z - WAREHOUSE.depth / 2 - 5 };
/** Lebih dekat daripada ini, anak panah terus lebih berguna daripada laluan jalan. */
const DEKAT = 24;
/** Pemandu mengekalkan laluan selagi masih ada selekoh, supaya papan arah tidak menyuruh memotong halaman. */
const DEKAT_PANDU = 11;
/** Kenderaan lebih jauh daripada ini (m) dari garis tengah jalan sedang berada di halaman. */
const HALAMAN = 7;

const keTempat = ({ nama, position, parking }: Tempat): Sasaran => ({ name: nama, position, parking });

/** Kenderaan berhenti di luar pintu gudang, jadi pemandu dibawa ke petaknya dan bukan ke meja isihan. */
export function sasaranNav(): Sasaran | null {
  const s = sasaranAsal();
  if (s?.type !== "pickup" || playerState.isOnFoot()) return s;
  const { x, z } = petakGudang(useGameStateStore.getState().activeVehicleId ?? "");
  return { ...s, position: { x, z } };
}

function sasaranAsal(): Sasaran | null {
  if (diketepikan()) return sasaranPendek();
  const lumba = sasaranLumba(playerState.getPosition());
  if (lumba) return lumba;
  const kawan = pemainDiikut();
  if (kawan) return { name: kawan.name, position: { x: kawan.x, z: kawan.z } };
  const online = useOnlineWorld.getState().active;
  const { tuju } = useTempat.getState();
  if (tuju && (tuju.jenis === "stesen" ? masalahKenderaan() === "habis" : tempatTerbuka(online).includes(tuju)))
    return keTempat(tuju);
  const { session } = useDeliveryStore.getState();
  const { vehicles, activeVehicleId, worldMinutes } = useGameStateStore.getState();
  const vehicle = activeVehicleOf(vehicles, activeVehicleId);
  const low = vehicle && vehicle.fuel < vehicle.specs.fuelCapacity * STATION_GUIDANCE_FRACTION;
  const lapang = session.phase === "idle" || session.phase === "complete";
  if (low && lapang) return energyStationFor(modelOf(activeVehicleId), playerState.getPosition());
  // Selepas 8 malam tiada parsel siang lagi: kurier dibawa pulang. Van dan lori masih mengambil kerja malam di gudang.
  if (lapang && !online && syif(worldMinutes) !== "siang" && !kenderaanMalam(modelOf(activeVehicleId)?.kind))
    return keTempat(RUMAH);
  // Masa pulang sudah suntuk: gudang didahulukan walaupun alamat seterusnya masih buka.
  if (kiraPulang()?.tahap === "merah" && !session.carry?.length) return MEJA;
  // Parsel yang diangkat dari kenderaan di halaman dibawa ke meja, bukan ke alamatnya yang sudah tutup.
  if (pulanganKini().sedia) return MEJA;
  return currentNavTarget(session, worldMinutes);
}

/** Titik di sisi jalan yang dituju oleh pemandu. */
export const pintuMasuk = (s: Sasaran): Titik => (s.type === "pickup" ? PELATARAN : (s.parking ?? s.position));

let ingat: { dari: Titik; ke: Titik; kaki: boolean; lurus: boolean; titik: Titik[] } | undefined;

/** Laluan jalan ke sasaran semasa; kosong apabila sasaran sudah dekat. Dikira semula setiap 3 m. */
export function laluanSemasa(sasaran = sasaranNav()): Titik[] {
  if (!sasaran) return [];
  const p = playerState.getPosition();
  const jarak = Math.hypot(sasaran.position.x - p.x, sasaran.position.z - p.z);
  const ke = pintuMasuk(sasaran);
  if (jarak < DEKAT && (playerState.isOnFoot() || jarak < DEKAT_PANDU)) return [];
  const kaki = playerState.isOnFoot();
  const beralih = ingat && (ingat.kaki !== kaki || ingat.ke.x !== ke.x || ingat.ke.z !== ke.z);
  if (!ingat || beralih || Math.hypot(ingat.dari.x - p.x, ingat.dari.z - p.z) > 3) {
    const dari = { x: p.x, z: p.z };
    const titik = cariLaluan(dari, ke);
    // Dari halaman, pemandu dibawa keluar ke jalan dahulu, bukan memintas palet dan rumput terus ke simpang.
    const diHalaman = !kaki && Math.hypot(titik[0].x - p.x, titik[0].z - p.z) > HALAMAN;
    ingat = { dari, ke, kaki, lurus: titik.length <= 2, titik: diHalaman ? [dari, ...titik] : titik };
  }
  // Selekoh terakhir sudah dilepasi: jalan lurus ke kotak parkir.
  return jarak < DEKAT && ingat.lurus ? [] : ingat.titik;
}
