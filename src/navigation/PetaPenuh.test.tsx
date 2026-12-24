import { useOnlineWorld } from "@/lib/online-world";
import { GERAI, useTempat } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { CAFE, SHOP, deliveringTo } from "@/test/delivery-fixtures";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PetaPenuh } from "./PetaPenuh";

let root: Root;
let container: HTMLDivElement;
const tutup = vi.fn();
const butang = (teks: string) => {
  const b = [...container.querySelectorAll("button")].find((x) => x.textContent?.startsWith(teks));
  if (!b) throw new Error(`Butang tiada: ${teks}`);
  return b;
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  // jsdom tidak mempunyai dialog modal atau kanvas 2D.
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = tutup;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  tutup.mockClear();
  useGameStateStore.getState().createNewGame("Kurier Ujian");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  useTempat.setState({ tuju: null });
  useOnlineWorld.setState({ active: false });
  useDeliveryStore.getState().reset();
  useGameStateStore.getState().resetGame();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const papar = () => act(() => root.render(<PetaPenuh onTutup={() => {}} />));

it("Hantar ke sini dahulu mengembalikan arah daripada gerai kepada penghantaran", () => {
  useDeliveryStore.setState({ session: deliveringTo([SHOP, CAFE]) });
  useTempat.setState({ tuju: GERAI[0] });
  papar();
  act(() => butang(CAFE.name).click());
  act(() => butang("Hantar ke sini dahulu").click());
  expect(useTempat.getState().tuju).toBeNull();
  const { cargo, targets } = useDeliveryStore.getState().session;
  expect(targets[cargo[0].id]).toBe(CAFE.id);
  // Alamat pertama: butang hanya berguna selagi arah ke tempat lain masih aktif.
  expect(() => butang("Hantar ke sini dahulu")).toThrow();
  act(() => useTempat.setState({ tuju: GERAI[0] }));
  act(() => butang("Hantar ke sini dahulu").click());
  expect(useTempat.getState().tuju).toBeNull();
});

it("M yang masih ditahan tidak menutup peta; tekanan baharu menutupnya", () => {
  papar();
  const tekan = (repeat: boolean) =>
    act(
      () =>
        void container
          .querySelector("dialog")
          ?.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyM", key: "m", repeat, bubbles: true })),
    );
  tekan(true);
  expect(tutup).not.toHaveBeenCalled();
  tekan(false);
  expect(tutup).toHaveBeenCalledTimes(1);
});

it("main bersama: kemudahan yang tidak berfungsi tidak disenaraikan", () => {
  papar();
  expect(container.textContent).toContain("Ambil parsel dan pengedar");
  expect(container.textContent).toContain("Isi minyak");
  act(() => useOnlineWorld.setState({ active: true }));
  expect(container.textContent).toContain("Ambil parsel");
  expect(container.textContent).toContain(GERAI[0].nama);
  for (const teks of ["pengedar", "Isi minyak", "Cas kenderaan", "Tukar bateri"])
    expect(container.textContent).not.toContain(teks);
});
