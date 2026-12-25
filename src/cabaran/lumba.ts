import {
  GARISAN,
  HALA_MULA,
  KIRAAN_MS,
  type PapanCabaran,
  type Peti,
  bacaPapanCabaran,
  diPeti,
  hariCabaran,
  petiHari,
} from "@/bersama/cabaran";
/** Lumba Risalah: keadaan larian harian. Basikal dipakai kerana setiap kurier memilikinya, jadi semua pemain setara. */
import { petakGudang } from "@/components/3d/player/petak-gudang";
import { flushVehicleDistance } from "@/components/3d/player/vehicle";
import { restoreWorld } from "@/components/3d/player/world-state";
import { fullMode } from "@/dev/full-mode";
import { getar } from "@/lib/getar";
import { onlineEndpoint, onlineUrl } from "@/lib/online-client";
import { adaIdentiti, onlineIdentity } from "@/lib/online-identity";
import { useOnlineWorld } from "@/lib/online-world";
import { setProfileOpen } from "@/lib/profile-panel";
import { namaSamaran } from "@/lib/selaras";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { STARTER_VEHICLE_ID } from "@/vehicles/catalog";
import { create } from "zustand";

const KUNCI = "mks-lumba";
const HAD_RANGKAIAN_MS = 6_000;

type Rekod = { hari: number; ms: number };
type Keadaan = {
  /** Panel penerangan atau keputusan sedang dibuka. */
  buka: boolean;
  fasa: "tiada" | "sedia" | "kira" | "lumba" | "tamat";
  hari: number;
  peti: Peti[];
  siap: string[];
  /** Detik mula, dalam `performance.now()`. */
  mula: number;
  ms: number;
  rekodBaharu: boolean;
  /** `luar`: tiada nama pada papan atau tiada sambungan, jadi masa disimpan pada peranti sahaja. */
  papan: PapanCabaran | "menghantar" | "luar" | null;
};

const kosong: Keadaan = {
  buka: false,
  fasa: "tiada",
  hari: 0,
  peti: [],
  siap: [],
  mula: 0,
  ms: 0,
  rekodBaharu: false,
  papan: null,
};
export const useLumba = create<Keadaan>(() => kosong);

/** Kenderaan yang dipakai sebelum lumba, dan larian yang didaftarkan pada pelayan. */
let asal: string | null = null;
let larian: string | null = null;

export function rekodHariIni(hari = hariCabaran(Date.now())): number | null {
  try {
    const r = JSON.parse(localStorage.getItem(KUNCI) ?? "null") as Rekod | null;
    return r?.hari === hari && Number.isFinite(r.ms) ? r.ms : null;
  } catch {
    return null;
  }
}

function simpanRekod(hari: number, ms: number): boolean {
  const lama = rekodHariIni(hari);
  if (lama !== null && lama <= ms) return false;
  try {
    localStorage.setItem(KUNCI, JSON.stringify({ hari, ms } satisfies Rekod));
  } catch {
    // Pelayar menyekat storan: masa masih dipaparkan untuk larian ini.
  }
  return true;
}

export const sedangLumba = (): boolean => ["sedia", "kira", "lumba"].includes(useLumba.getState().fasa);

/** Sebab lumba belum boleh dimulakan, atau `null`. */
export function halangLumba(): string | null {
  const { session } = useDeliveryStore.getState();
  if (useOnlineWorld.getState().active) return "Lumba Risalah dimainkan dalam permainan solo.";
  if (session.phase !== "idle" || session.cargo.length > 0) return "Selesaikan parsel anda dahulu.";
  return null;
}

export const ahliPapan = (): boolean => !fullMode && !!onlineUrl() && adaIdentiti() && namaSamaran() !== "";

async function hantar(badan: object): Promise<unknown> {
  const jawapan = await fetch(onlineEndpoint("/cabaran"), {
    method: "POST",
    body: JSON.stringify(badan),
    signal: AbortSignal.timeout(HAD_RANGKAIAN_MS),
  });
  return jawapan.ok ? jawapan.json() : null;
}

/** Papan hari ini; `null` apabila pelayan tidak dapat dihubungi. */
export async function ambilPapanLumba(): Promise<PapanCabaran | null> {
  if (!onlineUrl()) return null;
  const id = adaIdentiti() ? { playerId: onlineIdentity().playerId } : {};
  return hantar({ aksi: "baca", ...id }).then(bacaPapanCabaran, () => null);
}

function pakai(id: string, motor: { x: number; z: number; heading: number }, onFoot: boolean) {
  const { x, z } = motor;
  flushVehicleDistance();
  useGameStateStore.setState({ activeVehicleId: id });
  restoreWorld({ pos: { x: onFoot ? x + 1.4 : x, z }, onFoot, motor });
}

export async function mulaLumba(): Promise<void> {
  if (sedangLumba() || halangLumba()) return;
  const hari = hariCabaran(Date.now());
  asal ??= useGameStateStore.getState().activeVehicleId;
  pakai(STARTER_VEHICLE_ID, { ...GARISAN, heading: HALA_MULA }, false);
  setProfileOpen(true);
  useLumba.setState({ ...kosong, fasa: "sedia", hari, peti: petiHari(hari) });
  larian = null;
  if (ahliPapan()) {
    const jawapan = (await hantar({ aksi: "mula", ...onlineIdentity() }).catch(() => null)) as {
      larian?: unknown;
      hari?: unknown;
    } | null;
    // Tengah malam boleh berlalu di antara kedua-dua jam; larian yang harinya berbeza tidak dihantar.
    if (typeof jawapan?.larian === "string" && jawapan.hari === hari) larian = jawapan.larian;
  }
  if (useLumba.getState().fasa !== "sedia") return;
  useLumba.setState({ fasa: "kira", mula: performance.now() + KIRAAN_MS });
}

function bersihkan() {
  const id = asal;
  asal = null;
  if (!id) return;
  const { x, z, heading } = petakGudang(id);
  pakai(id, { x, z, heading }, true);
}

export function batalLumba(): void {
  if (!sedangLumba()) return;
  larian = null;
  setProfileOpen(false);
  useLumba.setState(kosong);
  bersihkan();
}

async function tamatkan(ms: number) {
  const { hari } = useLumba.getState();
  const kunci = larian;
  larian = null;
  useLumba.setState({
    fasa: "tamat",
    buka: true,
    ms,
    rekodBaharu: simpanRekod(hari, ms),
    papan: kunci ? "menghantar" : "luar",
  });
  bersihkan();
  if (!kunci) return;
  const badan = { aksi: "tamat", ...onlineIdentity(), nama: namaSamaran(), larian: kunci, ms };
  const papan = bacaPapanCabaran(await hantar(badan).catch(() => null));
  // Larian baharu mungkin sudah bermula sementara jawapan ditunggu.
  if (useLumba.getState().fasa === "tamat") useLumba.setState({ papan: papan ?? "luar" });
}

/** Setiap bingkai: kiraan mula, peti yang dilalui, dan garis tamat. */
export function langkahLumba(p: { x: number; z: number }, kini: number): void {
  const s = useLumba.getState();
  if (s.fasa === "kira" && kini >= s.mula) {
    setProfileOpen(false);
    useLumba.setState({ fasa: "lumba" });
    return;
  }
  if (s.fasa !== "lumba") return;
  const baki = s.peti.filter((q) => !s.siap.includes(q.id));
  const kena = baki.find((q) => diPeti(p, q.titik));
  if (kena) {
    useLumba.setState({ siap: [...s.siap, kena.id] });
    getar("serah");
  } else if (!baki.length && diPeti(p, GARISAN)) void tamatkan(Math.round(kini - s.mula));
}

/** Peti terdekat yang belum dilawati, kemudian garis tamat. */
export function sasaranLumba(p: { x: number; z: number }) {
  const { fasa, peti, siap } = useLumba.getState();
  if (fasa !== "lumba" && fasa !== "kira") return null;
  const jauh = (q: Peti) => Math.hypot(q.titik.x - p.x, q.titik.z - p.z);
  const baki = peti.filter((q) => !siap.includes(q.id));
  if (!baki.length) return { name: "Garis tamat", position: GARISAN, parking: GARISAN };
  const dekat = baki.reduce((a, b) => (jauh(b) < jauh(a) ? b : a));
  return { name: dekat.nama, position: dekat.titik, parking: dekat.titik };
}

export function formatMasa(ms: number): string {
  const persepuluh = Math.floor(ms / 100);
  const saat = Math.floor(persepuluh / 10);
  return `${Math.floor(saat / 60)}:${String(saat % 60).padStart(2, "0")}.${persepuluh % 10}`;
}
