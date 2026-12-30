import { usePandanganPenunggang } from "@/components/3d/player/kamera-penunggang";
import { isProfileOpen, setProfileOpen } from "@/lib/profile-panel";
import { useModFoto } from "@/store/mod-foto";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ModFoto } from "./ModFoto";
import { bukaFoto, saizFoto, tutupFoto } from "./mod-foto";

let akar: Root;
let hos: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => {} }));
  hos = document.createElement("div");
  document.body.append(hos);
  akar = createRoot(hos);
  act(() => akar.render(<ModFoto />));
});
afterEach(() => {
  act(() => akar.unmount());
  hos.remove();
  setProfileOpen(false, "lain");
  vi.unstubAllGlobals();
});
const esc = () =>
  act(() => void window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", cancelable: true })));

it("membuka kamera membekukan kawalan dan memulangkan pandangan pemain apabila ditutup", () => {
  usePandanganPenunggang.setState({ pilih: true });
  act(bukaFoto);
  expect(isProfileOpen()).toBe(true);
  expect(usePandanganPenunggang.getState().pilih).toBe(false);
  expect(document.activeElement?.getAttribute("aria-label")).toBe("Ambil gambar");
  esc();
  expect(hos.textContent).toBe("");
  expect(isProfileOpen()).toBe(false);
  expect(usePandanganPenunggang.getState().pilih).toBe(true);
  usePandanganPenunggang.setState({ pilih: false });
});

it("Escape pada gambar siap kembali ke kamera dahulu", () => {
  act(bukaFoto);
  act(() => useModFoto.setState({ fail: new File(["x"], "Misi Kurir.jpg") }));
  expect(hos.textContent).toContain("Kongsi gambar");
  esc();
  expect(useModFoto.getState()).toMatchObject({ aktif: true, fail: null });
  act(tutupFoto);
});

it("tidak dibuka di atas panel lain, dan melepaskan kawalan apabila permainan ditinggalkan", () => {
  setProfileOpen(true, "lain");
  bukaFoto();
  expect(useModFoto.getState().aktif).toBe(false);
  setProfileOpen(false, "lain");
  act(bukaFoto);
  act(() => akar.render(null));
  expect(isProfileOpen()).toBe(false);
});

it("nisbah kanvas kekal dan sisi panjang dihadkan", () => {
  expect(saizFoto(1702, 786)).toEqual({ l: 1702, t: 786 });
  expect(saizFoto(2880, 1620)).toEqual({ l: 1920, t: 1080 });
  expect(saizFoto(1620, 2880)).toEqual({ l: 1080, t: 1920 });
});
