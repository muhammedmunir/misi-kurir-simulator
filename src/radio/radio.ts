/** Radio kenderaan: berbunyi hanya semasa pemain menunggang atau memandu dan halaman kelihatan. */
import { useGameStateStore } from "@/store/gamestate";
import { create } from "zustand";
import { cariStesen } from "./stesen";

const KUNCI = "mks-radio";
/** Siaran yang belum berbunyi selepas masa ini dilaporkan gagal, bukan dibiarkan menyambung. */
const HAD_SAMBUNG_MS = 15_000;

function baca(): string | null {
  try {
    return cariStesen(localStorage.getItem(KUNCI))?.id ?? null;
  } catch {
    return null;
  }
}

type Keadaan = "padam" | "sambung" | "main" | "gagal";
export const useRadio = create<{ stesen: string | null; keadaan: Keadaan; buka: boolean; naik: boolean }>(() => ({
  stesen: baca(),
  keadaan: "padam",
  buka: false,
  naik: false,
}));

let audio: HTMLAudioElement | undefined;
let jam: ReturnType<typeof setTimeout> | undefined;
let dimainkan: string | null = null;

const kuat = () => {
  const { settings: s } = useGameStateStore.getState();
  return s.soundEnabled ? (s.masterVolume ?? 0.8) * s.musicVolume : 0;
};

function gagal() {
  if (dimainkan === null) return;
  henti();
  useRadio.setState({ keadaan: "gagal" });
}

function henti() {
  clearTimeout(jam);
  dimainkan = null;
  if (!audio) return;
  audio.pause();
  // Tanpa ini pelayar terus memuat turun siaran yang tidak didengar.
  audio.removeAttribute("src");
  audio.load();
}

function sedia(): HTMLAudioElement {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = "none";
  audio.addEventListener("playing", () => {
    clearTimeout(jam);
    if (dimainkan !== null) useRadio.setState({ keadaan: "main" });
  });
  audio.addEventListener("error", gagal);
  // Siaran langsung tidak pernah tamat; jika tamat, sambungannya putus.
  audio.addEventListener("ended", gagal);
  return audio;
}

/** Menyamakan bunyi dengan pilihan, kenderaan, halaman dan kelantangan semasa. */
function selaras() {
  const { stesen, naik } = useRadio.getState();
  const pilihan = cariStesen(stesen);
  const patut = pilihan && naik && !document.hidden && kuat() > 0;
  if (!patut) {
    if (dimainkan !== null) henti();
    if (useRadio.getState().keadaan !== "padam") useRadio.setState({ keadaan: "padam" });
    return;
  }
  const a = sedia();
  a.volume = kuat();
  if (dimainkan === pilihan.id || useRadio.getState().keadaan === "gagal") return;
  dimainkan = pilihan.id;
  useRadio.setState({ keadaan: "sambung" });
  a.src = pilihan.url;
  clearTimeout(jam);
  jam = setTimeout(gagal, HAD_SAMBUNG_MS);
  a.play().catch((ralat: unknown) => {
    // Menukar stesen membatalkan `play` yang terdahulu; itu bukan kegagalan stesen baharu.
    if (dimainkan === pilihan.id && !(ralat instanceof DOMException && ralat.name === "AbortError")) gagal();
  });
}

/** `null` menutup radio. Memilih stesen yang gagal mencubanya semula. */
export function pilihStesen(id: string | null): void {
  try {
    if (id) localStorage.setItem(KUNCI, id);
    else localStorage.removeItem(KUNCI);
  } catch {
    // Storan disekat: pilihan kekal dalam sesi ini.
  }
  if (id !== dimainkan) henti();
  useRadio.setState((s) => ({ stesen: id, keadaan: id === dimainkan ? s.keadaan : "padam" }));
  selaras();
}

/** Dipanggil setiap bingkai oleh `EngineAudio`; hanya perubahan yang bertindak. */
export function radioNaik(naik: boolean): void {
  if (useRadio.getState().naik === naik) return;
  useRadio.setState({ naik });
  selaras();
}

export const radioBerbunyi = (): boolean => useRadio.getState().keadaan === "main";

export function dengarRadio(): () => void {
  const henti2 = useGameStateStore.subscribe((s, dulu) => {
    if (s.settings !== dulu.settings) selaras();
  });
  document.addEventListener("visibilitychange", selaras);
  return () => {
    henti2();
    document.removeEventListener("visibilitychange", selaras);
    henti();
  };
}
