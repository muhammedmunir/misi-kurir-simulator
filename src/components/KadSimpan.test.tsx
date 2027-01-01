import { useGameStateStore } from "@/store/gamestate";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const google = vi.hoisted(() => ({ id: "klien" as string | undefined, terpaut: false }));
vi.mock("@/lib/akaun-google", () => ({ idKlienGoogle: () => google.id }));
vi.mock("@/lib/online-identity", async (asal) => ({
  ...(await asal<typeof import("@/lib/online-identity")>()),
  terpautGoogle: () => google.terpaut,
}));
const { KadSimpan } = await import("./KadSimpan");

let bekas: HTMLDivElement;
let akar: Root;
const buka = (hariTamat = false) => {
  bekas = document.createElement("div");
  akar = createRoot(bekas);
  act(() => akar.render(<KadSimpan hariTamat={hariTamat} />));
  return bekas.querySelector(".kad-simpan");
};
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  Object.assign(google, { id: "klien", terpaut: false });
  useGameStateStore.getState().createNewGame("Ali");
});
afterEach(() => act(() => akar.unmount()));

it("pemain baharu tidak diganggu sebelum hari pertama tamat", () => {
  expect(buka()).toBeNull();
});

it("muncul dalam ringkasan hari pertama, dan sekali sahaja", () => {
  expect(buka(true)?.textContent).toContain("hanya ada dalam pelayar ini");
  act(() => bekas.querySelectorAll("button")[1].click());
  expect(bekas.querySelector(".kad-simpan")).toBeNull();
  act(() => akar.unmount());
  expect(buka(true)).toBeNull();
});

it("tidak muncul bagi pemain yang sudah log masuk atau tanpa Google", () => {
  google.terpaut = true;
  expect(buka(true)).toBeNull();
  act(() => akar.unmount());
  Object.assign(google, { id: undefined, terpaut: false });
  expect(buka(true)).toBeNull();
});
