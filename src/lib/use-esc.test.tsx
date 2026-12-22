// @vitest-environment jsdom
import { type ReactNode, act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Helaian } from "../components/Helaian";

let root: Root;
const kembali = vi.fn();
const lukis = (isi: ReactNode, mati = false) =>
  act(() =>
    root.render(
      <Helaian tajuk="Tetapan" mati={mati} onKembali={kembali}>
        {isi}
      </Helaian>,
    ),
  );
const tekanEsc = () => act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  kembali.mockClear();
  const bekas = document.createElement("div");
  document.body.append(bekas);
  root = createRoot(bekas);
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it("Escape kembali dari helaian menu", () => {
  lukis("isi");
  tekanEsc();
  expect(kembali).toHaveBeenCalledTimes(1);
});

it("Escape tidak meninggalkan helaian semasa dialog pengesahan terbuka atau permainan sedang dimulakan", () => {
  lukis(<dialog open>Padam simpanan?</dialog>);
  tekanEsc();
  lukis("isi", true);
  tekanEsc();
  expect(kembali).not.toHaveBeenCalled();
});
