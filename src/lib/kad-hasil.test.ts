import { afterEach, expect, it, vi } from "vitest";
import { type Hasil, kongsiFail, lukisKad, teksHasil } from "./kad-hasil";

const h: Hasil = { nama: "Aisyah", hari: 3, pendapatan: 128.5, parsel: 14, pangkat: "Kurier Kanan" };
const fail = new File(["x"], "hasil-hari-3.jpg", { type: "image/jpeg" });
afterEach(() => vi.unstubAllGlobals());

it("kad memuatkan hari, wang, parsel, nama dan alamat laman", () => {
  vi.stubGlobal("Path2D", class {});
  const teks: string[] = [];
  const c = new Proxy({ fillText: (t: string) => teks.push(t), measureText: () => ({ width: 5000 }) } as object, {
    get: (o, k) => Reflect.get(o, k) ?? (() => {}),
    set: (o, k, v) => Reflect.set(o, k, v),
  });
  lukisKad(c as CanvasRenderingContext2D, h, null);
  for (const t of ["HARI 3", "RM128.50", "14", "Aisyah", "Kurier Kanan"]) expect(teks).toContain(t);
  expect(teks.join(" ")).toContain(`Main percuma: ${location.host}`);
});

it("memakai menu kongsi jika boleh, memuat turun jika tidak, dan membatalkan dengan senyap", async () => {
  const share = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { canShare: () => true, share });
  expect(await kongsiFail(fail, teksHasil(h))).toBe("dikongsi");
  expect(share.mock.calls[0][0].files).toEqual([fail]);
  share.mockRejectedValue(new DOMException("", "AbortError"));
  expect(await kongsiFail(fail, teksHasil(h))).toBe("batal");
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("URL", { createObjectURL: () => "blob:x", revokeObjectURL: () => {} });
  const klik = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  expect(await kongsiFail(fail, teksHasil(h))).toBe("disimpan");
  expect(klik).toHaveBeenCalledOnce();
});
