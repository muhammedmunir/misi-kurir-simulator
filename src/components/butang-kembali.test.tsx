import { setProfileOpen } from "@/lib/profile-panel";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { Scene } from "@/types/scene";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useButangKembali } from "./butang-kembali";

function Ujian() {
  useButangKembali(useSceneStore((s) => s.currentScene));
  return null;
}

let akar: Root;
const esc = vi.fn((e: KeyboardEvent) => e.key);
const ke = (scene: Scene) => act(() => useSceneStore.setState({ currentScene: scene, nextScene: null }));
const tahap = () => history.state?.mksKembali ?? 0;
const undur = () => new Promise((r) => window.addEventListener("popstate", r, { once: true }));
const mesej = () => useDeliveryStore.getState().session.interactionMessage;
const sentuh = (pointerType = "touch") => window.dispatchEvent(Object.assign(new Event("pointerup"), { pointerType }));
/** `kali`: amaran turut membuang baki rekod, iaitu satu lagi `popstate`. */
const kembali = (kali = 1) =>
  act(async () => {
    for (let i = 0; i < kali; i++) {
      const siap = undur();
      if (i === 0) history.back();
      await siap;
    }
  });

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  history.pushState(null, "");
  useSceneStore.setState({ currentScene: Scene.MENU, nextScene: null });
  akar = createRoot(document.createElement("div"));
  await act(async () => akar.render(<Ujian />));
  window.addEventListener("keydown", esc);
});
afterEach(async () => {
  setProfileOpen(false);
  await act(async () => akar.unmount());
  window.removeEventListener("keydown", esc);
  esc.mockClear();
  vi.unstubAllGlobals();
});

it("menu utama dan tetikus tidak menahan butang Kembali", async () => {
  sentuh();
  expect(tahap()).toBe(0);
  await ke(Scene.GAME);
  sentuh("mouse");
  expect(tahap()).toBe(0);
});

it("semasa bermain, tekanan pertama memberi amaran dan tekanan kedua keluar", async () => {
  await ke(Scene.GAME);
  sentuh();
  sentuh();
  expect(tahap()).toBe(2);
  await kembali(2);
  expect(mesej()).toBe("Tekan Kembali sekali lagi untuk keluar");
  expect(tahap()).toBe(0);
  expect(esc).not.toHaveBeenCalled();
  sentuh();
  expect(tahap()).toBe(2);
});

it("panel ditutup dahulu, kemudian amaran masih diberi tanpa sentuhan baharu", async () => {
  useDeliveryStore.setState((s) => ({ session: { ...s.session, interactionMessage: null } }));
  await ke(Scene.GAME);
  sentuh();
  setProfileOpen(true);
  await kembali();
  expect(esc).toHaveBeenCalledOnce();
  expect(mesej()).toBeNull();
  setProfileOpen(false);
  await kembali();
  expect(mesej()).toBe("Tekan Kembali sekali lagi untuk keluar");
  expect(tahap()).toBe(0);
});

it("skrin lain ditutup seperti Escape, dan rekod dibuang di menu", async () => {
  await ke(Scene.SETTINGS);
  sentuh();
  await kembali();
  expect(esc).toHaveBeenCalledOnce();
  const siap = undur();
  await ke(Scene.MENU);
  await act(() => siap);
  expect(tahap()).toBe(0);
  expect(esc).toHaveBeenCalledOnce();
});

it("Kembali dalam skrin penuh menutup panel sekali tekan, dan menukar aplikasi tidak menutup apa-apa", async () => {
  let penuh: Element | null = document.body;
  let nampak: DocumentVisibilityState = "visible";
  Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => penuh });
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => nampak });
  const keluarPenuh = () =>
    act(async () => {
      penuh = null;
      document.dispatchEvent(new Event("fullscreenchange"));
      await new Promise((r) => setTimeout(r, 300));
    });
  await ke(Scene.GAME);
  sentuh();
  setProfileOpen(true);
  nampak = "hidden";
  await keluarPenuh();
  expect(esc).not.toHaveBeenCalled();
  nampak = "visible";
  await keluarPenuh();
  expect(esc).toHaveBeenCalledOnce();
  expect(tahap()).toBe(2);
  setProfileOpen(false);
  const siap = undur();
  await keluarPenuh();
  await act(() => siap);
  expect(mesej()).toBe("Tekan Kembali sekali lagi untuk keluar");
  expect(tahap()).toBe(0);
  Reflect.deleteProperty(document, "fullscreenElement");
  Reflect.deleteProperty(document, "visibilityState");
});
