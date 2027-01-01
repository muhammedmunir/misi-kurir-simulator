// @vitest-environment jsdom
/**
 * Pelan 053 E: panel minyak dan panel cas — butang nyahaktif dengan sebab,
 * meter, fokus Tutup dan tindakan klik yang mengubah wang/minyak.
 */
import { getWorldState, restoreWorld } from "@/components/3d/PlayerController";
import { formatRinggit } from "@/lib/utils";
import { useGameStateStore } from "@/store/gamestate";
import { useCharging } from "@/vehicles/charge-session";
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { CHARGE_RATE, chargeSeconds, swapCost } from "@/vehicles/charging";
import { FUEL_STATIONS, useFuelStation } from "@/vehicles/fuel-stations";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ChargePanel } from "./ChargePanel";
import { FuelPanel } from "./FuelPanel";

const CAR = "hatchback-13";
const MOTO = "e-moto-pantas";
let root: Root;
let container: HTMLDivElement;

const buttons = () => Array.from(container.querySelectorAll("button"));
const button = (pattern: RegExp) => buttons().find((b) => pattern.test(b.textContent ?? ""));
const money = () => useGameStateStore.getState().player?.money ?? Number.NaN;
const fuelOf = (id: string) => useGameStateStore.getState().vehicles.find((v) => v.id === id)?.fuel ?? Number.NaN;

function own(id: string, fuel: number) {
  act(() =>
    useGameStateStore.setState(({ vehicles }) => ({
      vehicles: vehicles.map((v) => (v.id === id ? { ...v, owned: true, fuel } : v)),
      activeVehicleId: id,
    })),
  );
}

function setMoney(value: number) {
  act(() => useGameStateStore.getState().updatePlayer(() => ({ money: value })));
}

const FUEL_STATION = FUEL_STATIONS[0];

/** Parkir di stesen minyak (berjalan kaki) dan buka panel selepas restoreWorld mengosongkan stesen. */
function atPump() {
  restoreWorld({ pos: { x: -20, z: -132 }, onFoot: true, motor: { x: -20, z: -132, heading: 0 } });
  act(() => useFuelStation.setState({ station: FUEL_STATION }));
}

function press(pattern: RegExp) {
  const target = button(pattern);
  if (!target) throw new Error(`Butang tiada: ${pattern}`);
  act(() => target.click());
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  useGameStateStore.getState().createNewGame("Stesen Ujian");
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  useFuelStation.setState({ station: null });
  useCharging.setState({ station: null, charging: false, spent: false });
  useGameStateStore.getState().resetGame();
});

describe("FuelPanel", () => {
  it("meter Tangki, harga seliter dan butang Isi RM10/RM20/penuh", () => {
    own(CAR, 5);
    setMoney(500);
    atPump();
    act(() => root.render(<FuelPanel />));
    const meter = container.querySelector('[role="meter"]');
    expect(meter?.getAttribute("aria-valuemin")).toBe("0");
    expect(meter?.getAttribute("aria-valuemax")).toBe("30");
    expect(meter?.getAttribute("aria-valuenow")).toBe("5");
    expect(meter?.getAttribute("aria-valuetext")).toBe("5.0 daripada 30 liter");
    expect(container.textContent).toContain("Hatchback 1.3");
    expect(container.textContent).toContain(formatRinggit(2.05));
    expect(button(/^Isi RM10/)?.textContent).toContain("4.9 L");
    expect(button(/^Isi RM20/)?.textContent).toContain("9.8 L");
    expect(button(/^Isi minyak ·/)?.textContent).toContain(formatRinggit(51.25));
    expect(container.querySelectorAll(".wh-fuel__reason")).toHaveLength(0);
  });

  it("butang RM10/RM20 nyahaktif dengan sebab apabila wang tidak mencukupi", () => {
    own(CAR, 0);
    setMoney(15);
    atPump();
    act(() => root.render(<FuelPanel />));
    const ten = button(/^Isi RM10/);
    const twenty = button(/^Isi RM20/);
    expect(ten?.disabled).toBe(false);
    expect(twenty?.disabled).toBe(true);
    expect(twenty?.parentElement?.textContent).toContain("Wang tidak mencukupi");
    const reasons = Array.from(container.querySelectorAll(".wh-fuel__reason"), (n) => n.textContent);
    expect(reasons).toEqual(["Wang tidak mencukupi"]);
    press(/^Isi RM10/);
    expect(money()).toBeCloseTo(5, 6);
    // Selepas RM10, baki RM5: RM20 masih tidak dibenarkan, penuh separa dibenarkan.
    expect(button(/^Isi RM20/)?.disabled).toBe(true);
    expect(button(/^Isi minyak ·/)?.disabled).toBe(false);
  });

  it("butang nyahaktif dengan sebab Melebihi ruang tangki dan klik membeli jumlah tepat", () => {
    own(CAR, 29);
    setMoney(500);
    atPump();
    act(() => root.render(<FuelPanel />));
    expect(button(/^Isi RM10/)?.disabled).toBe(true);
    expect(button(/^Isi RM20/)?.disabled).toBe(true);
    const reasons = Array.from(container.querySelectorAll(".wh-fuel__reason"), (n) => n.textContent);
    expect(reasons).toEqual(["Melebihi ruang tangki", "Melebihi ruang tangki"]);
    const before = money();
    press(/^Isi minyak ·/);
    expect(fuelOf(CAR)).toBe(30);
    expect(before - money()).toBeCloseTo(2.05, 2);
    // Tangki penuh: semua butang nyahaktif.
    for (const pattern of [/^Isi RM10/, /^Isi RM20/, /^Isi minyak ·/]) expect(button(pattern)?.disabled).toBe(true);
    expect(container.querySelectorAll(".wh-fuel__reason")).toHaveLength(1);
    expect(container.textContent).not.toContain("RM0.00");
  });

  it("fokus berpindah ke Tutup, dan klik Tutup menutup panel", () => {
    own(CAR, 5);
    atPump();
    act(() => root.render(<FuelPanel />));
    expect(document.activeElement).toBe(button(/^Tutup/));
    press(/^Tutup/);
    expect(useFuelStation.getState().station).toBeNull();
  });

  it("Escape menutup panel", () => {
    own(CAR, 5);
    atPump();
    act(() => root.render(<FuelPanel />));
    act(() => void window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", cancelable: true })));
    expect(useFuelStation.getState().station).toBeNull();
  });

  it("eletrik dan pemain bukan berjalan kaki tidak melihat butang isi", () => {
    own(MOTO, 2);
    atPump();
    act(() => root.render(<FuelPanel />));
    expect(container.textContent).toContain("tidak menggunakan petrol");
    expect(button(/^Isi/)).toBeUndefined();
    // Kenderaan dibawa jauh dari pam: panel lain tidak menawarkan isi.
    own(CAR, 5);
    act(() => {
      restoreWorld({ pos: { x: -20, z: -132 }, onFoot: true, motor: { x: -10, z: -132, heading: 0 } });
      useFuelStation.setState({ station: FUEL_STATION });
    });
    act(() => root.render(<FuelPanel />));
    expect(container.textContent).toContain("Bawa kenderaan ke pam");
    expect(getWorldState().onFoot).toBe(true);
  });
});

describe("ChargePanel", () => {
  const cas = CHARGE_STATIONS[0];
  const tukar = CHARGE_STATIONS[2];

  it("meter Bateri, anggaran masa dan kos; Mula cas mengaktifkan sesi", () => {
    own(MOTO, 2);
    setMoney(50);
    useCharging.setState({ station: cas, charging: false, spent: false });
    act(() => root.render(<ChargePanel />));
    expect(container.querySelector("section")?.getAttribute("aria-label")).toBe("Stesen cas");
    const meter = container.querySelector('[role="meter"]');
    expect(meter?.getAttribute("aria-valuenow")).toBe("25");
    expect(meter?.getAttribute("aria-valuetext")).toBe("25 peratus");
    const seconds = Math.ceil(chargeSeconds(2, 8, CHARGE_RATE.stesen));
    expect(container.textContent).toContain(`${seconds} s hingga penuh`);
    expect(container.textContent).toContain(formatRinggit(6));
    press(/^Mula cas/);
    expect(useCharging.getState().charging).toBe(true);
    act(() => root.render(<ChargePanel />));
    expect(button(/^Berhenti/)?.disabled).toBe(false);
    press(/^Berhenti/);
    expect(useCharging.getState().charging).toBe(false);
  });

  it("Mula cas dan Berhenti nyahaktif apabila bateri penuh atau baki tidak mencukupi", () => {
    own(MOTO, 0);
    setMoney(0);
    useCharging.setState({ station: cas, charging: false, spent: false });
    act(() => root.render(<ChargePanel />));
    expect(container.textContent).toContain("Baki tidak mencukupi.");
    expect(button(/^Mula cas/)?.disabled).toBe(true);
    own(MOTO, 8);
    act(() => root.render(<ChargePanel />));
    expect(container.textContent).toContain("Penuh");
    expect(button(/^Mula cas/)?.disabled).toBe(true);
    expect(container.querySelector('[role="meter"]')?.getAttribute("aria-valuenow")).toBe("100");
  });

  it("stesen tukar: butang Tukar bateri, kos lebih mahal, klik menukar bateri serta-merta", () => {
    own(MOTO, 2);
    setMoney(100);
    useCharging.setState({ station: tukar, charging: false, spent: false });
    act(() => root.render(<ChargePanel />));
    expect(container.querySelector("section")?.getAttribute("aria-label")).toBe("Stesen tukar bateri");
    const cost = swapCost(2, 8);
    expect(button(/^Tukar bateri/)?.textContent).toBe(`Tukar bateri · ${formatRinggit(cost)}`);
    expect(container.textContent).toContain("serta-merta");
    const before = money();
    press(/^Tukar bateri/);
    expect(fuelOf(MOTO)).toBe(8);
    expect(before - money()).toBeCloseTo(cost, 6);
    // Baki tidak cukup: butang nyahaktif dan sebab dipaparkan.
    own(MOTO, 2);
    setMoney(1);
    act(() => root.render(<ChargePanel />));
    expect(button(/^Tukar bateri/)?.disabled).toBe(true);
    expect(container.textContent).toContain("Baki tidak mencukupi.");
    // Baki cukup tetapi kurang daripada kos tukar (RM1 < RM12) tetap tidak dibenarkan.
    own(MOTO, 7);
    setMoney(1.5);
    expect(swapCost(7, 8)).toBeGreaterThan(1.5);
    act(() => root.render(<ChargePanel />));
    expect(button(/^Tukar bateri/)?.disabled).toBe(true);
  });

  it("fokus berpindah ke Tutup dan klik Tutup menghentikan sesi cas", () => {
    own(MOTO, 2);
    setMoney(50);
    useCharging.setState({ station: cas, charging: true, spent: false });
    act(() => root.render(<ChargePanel />));
    expect(document.activeElement).toBe(button(/^Tutup/));
    press(/^Tutup/);
    expect(useCharging.getState()).toMatchObject({ station: null, charging: false });
  });
});
