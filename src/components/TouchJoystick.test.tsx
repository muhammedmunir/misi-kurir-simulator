import { useGameStateStore } from "@/store/gamestate";
import { STARTER_VEHICLE_ID } from "@/vehicles/catalog";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TouchJoystick } from "./TouchJoystick";

const palsu = vi.hoisted(() => ({ label: "", tekan: vi.fn() }));
vi.mock("./3d/PlayerController", () => ({
  performInteract: palsu.tekan,
  playerState: { isOnFoot: () => true },
  readActionButton: () => ({ label: palsu.label, enabled: true }),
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

it("label muatan menyebut kenderaan yang dipakai", () => {
  useGameStateStore.setState({ activeVehicleId: STARTER_VEHICLE_ID });
  expect(butang("LETAK DALAM MOTOR").b.textContent).toBe("LETAK DALAM BASIKAL");
  act(() => useGameStateStore.setState({ activeVehicleId: "van-kargo" }));
  expect(hos.querySelector(".touch-btn--action")?.textContent).toBe("LETAK DALAM VAN");
  act(() => useGameStateStore.setState({ activeVehicleId: "kapcai-110" }));
  expect(hos.querySelector(".touch-btn--action")?.textContent).toBe("LETAK DALAM MOTOR");
});
