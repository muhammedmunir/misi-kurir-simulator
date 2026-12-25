import { expect, it } from "vitest";
import { darjahCalar } from "./kenderaan";

it("kenderaan yang dijaga tidak bercalar, dan calar bertambah apabila keadaannya merosot", () => {
  expect(darjahCalar(100)).toBe(0);
  expect(darjahCalar(88)).toBe(0);
  expect(darjahCalar(60)).toBeGreaterThan(darjahCalar(75));
  expect(darjahCalar(5)).toBe(1);
});
