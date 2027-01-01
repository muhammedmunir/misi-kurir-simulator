import { useGameStateStore } from "@/store/gamestate";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlayerInput } from "./input";
import { playerMutable as s } from "./state";
import { lepasTolak, mulaTolak, stepTolak } from "./tolak";

vi.mock("./colliders", () => ({
  COLLIDERS: [{ minX: -5, maxX: 5, minZ: 8, maxZ: 9 }],
  AMBANG_GUDANG: [],
}));

const input = (forward: number, right = 0, sprint = false): PlayerInput => ({ forward, right, sprint, brake: false });
const jalan = (i: PlayerInput, saat: number) => {
  for (let t = 0; t < saat; t += 0.05) stepTolak(i, false, 0.05);
};

beforeEach(() => {
  useGameStateStore.setState({ activeVehicleId: "kapcai-110" });
  Object.assign(s, { onFoot: true, transition: null, jatuh: null, viewYaw: 0 });
  Object.assign(s.motor, { x: 0, z: 0, heading: 0, speed: 0 });
  s.pos.set(1, 0, 0);
  s.tolak = null;
});

describe("mendorong kenderaan", () => {
  it("kurier melangkah ke sebelah hendal dahulu, kemudian kenderaan bergerak selaju berjalan", () => {
    expect(mulaTolak()).toBe(true);
    expect(s.tolak?.sisi).toBe(1);
    jalan(input(1), 0.3);
    expect(s.motor.z, "belum bergerak semasa kurier melangkah").toBe(0);
    jalan(input(1), 3);
    expect(s.motor.z).toBeGreaterThan(2);
    expect(s.motor.z).toBeLessThan(5);
    expect(Math.hypot(s.pos.x - s.motor.x, s.pos.z - s.motor.z)).toBeLessThan(0.7);
    expect(s.footSpeed).toBeGreaterThan(1);
  });

  it("berhenti di dinding tanpa menembusinya", () => {
    mulaTolak();
    jalan(input(1), 12);
    expect(s.motor.z).toBeLessThan(7.35);
    expect(Math.abs(s.motor.speed)).toBeLessThan(0.1);
  });

  it("menarik ke belakang mengundur tanpa berpusing", () => {
    mulaTolak();
    jalan(input(0), 1);
    jalan(input(-1), 2);
    expect(s.motor.z).toBeLessThan(-0.8);
    expect(Math.abs(s.motor.heading)).toBeLessThan(0.05);
  });

  it("menolak ke kanan membelok ke kanan skrin", () => {
    mulaTolak();
    jalan(input(0), 1);
    jalan(input(0.7, 0.7), 1);
    expect(s.motor.heading).toBeLessThan(-0.2);
    expect(s.motor.x).toBeLessThan(0);
  });

  it("dilepaskan apabila pemain dipindahkan oleh perkara lain", () => {
    mulaTolak();
    jalan(input(0), 1);
    s.pos.set(40, 0, 40);
    expect(stepTolak(input(1), false, 0.05)).toBeNull();
    expect(s.tolak).toBeNull();
  });

  it("dilepaskan di tempatnya, dan tidak bermula dari jauh", () => {
    mulaTolak();
    jalan(input(1), 2);
    const { x, z } = s.motor;
    lepasTolak();
    expect([s.motor.x, s.motor.z, s.motor.speed]).toEqual([x, z, 0]);
    s.pos.set(30, 0, 30);
    expect(mulaTolak()).toBe(false);
  });
});
