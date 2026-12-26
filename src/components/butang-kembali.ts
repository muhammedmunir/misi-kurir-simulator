/**
 * Butang Kembali telefon. Tanpa ini satu sentuhan (atau leretan di tepi skrin, dekat kayu kawalan) menutup
 * permainan. Rekod sejarah ditambah selagi pemain berada di luar menu utama; Kembali memakan rekod itu dahulu.
 */
import { isProfileOpen } from "@/lib/profile-panel";
import { kunciMelintang } from "@/lib/skrin-melintang";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { Scene } from "@/types/scene";
import { useCharging } from "@/vehicles/charge-session";
import { useFuelStation } from "@/vehicles/fuel-stations";
import { useEffect } from "react";

const TANDA = "mksKembali";
/** Satu rekod untuk menutup panel dan satu untuk amaran. Rekod yang ditambah tanpa sentuhan dilangkau pelayar. */
const PENUH = 2;
/** Lebih lama daripada selang antara keluar skrin penuh dan halaman tersembunyi apabila pemain menukar aplikasi. */
const TUNGGU_LATAR_MS = 250;
const tahap = (): number => (history.state as Record<string, number> | null)?.[TANDA] ?? 0;
let terakhir = tahap();
let abai = false;
let pernahPenuh = false;

function undur(langkah: number) {
  abai = true;
  history.go(-langkah);
}

function babak(): Scene {
  const { currentScene, nextScene } = useSceneStore.getState();
  return nextScene ?? currentScene;
}

function adaPanel(): boolean {
  const { session } = useDeliveryStore.getState();
  return !!(
    isProfileOpen() ||
    useFuelStation.getState().station ||
    useCharging.getState().station ||
    session.panelOpen ||
    session.handover ||
    session.summary ||
    document.querySelector('.hud [aria-expanded="true"]')
  );
}

/** Menutup apa-apa yang terbuka di atas permainan; palsu jika tiada. */
function tutupPanel(): boolean {
  const modal = [...document.querySelectorAll("dialog[open]")].reverse().find((d) => d.matches(":modal"));
  if (modal instanceof HTMLDialogElement) {
    if (modal.dispatchEvent(new Event("cancel", { cancelable: true }))) modal.close();
    return true;
  }
  if (babak() === Scene.GAME && !adaPanel()) return false;
  // Setiap skrin dan panel sudah tahu cara menutup dirinya dengan Escape.
  const sasaran = document.activeElement ?? document.body;
  sasaran.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }),
  );
  return true;
}

function amaran() {
  // Baki rekod dibuang supaya tekanan kedua benar-benar keluar.
  if (tahap() > 0) undur(tahap());
  useDeliveryStore.getState().notify("Tekan Kembali sekali lagi untuk keluar", Date.now());
}

function kembali() {
  const kini = tahap();
  const maju = kini >= terakhir;
  terakhir = kini;
  if (abai) {
    abai = false;
    return;
  }
  if (maju || babak() === Scene.MENU) return;
  if (!tutupPanel()) amaran();
}

/** Dalam skrin penuh, tekanan pertama hanya mengeluarkan pemain daripada skrin penuh dan tidak menghantar `popstate`. */
function skrinPenuh() {
  if (document.fullscreenElement) {
    pernahPenuh = true;
    return;
  }
  if (tahap() === 0 || babak() === Scene.MENU) return;
  setTimeout(() => {
    if (document.visibilityState === "hidden" || document.fullscreenElement || babak() === Scene.MENU) return;
    if (!tutupPanel()) amaran();
  }, TUNGGU_LATAR_MS);
}

function sentuh(e: PointerEvent) {
  if (e.pointerType !== "touch" || babak() === Scene.MENU) return;
  for (let i = tahap() + 1; i <= PENUH; i++) history.pushState({ ...history.state, [TANDA]: i }, "");
  terakhir = tahap();
  if (pernahPenuh && !document.fullscreenElement && babak() === Scene.GAME) void kunciMelintang();
}

export function useButangKembali(scene: Scene): void {
  useEffect(() => {
    if (scene === Scene.MENU && tahap() > 0) undur(tahap());
  }, [scene]);
  useEffect(() => {
    window.addEventListener("popstate", kembali);
    window.addEventListener("pointerup", sentuh, true);
    document.addEventListener("fullscreenchange", skrinPenuh);
    return () => {
      window.removeEventListener("popstate", kembali);
      window.removeEventListener("pointerup", sentuh, true);
      document.removeEventListener("fullscreenchange", skrinPenuh);
    };
  }, []);
}
