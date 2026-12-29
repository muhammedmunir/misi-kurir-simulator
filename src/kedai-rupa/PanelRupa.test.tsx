import { useGameStateStore } from "@/store/gamestate";
import { usePentas } from "@/store/pentas";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { PanelRupa } from "./PanelRupa";

let akar: Root;
let kotak: HTMLDivElement;
const game = () => useGameStateStore.getState();
const radio = (nama: string, nilai: string) =>
  kotak.querySelector<HTMLInputElement>(`.look-options--${nama} input[value="${nilai}"]`);
const beli = () => kotak.querySelector<HTMLButtonElement>(".panel-rupa__bayar button");

beforeEach(() => {
  game().createNewGame("Kurier Ujian", "perempuan-hijau-20000");
  game().updatePlayer(() => ({ money: 500 }));
  kotak = document.body.appendChild(document.createElement("div"));
  akar = createRoot(kotak);
});
afterEach(() => {
  act(() => akar.unmount());
  kotak.remove();
  game().resetGame();
});

it("pilihan dicuba pada kurier dahulu, dan hanya dibayar apabila dibeli", () => {
  act(() => akar.render(<PanelRupa jenis="butik" />));
  expect(beli()?.disabled).toBe(true);
  act(() => radio("corak", "batik")?.click());
  expect(usePentas.getState().look).toBe("perempuan-hijau-2000003");
  expect(game().player).toMatchObject({ look: "perempuan-hijau-20000", money: 500 });
  expect(beli()?.textContent).toContain("Beli dan pakai");
  act(() => beli()?.click());
  expect(game().player).toMatchObject({ look: "perempuan-hijau-2000003", money: 180 });
  expect(kotak.querySelector("output")?.textContent).toContain("kekal milik anda");
});

it("menutup kedai tanpa membeli memulangkan rupa asal; wang kurang mengunci butang", () => {
  game().updatePlayer(() => ({ money: 5 }));
  act(() => akar.render(<PanelRupa jenis="gunting" />));
  act(() => radio("rambut", "bob")?.click());
  expect(beli()?.disabled).toBe(true);
  expect(kotak.textContent).toContain("Kurang");
  expect(kotak.querySelector(".look-options--janggut")).toBeNull();
  act(() => akar.render(null));
  expect(usePentas.getState().look).toBeUndefined();
  expect(game().player?.look).toBe("perempuan-hijau-20000");
});
