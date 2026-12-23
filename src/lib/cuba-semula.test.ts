import { describe, expect, it, vi } from "vitest";
import { denganCubaSemula } from "./cuba-semula";

const LAMAN = "https://contoh.test/main/";
const palsu = (...hasil: (number | Error)[]) =>
  vi.fn(async () => {
    const h = hasil.length > 1 ? hasil.shift() : hasil[0];
    if (h instanceof Error) throw h;
    return new Response(null, { status: h });
  });
const bungkus = (f: ReturnType<typeof palsu>) => denganCubaSemula(f as unknown as typeof fetch, LAMAN, [0, 0, 0]);

describe("muat turun fail permainan", () => {
  it("cuba semula selepas 503 dan selepas rangkaian terputus", async () => {
    const f = palsu(503, new TypeError("Failed to fetch"), 200);
    expect((await bungkus(f)("models/a.glb")).status).toBe(200);
    expect(f).toHaveBeenCalledTimes(3);
  });

  it("berhenti selepas empat cubaan dan memulangkan kegagalan sebenar", async () => {
    const f = palsu(503);
    expect((await bungkus(f)("models/a.glb")).status).toBe(503);
    expect(f).toHaveBeenCalledTimes(4);
    await expect(bungkus(palsu(new TypeError("putus")))("models/a.glb")).rejects.toThrow("putus");
  });

  it("tidak mengulang 404, POST atau permintaan ke pelayan lain", async () => {
    for (const [status, url, init] of [
      [404, "models/a.glb", undefined],
      [503, "borang", { method: "POST" }],
      [503, "https://pelayan.test/papan", undefined],
    ] as const) {
      const f = palsu(status);
      expect((await bungkus(f)(url, init)).status).toBe(status);
      expect(f).toHaveBeenCalledTimes(1);
    }
  });

  it("permintaan yang dibatalkan tidak diulang", async () => {
    const batal = new AbortController();
    batal.abort(new Error("batal"));
    const f = palsu(new Error("batal"));
    await expect(bungkus(f)("models/a.glb", { signal: batal.signal })).rejects.toThrow("batal");
    expect(f).toHaveBeenCalledTimes(1);
  });
});
