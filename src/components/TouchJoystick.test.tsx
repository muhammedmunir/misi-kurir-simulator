import { setProfileOpen } from "@/lib/profile-panel";
import { touchInput } from "@/lib/touch";
import { useGameStateStore } from "@/store/gamestate";
import { STARTER_VEHICLE_ID } from "@/vehicles/catalog";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { freezeInput } from "./3d/player/input";
import { TouchJoystick } from "./TouchJoystick";

const palsu = vi.hoisted(() => ({ label: "", hidup: true, kaki: true, laju: 0, tekan: vi.fn() }));
vi.mock("./3d/PlayerController", () => ({
  performInteract: palsu.tekan,
  playerState: { isOnFoot: () => palsu.kaki, getSpeed: () => palsu.laju },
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
  palsu.laju = 0;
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
  ["kapcai-110", ["BREK", "MINYAK"]],
  ["gen-2-matic", ["BREK", "KUASA"]],
  [STARTER_VEHICLE_ID, ["BREK", "KAYUH"]],
])("pedal mengikut kenderaan: %s", (id, ada) => {
  vi.useFakeTimers();
  palsu.kaki = false;
  palsu.laju = 8;
  useGameStateStore.setState({ activeVehicleId: id });
  butang("TURUN MOTOR");
  act(() => void vi.advanceTimersByTime(300));
  expect([...hos.querySelectorAll(".pedal")].map((p) => p.textContent)).toEqual(ada);
  expect(hos.querySelector(".touch-btn--run")).toBeNull();
});

it("gas memecut sambil stereng membelok; brek memberhentikan, kemudian pijakan baharu mengundur", () => {
  vi.useFakeTimers();
  palsu.kaki = false;
  palsu.laju = 8;
  butang("TURUN MOTOR");
  act(() => void vi.advanceTimersByTime(300));
  const pijak = (kelas: string, jenis: string) => {
    const b = hos.querySelector(kelas) as HTMLButtonElement;
    b.setPointerCapture = () => {};
    act(() => void b.dispatchEvent(Object.assign(new MouseEvent(jenis, { bubbles: true }), { pointerId: 5 })));
  };
  const kayu = hos.querySelector("canvas") as HTMLCanvasElement;
  kayu.setPointerCapture = () => {};
  const leret = (jenis: string, clientX: number) =>
    act(
      () =>
        void kayu.dispatchEvent(
          Object.assign(new MouseEvent(jenis, { bubbles: true, clientX, clientY: 50 }), { pointerId: 1 }),
        ),
    );
  pijak(".touch-btn--gas", "pointerdown");
  leret("pointerdown", 80);
  leret("pointermove", 200);
  expect(touchInput.joystick).toMatchObject({ forward: 1, right: 1, active: true, santai: false });
  leret("pointerup", 200);
  expect(touchInput.joystick).toMatchObject({ forward: 1, right: 0, active: true });
  pijak(".touch-btn--gas", "pointerup");
  expect(touchInput.joystick.active).toBe(false);

  pijak(".touch-btn--brake", "pointerdown");
  palsu.laju = 0;
  act(() => void vi.advanceTimersByTime(300));
  expect(touchInput).toMatchObject({ brake: true, joystick: { forward: 0 } });
  pijak(".touch-btn--brake", "pointerup");
  expect(hos.querySelector(".touch-btn--brake")?.textContent).toBe("UNDUR");
  pijak(".touch-btn--brake", "pointerdown");
  expect(touchInput).toMatchObject({ brake: false, joystick: { forward: -1 } });
  pijak(".touch-btn--brake", "pointerup");
  expect(touchInput).toMatchObject({ brake: false, joystick: { forward: 0, active: false } });
});

it.each([
  [true, ["Lari"]],
  [false, ["UNDUR", "MINYAK"]],
])("butang gerak mengikut keadaan (berjalan: %s)", (kaki, ada) => {
  vi.useFakeTimers();
  palsu.kaki = kaki;
  useGameStateStore.setState({ activeVehicleId: "kapcai-110" });
  butang("NAIK MOTOR");
  act(() => void vi.advanceTimersByTime(300));
  const gerak = [...hos.querySelectorAll(".touch-btn--run, .pedal")];
  expect(gerak.map((g) => g.textContent)).toEqual(ada);
});

it.each([
  [STARTER_VEHICLE_ID, true],
  ["kapcai-110", true],
  ["sedan-16", false],
])("satu ibu jari pada hendal: tolak untuk jalan, leret untuk belok, tarik untuk brek (%s)", (id, boleh) => {
  vi.useFakeTimers();
  palsu.kaki = false;
  palsu.laju = 5;
  useGameStateStore.setState({ activeVehicleId: id });
  butang("TURUN MOTOR");
  act(() => void vi.advanceTimersByTime(300));
  const kayu = hos.querySelector("canvas") as HTMLCanvasElement;
  kayu.setPointerCapture = () => {};
  const jari = (jenis: string, clientX: number, clientY: number) =>
    act(
      () =>
        void kayu.dispatchEvent(
          Object.assign(new MouseEvent(jenis, { bubbles: true, clientX, clientY }), { pointerId: 1 }),
        ),
    );
  jari("pointerdown", 80, 100);
  expect(touchInput.joystick.forward).toBe(0);
  jari("pointermove", 80, 70);
  expect(touchInput.joystick.forward).toBe(boleh ? 1 : 0);
  // Ibu jari yang meleret ke sisi tidak menghentikan kayuhan.
  jari("pointermove", 140, 102);
  expect(touchInput.joystick).toMatchObject({ forward: boleh ? 1 : 0, right: 1 });
  // Ibu jari melengkung ke bawah semasa membelok: kayuhan kekal dan brek tidak tertekan.
  jari("pointermove", 135, 132);
  expect(touchInput).toMatchObject({ brake: false, joystick: { forward: boleh ? 1 : 0 } });
  // Tarikan kecil memperlahankan, tarikan penuh lebih kuat, tetapi tiada roda yang terkunci.
  jari("pointermove", 82, 130);
  const perlahan = touchInput.joystick.forward;
  jari("pointermove", 82, 165);
  const kuat = touchInput.joystick.forward;
  expect(touchInput.brake).toBe(false);
  if (boleh) {
    expect(perlahan).toBeLessThan(-0.15);
    expect(kuat).toBeLessThan(perlahan);
    expect(kuat).toBeGreaterThan(-0.31);
    // Hampir berhenti: kenderaan ditahan dan tidak terus mengundur.
    palsu.laju = 0.5;
    act(() => void vi.advanceTimersByTime(120));
    expect(touchInput).toMatchObject({ brake: true, joystick: { forward: 0 } });
  } else expect(kuat).toBe(0);
  jari("pointerup", 82, 165);
  expect(touchInput).toMatchObject({ brake: false, joystick: { forward: 0, active: false } });
});
