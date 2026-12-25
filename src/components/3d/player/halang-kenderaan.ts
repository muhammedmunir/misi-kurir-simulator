/** Pejalan kaki tidak menembusi badan kereta, van dan lori: miliknya yang diparkir dan trafik di jalan. */
import { liveTrafficRects } from "@/lib/npc-traffic";
import { useGameStateStore } from "@/store/gamestate";
import { carBody } from "@/vehicles/car";
import { modelOf } from "@/vehicles/catalog";
import { PLAYER_RADIUS, resolveCircle } from "../world-collision";
import { playerMutable } from "./state";

type Titik = { x: number; z: number };
/** Laju ditolak keluar (m/s) apabila sudah berada di dalam badan, contohnya selepas kenderaan berhenti di atas pemain. */
const LAJU_KELUAR = 2.5;

function luarKenderaanSendiri(p: Titik): Titik {
  const kind = modelOf(useGameStateStore.getState().activeVehicleId)?.kind;
  // Basikal dan motosikal dinaiki dari jarak yang lebih dekat daripada jejari badan pemain.
  if (kind !== "kereta" && kind !== "van" && kind !== "lori") return p;
  const { x, z, heading } = playerMutable.motor;
  const { width, length } = carBody(kind);
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const dx = p.x - x;
  const dz = p.z - z;
  const kotak = { minX: -width / 2, maxX: width / 2, minZ: -length / 2, maxZ: length / 2 };
  const q = resolveCircle({ x: dx * cos - dz * sin, z: dx * sin + dz * cos }, PLAYER_RADIUS, [kotak]);
  return q.hit ? { x: x + q.x * cos + q.z * sin, z: z - q.x * sin + q.z * cos } : p;
}

/** Kedudukan selepas satu langkah dari `dari` ke `ke`, di luar setiap kenderaan. */
export function elakBadan(dari: Titik, ke: Titik, dt: number): Titik {
  const luar = resolveCircle(luarKenderaanSendiri(ke), PLAYER_RADIUS, liveTrafficRects());
  const dx = luar.x - ke.x;
  const dz = luar.z - ke.z;
  const tolak = Math.hypot(dx, dz);
  if (tolak === 0) return ke;
  // Langkah sendiri dibatalkan sepenuhnya; selebihnya ditolak perlahan supaya pemain tidak melompat.
  const had = Math.hypot(ke.x - dari.x, ke.z - dari.z) + LAJU_KELUAR * dt;
  const k = Math.min(1, had / tolak);
  return { x: ke.x + dx * k, z: ke.z + dz * k };
}
