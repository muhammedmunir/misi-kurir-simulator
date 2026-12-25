import { expect, it, vi } from "vitest";
import { kunciVersi, pasang, perluCaraIphone, usePasang } from "./luar-talian";

it("versi dikenali melalui skrip utama yang dicincang", () => {
  expect(
    kunciVersi([{ src: "https://a.my/x/assets/three-aa.js" }, { src: "https://a.my/x/assets/index-B_9-z.js" }]),
  ).toBe("index-B_9-z");
  expect(kunciVersi([{ src: "http://localhost:5173/src/main.tsx" }])).toBeNull();
});

it("cara iPhone hanya untuk peranti Apple bersentuhan yang belum memasang", () => {
  expect(perluCaraIphone("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)", 5, false)).toBe(true);
  expect(perluCaraIphone("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5, false)).toBe(true);
  expect(perluCaraIphone("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0, false)).toBe(false);
  expect(perluCaraIphone("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)", 5, true)).toBe(false);
  expect(perluCaraIphone("Mozilla/5.0 (Linux; Android 14)", 5, false)).toBe(false);
});

it("tawaran pasang dipakai sekali sahaja", async () => {
  const prompt = vi.fn().mockResolvedValue({ outcome: "dismissed" });
  usePasang.setState({ peristiwa: Object.assign(new Event("beforeinstallprompt"), { prompt }) });
  await pasang();
  await pasang();
  expect(prompt).toHaveBeenCalledTimes(1);
});
