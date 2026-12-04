/// <reference types="vite/client" />
/**
 * Pelan 026 — gerakan kurier berjalan kaki. Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Masalah (diukur oleh perancang pada master 5a8269d):
 *  - Kaki tergelincir: kurier bergerak 5 m/s tetapi klip "walk" dimainkan pada ≤ 1.6× (≈ 2.5 m/s langkah).
 *  - Lompat 2 m (JUMP_FORCE 9, graviti −20) tanpa klip lompat; di telefon, joystick ke hadapan > 0.8 melompat.
 *  - Laju bertukar serta-merta (tiada pecutan); brek `vel *= 0.85` setiap frame bergantung kadar frame.
 *  - Laju animasi daripada `vel`, bukan anjakan sebenar: menolak dinding = berjalan di tempat.
 */
import playerSrc from "@/components/3d/PlayerController.tsx?raw";
import { CLIP_GROUND_SPEED, courierClip, footTargetSpeed, stepFootVelocity } from "@/components/3d/courier-anim";
import { describe, expect, it } from "vitest";

type V = { x: number; z: number };
const len = (v: V) => Math.hypot(v.x, v.z);

/** Laju langkah klip yang dimainkan = laju tanah klip × timeScale. */
function stepSpeed(speed: number, carrying: boolean) {
  const { clip, timeScale } = courierClip({ riding: false, speed, carrying });
  const ref = CLIP_GROUND_SPEED[clip as keyof typeof CLIP_GROUND_SPEED];
  return { clip, timeScale, step: ref === undefined ? Number.NaN : ref * timeScale };
}

describe("laju tanah klip diukur (bukan diteka)", () => {
  it("walk 0.9–1.9, run 2.8–6.5, carryWalk 0.8–1.9 m/s", () => {
    expect(CLIP_GROUND_SPEED.walk).toBeGreaterThanOrEqual(0.9);
    expect(CLIP_GROUND_SPEED.walk).toBeLessThanOrEqual(1.9);
    expect(CLIP_GROUND_SPEED.run).toBeGreaterThanOrEqual(2.8);
    expect(CLIP_GROUND_SPEED.run).toBeLessThanOrEqual(6.5);
    expect(CLIP_GROUND_SPEED.carryWalk).toBeGreaterThanOrEqual(0.8);
    expect(CLIP_GROUND_SPEED.carryWalk).toBeLessThanOrEqual(1.9);
  });
});

describe("footTargetSpeed(magnitud, pecut, memegang): laju sasaran", () => {
  // Pelan 035 (dikemas kini oleh perancang): pemilik mahu berjalan secara lalai. Input penuh tanpa
  // Shift kini BERJALAN (0.9–2.0 m/s, klip walk); lari hanya dengan Shift (4.5–6.5 m/s).
  it("input penuh tanpa Shift = berjalan 0.9–2.0 m/s (klip walk); Shift = 4.5–6.5 m/s", () => {
    const walk = footTargetSpeed(1, false, false);
    const sprint = footTargetSpeed(1, true, false);
    expect(walk).toBeGreaterThanOrEqual(0.9);
    expect(walk).toBeLessThanOrEqual(2.0);
    expect(stepSpeed(walk, false).clip).toBe("walk");
    expect(sprint).toBeGreaterThanOrEqual(4.5);
    expect(sprint).toBeLessThanOrEqual(6.5);
  });

  it("input diagonal (magnitud > 1, contohnya W+D) = laju yang sama dengan input penuh", () => {
    expect(footTargetSpeed(Math.SQRT2, false, false)).toBe(footTargetSpeed(1, false, false));
    expect(footTargetSpeed(Math.SQRT2, true, false)).toBe(footTargetSpeed(1, true, false));
  });

  it("memegang paket: tidak berlari (≤ 2.0 m/s), Shift tidak membantu", () => {
    for (const m of [0.3, 0.6, 1]) {
      expect(footTargetSpeed(m, false, true)).toBeLessThanOrEqual(2.0);
      expect(footTargetSpeed(m, true, true)).toBeLessThanOrEqual(2.0);
    }
    expect(footTargetSpeed(1, false, true)).toBeGreaterThanOrEqual(1.0);
  });

  it("joystick separuh = berjalan (klip walk); 0 = diam; laju tidak menurun bila magnitud naik", () => {
    expect(footTargetSpeed(0, false, false)).toBe(0);
    expect(stepSpeed(footTargetSpeed(0.35, false, false), false).clip).toBe("walk");
    let prev = 0;
    for (let m = 0; m <= 1.0001; m += 0.05) {
      const s = footTargetSpeed(m, false, false);
      expect(s).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = s;
    }
  });
});

describe("tiada gelinciran kaki pada setiap laju sasaran", () => {
  const cases: [string, boolean, boolean][] = [
    ["biasa", false, false],
    ["pecut", true, false],
    ["memegang", false, true],
  ];
  for (const [name, sprint, carrying] of cases) {
    it(`${name}: langkah klip = laju badan (±5%), timeScale 0.7–1.35`, () => {
      for (let m = 0.15; m <= 1.0001; m += 0.05) {
        const s = footTargetSpeed(m, sprint, carrying);
        if (s <= 0.3) continue;
        const r = stepSpeed(s, carrying);
        const label = `${name} m=${m.toFixed(2)} s=${s.toFixed(2)} ${r.clip} ts=${r.timeScale.toFixed(2)}`;
        expect(Math.abs(r.step - s) / s, label).toBeLessThanOrEqual(0.05);
        expect(r.timeScale, label).toBeGreaterThanOrEqual(0.7);
        expect(r.timeScale, label).toBeLessThanOrEqual(1.35);
      }
    });
  }
});

describe("stepFootVelocity(semasa, sasaran, dt): pecutan dan brek lancar, bebas kadar frame", () => {
  const run = (from: V, to: V, seconds: number, dt: number, until?: (v: V) => boolean) => {
    let v = from;
    let t = 0;
    while (t < seconds - 1e-9) {
      v = stepFootVelocity(v, to, dt);
      t += dt;
      if (until?.(v)) return { v, t };
    }
    return { v, t };
  };

  it("mula: 90% daripada 3.5 m/s dalam 0.15–0.45 s", () => {
    const { t } = run({ x: 0, z: 0 }, { x: 0, z: 3.5 }, 2, 1 / 60, (v) => len(v) >= 3.15);
    expect(t).toBeGreaterThanOrEqual(0.15);
    expect(t).toBeLessThanOrEqual(0.45);
  });

  it("berhenti: dari 3.5 m/s ke < 0.2 m/s dalam 0.15–0.5 s", () => {
    const { t } = run({ x: 0, z: 3.5 }, { x: 0, z: 0 }, 2, 1 / 60, (v) => len(v) < 0.2);
    expect(t).toBeGreaterThanOrEqual(0.15);
    expect(t).toBeLessThanOrEqual(0.5);
  });

  it("tidak melepasi sasaran dan sama pada 30, 60 dan 144 fps (±5%)", () => {
    const at = (dt: number) => len(run({ x: 0, z: 0 }, { x: 3.5, z: 0 }, 0.2, dt).v);
    const ref = at(1 / 60);
    for (const dt of [1 / 30, 1 / 144]) expect(Math.abs(at(dt) - ref) / ref).toBeLessThanOrEqual(0.05);
    for (const dt of [1 / 30, 1 / 60, 1 / 144])
      expect(len(run({ x: 0, z: 0 }, { x: 3.5, z: 0 }, 3, dt).v)).toBeLessThanOrEqual(3.5 + 1e-6);
  });
});

describe("PlayerController", () => {
  it("tiada lompat tanpa klip lompat (Space / joystick ke hadapan)", () => {
    expect(playerSrc).not.toMatch(/JUMP_FORCE/);
    expect(playerSrc).not.toMatch(/forward\s*>\s*0\.8/);
  });

  it("memakai footTargetSpeed dan stepFootVelocity; tiada brek bergantung frame", () => {
    expect(playerSrc).toMatch(/footTargetSpeed\(/);
    expect(playerSrc).toMatch(/stepFootVelocity\(/);
    expect(playerSrc).not.toMatch(/vel\.[xz]\s*\*=\s*0\.\d+/);
    expect(playerSrc).not.toMatch(/WALK_SPEED|RUN_SPEED/);
  });

  it("laju animasi daripada anjakan sebenar selepas perlanggaran, bukan daripada vel", () => {
    expect(playerSrc).toMatch(/footSpeed\s*=/);
    expect(playerSrc).not.toMatch(/footSpeed\s*=[^;\n]*\bvel\./);
  });
});
