import { describe, expect, it } from "vitest";
import { canSprint, fullStamina, stepStamina } from "./stamina";

describe("stamina kurier", () => {
  it("susut 20 mata/s ketika berlari dan pulih 15 mata/s ketika berjalan atau tersekat", () => {
    const afterRun = stepStamina(fullStamina, "run", 2);
    expect(afterRun.value).toBe(60);
    expect(stepStamina(afterRun, "rest", 1).value).toBe(75);
    expect(stepStamina(afterRun, "rest", 10).value).toBe(100);
  });

  it("kekal beku apabila dijeda, menunggang atau dalam transisi", () => {
    const state = stepStamina(fullStamina, "run", 2);
    expect(stepStamina(state, "frozen", 100)).toBe(state);
  });

  it("keletihan mengunci larian sehingga pulih kepada 30 walaupun input ditekan semula", () => {
    const exhausted = stepStamina(fullStamina, "run", 6);
    expect(exhausted.value).toBe(0);
    const partial = stepStamina(exhausted, "rest", 1);
    expect(canSprint(partial, false, false)).toBe(false);
    expect(canSprint(partial, true, false)).toBe(false);
    const recovered = stepStamina(partial, "rest", 1);
    expect(recovered.value).toBe(30);
    expect(canSprint(recovered, true, false)).toBe(true);
    expect(canSprint(recovered, true, true)).toBe(false);
  });

  it("kadar susut tidak berubah apabila dt dibahagikan", () => {
    let split = fullStamina;
    for (let i = 0; i < 120; i++) split = stepStamina(split, "run", 1 / 60);
    expect(split.value).toBeCloseTo(stepStamina(fullStamina, "run", 2).value);
  });
});
