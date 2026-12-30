/**
 * Cabaran pendek: satu hingga dua minit dengan motor pinjaman. Permainan sebenar (kedudukan, kenderaan, jam, cuaca dan
 * parsel) diketepikan dan dipulangkan tepat seperti asal, jadi cabaran boleh dimainkan pada bila-bila masa. Ia tidak
 * memberi wang atau XP; yang disimpan hanya skor terbaik dan bintang pada peranti ini.
 */
import { worldAudio } from "@/audio/sound";
import { KIRAAN_MS, diPeti } from "@/bersama/cabaran";
import { flushVehicleDistance } from "@/components/3d/player/vehicle";
import { getWorldState, restoreWorld } from "@/components/3d/player/world-state";
import { useGaya } from "@/gaya/gaya";
import { getar } from "@/lib/getar";
import { useOnlineWorld } from "@/lib/online-world";
import { setProfileOpen } from "@/lib/profile-panel";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { STARTER_VEHICLE_ID } from "@/vehicles/catalog";
import { rekodPinjaman } from "@/vehicles/garage";
import { create } from "zustand";
import { diketepikan, kenderaanAsal, tetapkanAsal } from "./asal";
import { HENTI, type IdCabaran, KON, MULA, PAGAR, cabaranIni, kiraBintang } from "./laluan-pendek";
import { langkahTrafik, susunTrafik } from "./trafik-pendek";

const KUNCI = "mks-cabaran-pendek";
export const DENDA_KON_MS = 2_000;
export const DENDA_TERLEPAS_MS = 3_000;
/** Laju yang dikira berhenti di alamat (m/s). */
const BERHENTI = 1.2;
/** Jarak pusat motor ke pusat kon yang menjatuhkannya (m). */
const SENTUH_KON = 0.55;
/** Lebih jauh daripada ini ke sisi, pemain berada di jalan lain dan belum melepasi pagar. */
const LEBAR_JALAN = 7;

type Rekod = Partial<Record<IdCabaran, number>>;
export interface KeadaanPendek {
  buka: boolean;
  fasa: "tiada" | "sedia" | "kira" | "main" | "tamat";
  id: IdCabaran | null;
  /** Detik mula, dalam `performance.now()`. */
  mula: number;
  /** Alamat atau pagar yang sudah dilepasi. */
  siap: number;
  dendaMs: number;
  /** Nombor kon yang jatuh. */
  jatuh: readonly number[];
  /** `null` apabila masa habis sebelum cabaran disiapkan. */
  skor: number | null;
  bintang: number;
  rekodBaharu: boolean;
  /** Pemandangan pada saat tamat, untuk kad yang dikongsi. */
  gambar?: string;
}
const kosong: KeadaanPendek = {
  buka: false,
  fasa: "tiada",
  id: null,
  mula: 0,
  siap: 0,
  dendaMs: 0,
  jatuh: [],
  skor: null,
  bintang: 0,
  rekodBaharu: false,
};
export const usePendek = create<KeadaanPendek>(() => kosong);

/** Mata gaya yang menunggu serahan sebenar sebelum cabaran bermula. */
let gayaAsal = 0;
let minitAkhir = 0;

export function rekodPendek(): Rekod {
  try {
    const r = JSON.parse(localStorage.getItem(KUNCI) ?? "{}") as Record<string, unknown> | null;
    const baik = Object.entries(r ?? {}).filter(([, v]) => typeof v === "number" && Number.isFinite(v) && v >= 0);
    return Object.fromEntries(baik) as Rekod;
  } catch {
    return {};
  }
}

function simpanRekod(id: IdCabaran, skor: number): boolean {
  const rekod = rekodPendek();
  const lama = rekod[id];
  if (lama !== undefined && (cabaranIni(id).masa ? lama <= skor : lama >= skor)) return false;
  try {
    localStorage.setItem(KUNCI, JSON.stringify({ ...rekod, [id]: skor }));
  } catch {
    // Pelayar menyekat storan: skor masih dipaparkan untuk pusingan ini.
  }
  return true;
}

/** Sebab cabaran belum boleh dimulakan, atau `null`. */
export function halangPendek(): string | null {
  const { session } = useDeliveryStore.getState();
  if (useOnlineWorld.getState().active) return "Cabaran pendek dimainkan dalam permainan solo.";
  if (kenderaanAsal() && !diketepikan()) return "Tamatkan Lumba Risalah dahulu.";
  if (session.handover || session.panelOpen) return "Tutup panel lain dahulu.";
  if (session.carry?.length) return "Serahkan atau letak parsel di tangan anda dahulu.";
  return null;
}

export const sedangPendek = (): boolean => diketepikan() !== null;
/** Hanya Waktu puncak mengira mata gaya. */
export const pendekBergaya = (): boolean =>
  usePendek.getState().id === "puncak" && usePendek.getState().fasa === "main";
export const mataPendek = ({ berjalan, simpanan }: { berjalan: number; simpanan: number }): number =>
  berjalan + simpanan;

const aturJam = (minit: number) => {
  minitAkhir = minit;
  useGameStateStore.setState({ worldMinutes: minit });
};

export function mulaPendek(id: IdCabaran): void {
  if (halangPendek()) return;
  const c = cabaranIni(id);
  if (!diketepikan()) {
    flushVehicleDistance();
    const { vehicles, activeVehicleId, worldMinutes, settings } = useGameStateStore.getState();
    gayaAsal = mataPendek(useGaya.getState());
    tetapkanAsal(activeVehicleId ?? STARTER_VEHICLE_ID, { dunia: getWorldState(), vehicles, worldMinutes, settings });
  }
  const { vehicles, settings } = diketepikan() as NonNullable<ReturnType<typeof diketepikan>>;
  useGameStateStore.setState({
    vehicles: [...vehicles.filter((v) => v.id !== c.kenderaan), rekodPinjaman(c.kenderaan)],
    activeVehicleId: c.kenderaan,
    settings: { ...settings, rainMode: id === "hujan" ? "auto" : "off" },
  });
  aturJam(c.minit);
  restoreWorld({ pos: MULA, onFoot: false, motor: MULA }, true);
  setProfileOpen(true, "kira");
  usePendek.setState({ ...kosong, gambar: undefined, id, fasa: "sedia" });
  susunTrafik(id, MULA);
}

/** Dunia sudah melukis bahan cabaran sekurang-kurangnya sekali: kiraan 3, 2, 1 boleh bermula. */
export function sediaPendek(kini: number): void {
  if (usePendek.getState().fasa === "sedia") usePendek.setState({ fasa: "kira", mula: kini + KIRAAN_MS });
}

/** Batal, atau tutup keputusan: permainan sebenar kembali seperti sebelum cabaran. */
export function tamatPendek(): void {
  const simpan = diketepikan();
  const id = kenderaanAsal();
  setProfileOpen(false, "kira");
  if (simpan && id) {
    useGameStateStore.setState({
      vehicles: simpan.vehicles,
      activeVehicleId: id,
      worldMinutes: simpan.worldMinutes,
      settings: simpan.settings,
    });
    restoreWorld(simpan.dunia, true);
    if (gayaAsal) useGaya.setState({ simpanan: gayaAsal });
    gayaAsal = 0;
    tetapkanAsal(null);
  }
  usePendek.setState({ ...kosong, gambar: undefined }, true);
}

function tamatkan(skor: number | null) {
  const { id } = usePendek.getState();
  if (!id) return;
  const bintang = skor === null ? 0 : kiraBintang(cabaranIni(id), skor);
  // Skor di bawah satu bintang bukan rekod yang patut dibanggakan.
  usePendek.setState({
    fasa: "tamat",
    buka: true,
    skor,
    bintang,
    rekodBaharu: skor !== null && bintang > 0 && simpanRekod(id, skor),
  });
  getar(bintang ? "serah" : "sentuh");
  for (let i = 0; i < Math.max(1, bintang); i++)
    worldAudio()?.note(bintang ? 523 * 1.25 ** i : 196, 0.3, 0.09, i * 0.14);
}

type Pemain = { x: number; z: number; heading: number; speed: number };

function langkahHujan(p: Pemain, siap: number, ms: number) {
  if (!diPeti(p, HENTI[siap]) || Math.abs(p.speed) > BERHENTI) return;
  usePendek.setState({ siap: siap + 1 });
  getar("serah");
  worldAudio()?.note(523 + siap * 88, 0.2, 0.09);
  if (siap + 1 === HENTI.length) tamatkan(Math.round(ms));
}

let sebelum: { x: number; z: number } | null = null;

function langkahLorong(p: Pemain, s: KeadaanPendek, ms: number) {
  const dahulu = sebelum ?? p;
  sebelum = { x: p.x, z: p.z };
  let { siap, dendaMs } = s;
  const jatuh = [...s.jatuh];
  KON.forEach((k, i) => {
    if (jatuh.includes(i) || Math.hypot(k.x - p.x, k.z - p.z) > SENTUH_KON) return;
    jatuh.push(i);
    dendaMs += DENDA_KON_MS;
    getar("sentuh");
    worldAudio()?.note(165, 0.12, 0.1);
  });
  const pagar = PAGAR[siap];
  const sepanjang = (q: { x: number; z: number }) => (q.x - pagar.x) * pagar.hx + (q.z - pagar.z) * pagar.hz;
  const sisi = Math.abs((p.x - pagar.x) * -pagar.hz + (p.z - pagar.z) * pagar.hx);
  if (sepanjang(dahulu) < 0 && sepanjang(p) >= 0 && sisi < LEBAR_JALAN) {
    const terlepas = sisi > pagar.separuh;
    if (terlepas) dendaMs += DENDA_TERLEPAS_MS;
    else worldAudio()?.note(587 + (siap % 5) * 73, 0.1, 0.05);
    siap++;
  }
  if (siap === s.siap && dendaMs === s.dendaMs) return;
  usePendek.setState({ siap, dendaMs, jatuh });
  if (siap === PAGAR.length) tamatkan(Math.round(ms + dendaMs));
}

/** Setiap bingkai: kiraan mula, kemajuan, langit yang semakin mendung, dan masa habis. */
export function langkahPendek(p: Pemain, kini: number): void {
  const s = usePendek.getState();
  if (!s.id) return;
  if (s.fasa === "kira" && kini >= s.mula) {
    sebelum = null;
    setProfileOpen(false, "kira");
    usePendek.setState({ fasa: "main" });
    return;
  }
  if (s.fasa !== "main") return;
  const c = cabaranIni(s.id);
  const ms = kini - s.mula;
  langkahTrafik(s.id, p, kini);
  if (s.id === "hujan") {
    // Awan berkumpul sepanjang cabaran dan titisan pertama jatuh tepat apabila masa habis (16:00).
    const minit = c.minit + (960 - c.minit) * Math.min(1, ms / c.hadMs);
    if (minit - minitAkhir > 0.4 || (ms >= c.hadMs && minitAkhir < 960)) aturJam(minit);
  }
  if (s.id === "puncak") {
    if (ms >= c.hadMs) tamatkan(mataPendek(useGaya.getState()));
    return;
  }
  if (ms + s.dendaMs >= c.hadMs) {
    tamatkan(null);
    return;
  }
  if (s.id === "hujan") langkahHujan(p, s.siap, ms);
  else langkahLorong(p, s, ms);
}

/** Tempat yang ditunjuk oleh papan arah dan peta mini; Waktu puncak tiada sasaran. */
export function sasaranPendek() {
  const { id, fasa, siap } = usePendek.getState();
  if (fasa !== "kira" && fasa !== "main") return null;
  if (id === "hujan" && HENTI[siap]) {
    const { nama, x, z } = HENTI[siap];
    return { name: nama, position: { x, z }, parking: { x, z } };
  }
  if (id === "lorong" && PAGAR[siap]) {
    const { x, z } = PAGAR[siap];
    return { name: `Pasang kon ${siap + 1}`, position: { x, z }, parking: { x, z } };
  }
  return null;
}
