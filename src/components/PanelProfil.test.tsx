import { onlineIdentity, tandaGoogle } from "@/lib/online-identity";
import { simpanLama } from "@/lib/simpanan-lama";
import { saveBackends } from "@/save/backend";
import { buildSave } from "@/save/save-schema";
import { useGameStateStore } from "@/store/gamestate";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PanelProfil } from "./PanelProfil";

let root: Root;
let host: HTMLDivElement;
const butang = (teks: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === teks);
const klik = (teks: string) => {
  const b = butang(teks);
  if (!b) throw new Error(`Butang tiada: ${teks}`);
  act(() => b.click());
};
const papar = async () => {
  act(() => root.render(<PanelProfil />));
  await act(() => new Promise<void>((siap) => setTimeout(siap, 20)));
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubEnv("VITE_ONLINE_URL", "https://example.test");
  vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "klien");
  localStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.clear();
  useGameStateStore.setState({ player: null });
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("kod pemulihan memasang semula butang Google dan mengingati watak", async () => {
  onlineIdentity();
  tandaGoogle();
  await papar();
  expect(butang("Log keluar pada peranti ini")).toBeDefined();
  vi.stubGlobal("fetch", async () =>
    Response.json({ playerId: "00000000-0000-4000-8000-000000000009", look: "lelaki-biru-20000" }),
  );
  const kod = host.querySelector<HTMLInputElement>('input[name="recovery"]');
  if (!kod) throw new Error("Input kod pemulihan tiada");
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(kod, "ABCDEFGHJKMNPQRS");
    kod.dispatchEvent(new Event("input", { bubbles: true }));
  });
  klik("Pulihkan kemajuan");
  await act(() => new Promise<void>((siap) => setTimeout(siap, 50)));
  expect(host.textContent).toContain("Kemajuan dipulihkan");
  expect(butang("Log keluar pada peranti ini")).toBeUndefined();
  expect(JSON.stringify(localStorage)).toContain("lelaki-biru-20000");
});

it("menawarkan Permainan Baru apabila simpanan hanya ada di peranti, dan menunjukkan permainan lama", async () => {
  useGameStateStore.getState().createNewGame("Aina");
  const simpanan = buildSave(Date.now());
  if (!simpanan) throw new Error("Simpanan tiada");
  useGameStateStore.setState({ player: null });
  vi.spyOn(saveBackends.current, "read").mockResolvedValue(null);
  await papar();
  expect(butang("Permainan Baru")).toBeUndefined();
  expect(host.textContent).not.toContain("Permainan lama");
  act(() => root.unmount());
  root = createRoot(host);
  vi.spyOn(saveBackends.current, "read").mockResolvedValue(simpanan);
  simpanLama("peranti", simpanan);
  await papar();
  expect(butang("Permainan Baru")).toBeDefined();
  expect(host.textContent).toContain("Permainan lama: Aina");
});
