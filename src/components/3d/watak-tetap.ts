/** Kelakuan orang yang menunggu di tempatnya: menoleh, melambai apabila kurier datang, dan bercakap semasa panel terbuka. */
import { type BadanKenderaan, langkahRaju, raju } from "@/bengkel/kerja-raju";
import { pendingCargo } from "@/lib/delivery-system";
import { useOnlineWorld } from "@/lib/online-world";
import { kenderaanDiBengkel, useTempat } from "@/malam/tempat";
import { type IdWatak, WATAK, watakBertugas } from "@/malam/watak";
import { useDeliveryStore } from "@/store/delivery";
import { Box3, type Camera, type Object3D, Vector3 } from "three";
import { belakangGudang } from "./belakang-gudang";
import { badanAktif } from "./player/aksi-stesen";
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
  // Dalam bilik hanya Raju bekerja, kerana bengkelnya dibuka.
  const { active, haus } = useOnlineWorld.getState();
  if (active) return haus && id === "raju";
  if (id !== "raju") return watakBertugas();
  const { session } = useDeliveryStore.getState();
  if (pendingCargo(session).some((p) => session.targets[p.id] === RAJU)) rajuSibuk = 12;
  else rajuSibuk = Math.max(0, rajuSibuk - dt);
  return rajuSibuk === 0;
}

const TINGGI = { basikal: 1, motor: 1.1, kereta: 1.5, van: 2, lori: 2.4 };
/** Kenderaan yang sedang dibuka panelnya; Raju datang kepadanya. */
function kenderaanBengkel(): BadanKenderaan | null {
  if (!bercakap("raju") || !kenderaanDiBengkel(playerMutable.motor)) return null;
  const { kind, ...badan } = badanAktif();
  return { ...badan, h: TINGGI[kind] };
}

/** Mengemas kini kedudukan dan isyarat; memulangkan `false` apabila orang itu tidak perlu dilukis. */
export function kemasWatak(id: IdWatak, k: KeadaanWatak, g: Object3D, kamera: Camera, dt: number): boolean {
  if (id === "raju") {
    raju.ada = ada(id, dt);
    langkahRaju(dt, raju.ada ? kenderaanBengkel() : null);
  }
  const { x, z, arah } = id === "raju" && raju.bertugas ? raju : WATAK[id];
  const jauh = Math.hypot(kamera.position.x - x, kamera.position.z - z);
  g.visible = (id === "raju" ? raju.ada : ada(id, dt)) && jauh < LUKIS && !terlindung(id, kamera);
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
  const sibuk = id === "raju" && (raju.laju > 0 || raju.turun > 0);
  k.isyarat = sibuk ? null : bercakap(id) ? "cakap" : k.sapa > 0 ? "lambai" : null;
  const hadap = sibuk ? arah : k.dekat ? Math.atan2(p.x - x, p.z - z) : arah;
  g.rotation.y += angleDelta(hadap, g.rotation.y) * (1 - Math.exp(-dt * 5));
  g.position.set(x, surfaceLift(x, z), z);
  return true;
}
