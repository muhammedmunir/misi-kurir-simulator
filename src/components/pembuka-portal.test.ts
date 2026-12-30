import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/lib/portal", () => ({ PORTAL: true }));
vi.mock("@/lib/gambar-sedia", () => ({ sediaGambar: () => Promise.resolve() }));

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '<div id="mula"></div><div id="root"></div>';
});
afterEach(() => vi.useRealTimers());

it("di portal menu dibuka sebaik simpanan dibaca, tanpa menunggu bandar", async () => {
  const { tutupPembuka } = await import("./pembuka");
  const { useMuat } = await import("@/store/muat");
  tutupPembuka();
  await vi.advanceTimersByTimeAsync(3000);
  expect(document.getElementById("root")?.hasAttribute("inert")).toBe(true);

  useMuat.setState({ menu: true });
  await vi.advanceTimersByTimeAsync(3000);
  expect(useMuat.getState().siap).toBe(false);
  expect(document.getElementById("root")?.hasAttribute("inert")).toBe(false);
});
