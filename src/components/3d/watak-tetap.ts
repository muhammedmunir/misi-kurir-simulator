/** Kelakuan orang yang menunggu di tempatnya: menoleh, melambai apabila kurier datang, dan bercakap semasa panel terbuka. */
import { pendingCargo } from "@/lib/delivery-system";
import { useOnlineWorld } from "@/lib/online-world";
import { useTempat } from "@/malam/tempat";
import { type IdWatak, WATAK, watakBertugas } from "@/malam/watak";
import { useDeliveryStore } from "@/store/delivery";
import { Box3, type Camera, type Object3D, Vector3 } from "three";
import { belakangGudang } from "./belakang-gudang";
import { playerMutable } from "./player/state";
import { surfaceLift } from "./surface-lift";
import { angleDelta } from "./world-collision";

const LUKIS = 60;
const TOLEH = 7;
const SAPA = { dekat: 5, lupa: 14, lama: 2.2 };
const PANEL = { din: "din", penjual: "penjual", raju: "bengkel" } as const;

const { penjual } = WATAK;
const KOTAK_PENJUAL = new Box3().setFromCenterAndSize(new Vector3(penjual.x, 1, penjual.z), new Vector3(1.2, 2, 1.2));
const terlindung = (id: IdWatak, kamera: Camera) =>
  id !== "raju" && belakangGudang(kamera, id === "penjual" ? KOTAK_PENJUAL : undefined);

export interface KeadaanWatak {
  dekat: boolean;
  isyarat: "lambai" | "cakap" | null;
  /** Baki masa melambai (s); selepas menyapa, dia menunggu kurier pergi jauh sebelum menyapa lagi. */
  sapa: number;
  sudahSapa: boolean;
}
export const keadaanBaharu = (): KeadaanWatak => ({ dekat: false, isyarat: null, sapa: 0, sudahSapa: false });

const bercakap = (id: IdWatak) => useTempat.getState().buka?.jenis === PANEL[id];

/** Raju yang sama menerima parsel di pintunya, jadi dia tidak berdiri di dua tempat. */
const RAJU = "zone-delivery-7";
let rajuSibuk = 0;
function ada(id: IdWatak, dt: number): boolean {
  if (useOnlineWorld.getState().active) return false;
  if (id !== "raju") return watakBertugas();
  const { session } = useDeliveryStore.getState();
  if (pendingCargo(session).some((p) => session.targets[p.id] === RAJU)) rajuSibuk = 12;
  else rajuSibuk = Math.max(0, rajuSibuk - dt);
  return rajuSibuk === 0;
}

/** Mengemas kini kedudukan dan isyarat; memulangkan `false` apabila orang itu tidak perlu dilukis. */
export function kemasWatak(id: IdWatak, k: KeadaanWatak, g: Object3D, kamera: Camera, dt: number): boolean {
  const { x, z, arah } = WATAK[id];
  const jauh = Math.hypot(kamera.position.x - x, kamera.position.z - z);
  g.visible = ada(id, dt) && jauh < LUKIS && !terlindung(id, kamera);
  if (!g.visible) return false;
  const p = playerMutable.onFoot ? playerMutable.pos : playerMutable.motor;
  const d = Math.hypot(p.x - x, p.z - z);
  k.dekat = d < TOLEH;
  if (d > SAPA.lupa) k.sudahSapa = false;
  else if (d < SAPA.dekat && !k.sudahSapa) {
    k.sudahSapa = true;
    k.sapa = SAPA.lama;
  }
  k.sapa = Math.max(0, k.sapa - dt);
  k.isyarat = bercakap(id) ? "cakap" : k.sapa > 0 ? "lambai" : null;
  const hadap = k.dekat ? Math.atan2(p.x - x, p.z - z) : arah;
  g.rotation.y += angleDelta(hadap, g.rotation.y) * (1 - Math.exp(-dt * 5));
  g.position.set(x, surfaceLift(x, z), z);
  return true;
}
