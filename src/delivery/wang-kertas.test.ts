import { describe, expect, it } from "vitest";
import { codNote } from "./cod";
import { kepingan } from "./wang-kertas";

describe("wang kertas COD", () => {
  it.each([
    [15, [20]],
    [33.5, [50]],
    [83, [100]],
    [140, [100, 50]],
    [190, [100, 100]],
  ])("bayaran bagi RM%s dihulur sebagai kepingan yang betul", (amaun, semua) => {
    expect(kepingan(codNote(amaun))).toEqual(semua);
    expect(semua.reduce((a, b) => a + b, 0)).toBe(codNote(amaun));
  });
});
