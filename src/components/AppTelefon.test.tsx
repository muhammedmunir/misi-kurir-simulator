import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppTelefon } from "./AppTelefon";

let akar: Root;
let hos: HTMLDivElement;
const pilih = vi.fn();

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  pilih.mockClear();
  hos = document.createElement("div");
  document.body.append(hos);
  akar = createRoot(hos);
  act(() =>
    akar.render(
      <AppTelefon>
        <button type="button" onClick={pilih}>
          Mesej 2
        </button>
        <button type="button">Lumba</button>
      </AppTelefon>,
    ),
  );
});
afterEach(() => {
  act(() => akar.unmount());
  hos.remove();
  vi.unstubAllGlobals();
});

const telefon = () => hos.querySelector<HTMLButtonElement>("[aria-label=Telefon]") as HTMLButtonElement;
const terbuka = () => telefon().getAttribute("aria-expanded") === "true";

it("memilih satu app menjalankannya dan menutup senarai", () => {
  act(() => telefon().click());
  expect(terbuka()).toBe(true);
  act(() => (hos.querySelector(".hud-app__isi button") as HTMLButtonElement).click());
  expect(pilih).toHaveBeenCalledTimes(1);
  expect(terbuka()).toBe(false);
});

it.each([
  ["sentuhan di luar", () => document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }))],
  ["Escape", () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))],
])("%s menutup senarai", (_, tutup) => {
  act(() => telefon().click());
  act(() => void tutup());
  expect(terbuka()).toBe(false);
});
