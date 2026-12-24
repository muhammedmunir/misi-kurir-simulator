import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SettingsPanel } from "./SettingsPanel";

let root: Root;
let container: HTMLDivElement;

function buka() {
  root = createRoot(container);
  act(() => root.render(<SettingsPanel />));
}
const muatSemula = () => container.textContent?.includes("Muat semula untuk menukar rupa");
function pilih(nilai: string) {
  const label = [...container.querySelectorAll("label")].find((l) => l.textContent?.startsWith("Rupa dunia"));
  const menu = label?.querySelector("select");
  if (!menu) throw new Error("Pilihan rupa tiada");
  act(() => {
    menu.value = nilai;
    menu.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.appendChild(container);
  buka();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  localStorage.clear();
  vi.unstubAllGlobals();
});

it("rupa yang belum dimuat semula masih menawarkan Muat semula selepas Tetapan dibuka semula", () => {
  expect(muatSemula()).toBe(false);
  pilih("asas");
  expect(muatSemula()).toBe(true);
  act(() => root.unmount());
  buka();
  expect(muatSemula()).toBe(true);
  pilih("auto");
  expect(muatSemula()).toBe(false);
});
