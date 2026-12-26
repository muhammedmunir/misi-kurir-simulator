import { setProfileOpen } from "@/lib/profile-panel";
import { touchInput } from "@/lib/touch";
import { useGameStateStore } from "@/store/gamestate";
import { STARTER_VEHICLE_ID } from "@/vehicles/catalog";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { freezeInput } from "./3d/player/input";
import { TouchJoystick } from "./TouchJoystick";

const palsu = vi.hoisted(() => ({ label: "", hidup: true, kaki: true, tekan: vi.fn() }));
vi.mock("./3d/PlayerController", () => ({
  performInteract: palsu.tekan,
  playerState: { isOnFoot: () => palsu.kaki },
  readActionButton: () => ({ label: palsu.label, enabled: palsu.hidup }),
}));

let akar: Root;
let hos: HTMLDivElement;
const asal = useGameStateStore.getState();

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  palsu.tekan.mockClear();
  palsu.hidup = true;
  palsu.kaki = true;
  hos = document.createElement("div");
  document.body.append(hos);
  akar = createRoot(hos);
});
afterEach(() => {
  act(() => akar.unmount());
  hos.remove();
  useGameStateStore.setState(asal, true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function butang(label: string) {
  palsu.label = label;
  act(() => akar.render(<TouchJoystick />));
  const b = hos.querySelector<HTMLButtonElement>(".touch-btn--action");
  if (!b) throw new Error("tiada butang tindakan");
  b.getBoundingClientRect = () => ({ left: 0, right: 100, top: 0, bottom: 40 }) as DOMRect;
  const hantar = (jenis: string, isPrimary: boolean, clientX = 50) =>
    act(() => {
      const e = new MouseEvent(jenis, { bubbles: true, clientX, clientY: 20, detail: 1 });
      b.dispatchEvent(Object.assign(e, { pointerId: isPrimary ? 1 : 2, isPrimary }));
    });
  return { b, hantar };
}

it("jari kedua menaiki motor sebaik ditekan", () => {
  const { hantar } = butang("NAIK MOTOR");
  hantar("pointerdown", false);
  hantar("pointerup", false);
  expect(palsu.tekan).toHaveBeenCalledTimes(1);
});

it("jari kedua membuka panel apabila dilepaskan di atas butang, sekali sahaja", () => {
  const { hantar } = butang("BUKA GUDANG");
  hantar("pointerdown", false);
  expect(palsu.tekan).not.toHaveBeenCalled();
  hantar("pointerup", false);
  expect(palsu.tekan).toHaveBeenCalledTimes(1);
  // Pelayar yang tetap menghantar `click` tidak memberi tindakan kedua.
  hantar("click", false);
  expect(palsu.tekan).toHaveBeenCalledTimes(1);
  hantar("pointerdown", false);
  hantar("pointerup", false, 400);
  expect(palsu.tekan).toHaveBeenCalledTimes(1);
});

it.each(["NAIK MOTOR", "BUKA GUDANG"])("satu ketikan jari pertama memberi satu tindakan: %s", (label) => {
  const { hantar } = butang(label);
  for (const jenis of ["pointerdown", "pointerup", "click"]) hantar(jenis, true);
  expect(palsu.tekan).toHaveBeenCalledTimes(1);
});

it("kayu yang masih ditahan berfungsi semula selepas kawalan dibuka", () => {
  vi.useFakeTimers();
  butang("Tiada zon");
  const kayu = hos.querySelector("canvas") as HTMLCanvasElement;
  kayu.setPointerCapture = () => {};
  const hantar = (jenis: string, clientY: number) =>
    act(() => {
      kayu.dispatchEvent(
        Object.assign(new MouseEvent(jenis, { bubbles: true, clientX: 50, clientY }), { pointerId: 1 }),
      );
    });
  hantar("pointerdown", 100);
  hantar("pointermove", 20);
  expect(touchInput.joystick).toMatchObject({ forward: 1, active: true });

  setProfileOpen(true, "kira");
  freezeInput();
  act(() => vi.advanceTimersByTime(300));
  expect(touchInput.joystick.active).toBe(false);

  setProfileOpen(false, "kira");
  act(() => vi.advanceTimersByTime(100));
  expect(touchInput.joystick).toMatchObject({ forward: 1, active: true });

  hantar("pointerup", 20);
  act(() => vi.advanceTimersByTime(200));
  expect(touchInput.joystick).toMatchObject({ forward: 0, active: false });
});

it("label muatan menyebut kenderaan yang dipakai", () => {
  useGameStateStore.setState({ activeVehicleId: STARTER_VEHICLE_ID });
  expect(butang("LETAK DALAM MOTOR").b.textContent).toBe("LETAK DALAM BASIKAL");
  act(() => useGameStateStore.setState({ activeVehicleId: "van-kargo" }));
  expect(hos.querySelector(".touch-btn--action")?.textContent).toBe("LETAK DALAM VAN");
  act(() => useGameStateStore.setState({ activeVehicleId: "kapcai-110" }));
  expect(hos.querySelector(".touch-btn--action")?.textContent).toBe("LETAK DALAM MOTOR");
});

it("tindakan yang tidak boleh dibuat disembunyikan, kecuali yang memberitahu sesuatu", () => {
  palsu.hidup = false;
  expect(butang("Tiada zon").b.hasAttribute("data-sembunyi")).toBe(true);
  act(() => akar.unmount());
  akar = createRoot(hos);
  const { b } = butang("Berhenti di dok");
  expect(b.hasAttribute("data-sembunyi")).toBe(false);
  expect(b.disabled).toBe(true);
});

it.each([
  [true, ["Lari"]],
  [false, ["BREK"]],
])("satu butang gerak sahaja (berjalan: %s)", (kaki, ada) => {
  vi.useFakeTimers();
  palsu.kaki = kaki;
  butang("NAIK MOTOR");
  act(() => void vi.advanceTimersByTime(300));
  const gerak = [...hos.querySelectorAll(".touch-btn--run, .touch-btn--brake")];
  expect(gerak.map((g) => g.textContent)).toEqual(ada);
});
