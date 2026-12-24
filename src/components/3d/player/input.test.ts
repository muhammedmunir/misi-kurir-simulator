import { afterEach, beforeEach, expect, it } from "vitest";
import { bindKeyboard, readInput } from "./input";

let lepas: () => void;
beforeEach(() => {
  lepas = bindKeyboard();
});
afterEach(() => lepas());

const tekan = (code: string) => window.dispatchEvent(new KeyboardEvent("keydown", { code }));

it.each([
  ["tetingkap hilang fokus", () => window.dispatchEvent(new Event("blur"))],
  ["tab bertukar", () => document.dispatchEvent(new Event("visibilitychange"))],
])("kekunci gerakan dilepaskan apabila %s", (_nama, hilang) => {
  tekan("KeyW");
  tekan("ArrowRight");
  expect(readInput()).toMatchObject({ forward: 1, right: 1 });
  hilang();
  expect(readInput()).toMatchObject({ forward: 0, right: 0 });
  // Kekunci yang masih ditahan dihantar semula oleh pelayar.
  tekan("KeyW");
  expect(readInput().forward).toBe(1);
});
