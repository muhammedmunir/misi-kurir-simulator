/**
 * Butang Kembali telefon. Tanpa ini satu sentuhan (atau leretan di tepi skrin, dekat kayu kawalan) menutup
 * permainan. Rekod sejarah ditambah selagi pemain berada di luar menu utama; Kembali memakan rekod itu dahulu.
 */
import { isProfileOpen } from "@/lib/profile-panel";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { Scene } from "@/types/scene";
import { useCharging } from "@/vehicles/charge-session";
import { useFuelStation } from "@/vehicles/fuel-stations";
import { useEffect } from "react";

const TANDA = "mksKembali";
/** Satu rekod untuk menutup panel dan satu untuk amaran. Rekod yang ditambah tanpa sentuhan dilangkau pelayar. */
const PENUH = 2;
const tahap = (): number => (history.state as Record<string, number> | null)?.[TANDA] ?? 0;
let terakhir = tahap();
let abai = false;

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

function kembali() {
  const kini = tahap();
  const maju = kini >= terakhir;
  terakhir = kini;
  if (abai) {
    abai = false;
    return;
  }
  const skrin = babak();
  if (maju || skrin === Scene.MENU) return;
  // Setiap skrin dan panel sudah tahu cara menutup dirinya dengan Escape.
  if (skrin !== Scene.GAME || adaPanel()) {
    const sasaran = document.activeElement ?? document.body;
    sasaran.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }),
    );
    return;
  }
  // Baki rekod dibuang supaya tekanan kedua benar-benar keluar.
  if (kini > 0) undur(kini);
  useDeliveryStore.getState().notify("Tekan Kembali sekali lagi untuk keluar", Date.now());
}

function sentuh(e: PointerEvent) {
  if (e.pointerType !== "touch" || babak() === Scene.MENU) return;
  for (let i = tahap() + 1; i <= PENUH; i++) history.pushState({ ...history.state, [TANDA]: i }, "");
  terakhir = tahap();
}

export function useButangKembali(scene: Scene): void {
  useEffect(() => {
    if (scene === Scene.MENU && tahap() > 0) undur(tahap());
  }, [scene]);
  useEffect(() => {
    window.addEventListener("popstate", kembali);
    window.addEventListener("pointerup", sentuh, true);
    return () => {
      window.removeEventListener("popstate", kembali);
      window.removeEventListener("pointerup", sentuh, true);
    };
  }, []);
}
