import { expect, it } from "vitest";
import {
  LEVEL_MAKS,
  hadiahAntara,
  hadiahLevel,
  jumlahXP,
  kosLevel,
  naikXP,
  tahapDaripada,
  tukarLengkung,
} from "./tahap";

const kosAsal = (level: number) => {
  let kos = 100;
  for (let i = 1; i < level; i++) kos = Math.floor(kos * 1.3);
  return kos;
};

it("tiada level memerlukan lebih banyak XP daripada lengkung sebelum 0.23.0", () => {
  let lama = 0;
  let baharu = 0;
  for (let l = 1; l < LEVEL_MAKS; l++) {
    lama += kosAsal(l);
    baharu += kosLevel(l);
    expect(baharu, `Lv.${l + 1}`).toBeLessThanOrEqual(lama);
    expect(kosLevel(l + 1)).toBeGreaterThanOrEqual(kosLevel(l));
  }
});

it("naik beberapa level sekali gus membayar hadiah setiap level", () => {
  expect(naikXP({ level: 1, xp: 90 }, 150)).toEqual({
    level: 3,
    xp: 10,
    xpToNext: kosLevel(3),
    hadiah: hadiahLevel(2) + hadiahLevel(3),
  });
  expect(hadiahAntara(90, 240)).toBe(hadiahLevel(2) + hadiahLevel(3));
  expect(hadiahAntara(240, 241)).toBe(0);
});

it("level berhenti di 50 tetapi XP terus terkumpul", () => {
  const p = tahapDaripada(10_000_000);
  expect(p.level).toBe(LEVEL_MAKS);
  expect(jumlahXP(p)).toBe(10_000_000);
  expect(naikXP(p, 500)).toMatchObject({ level: LEVEL_MAKS, xp: p.xp + 500, hadiah: 0 });
});

it("simpanan lama mengekalkan jumlah XP dan tidak turun level", () => {
  for (const level of [1, 6, 15, 16, 20, 24]) {
    const lama = { level, xp: 40, xpToNext: kosAsal(level) };
    let jumlah = 40;
    for (let i = 1; i < level; i++) jumlah += kosAsal(i);
    const p = tukarLengkung(lama);
    expect(jumlahXP(p), `Lv.${level}`).toBe(jumlah);
    expect(p.level).toBeGreaterThanOrEqual(level);
    expect(p.xp).toBeLessThan(p.level === LEVEL_MAKS ? Number.POSITIVE_INFINITY : p.xpToNext);
    expect(tukarLengkung(p)).toEqual(p);
  }
});
