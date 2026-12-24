import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const peranti = vi.hoisted(() => ({ pelukis: "" }));
vi.mock("./app", () => ({
  App: () => {
    throw new Error("Error creating WebGL context.");
  },
}));
vi.mock("./components/3d/rupa", () => ({ RUPA_BAHARU: false, bacaPeranti: () => peranti }));
vi.mock("./components/3d/character-style", () => ({ resolveInitialCharacterSet: async () => {} }));
vi.mock("./dev/test-api", () => ({ createTestApi: () => ({}) }));

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("fetch", vi.fn());
  vi.spyOn(console, "error").mockImplementation(() => {});
  document.body.innerHTML = '<div id="root"></div>';
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function teks(pelukis: string) {
  peranti.pelukis = pelukis;
  await act(async () => {
    await import("./main");
  });
  return document.querySelector("[role=alert]")?.textContent;
}

it("pelayar tanpa WebGL 2 diberitahu punca sebenar, bukan sambungan internet", async () => {
  const mesej = await teks("");
  expect(mesej).toContain("WebGL 2");
  expect(mesej).not.toContain("sambungan internet");
});

it("fail yang gagal pada pelayar biasa kekal menyebut sambungan internet", async () => {
  expect(await teks("ANGLE (NVIDIA)")).toContain("Semak sambungan internet anda");
});
